import Product from "../models/Product.model.js";
import Campus from "../models/Campus.model.js";
import ProductView from "../models/ProductView.model.js";
import { HOT_DEAL } from "../config/hotDeals.js";
import crypto from "crypto";
import { createTtlCache, keyOf } from "../utils/ttlCache.js";
import { boostedCache, feedPageCache } from "../utils/boostedCache.js";
import { FEED_RANK_WEIGHT, SEARCH_RANK_WEIGHT, TRENDING_RANK_WEIGHT, sellerRank } from "../utils/planPerks.js";

// Aggregate results that don't need to be real-time: total counts and price
// bounds for a given filter. Each feed/search page used to run 2 extra
// aggregations on every request (including infinite-scroll pages 2, 3, …).
// A short TTL keeps them fresh enough while cutting those DB calls ~90%.
const feedMetaCache = createTtlCache({ max: 2000 });
const COUNT_TTL_MS = 30 * 1000;
// Feed pages (no search). Cleared on any listing write (Product model hooks).
const FEED_PAGE_TTL_MS = 15 * 1000;

// Ranking clock. Recency scores used to be computed against the exact
// request time, so page 2 of an infinite scroll was ranked a few seconds
// "later" than page 1: decaying recency reshuffled the order between the
// two requests, listings slid across the page boundary, and the client's
// de-dupe silently dropped repeats (short, random-looking pages, some
// listings never shown). Snapping to a 10-minute bucket gives every page
// of a scroll the same ranking.
const RANK_CLOCK_MS = 10 * 60 * 1000;
const rankClock = () => new Date(Math.floor(Date.now() / RANK_CLOCK_MS) * RANK_CLOCK_MS);
const PRICE_META_TTL_MS = 60 * 1000;
// Sort key for "reserved listings go last": 1 when reserved, else 0.
// Computed inside a scoring stage the feed and search already run (their
// $sort is in-memory after scoring anyway), so it adds no query or stage,
// and docs written before the field existed rank as available.
const RESERVED_RANK = { $cond: [{ $eq: ["$is_reserved", true] }, 1, 0] };
const cachedCount = (pipeline) =>
  feedMetaCache.memo(`count:${keyOf(pipeline)}`, COUNT_TTL_MS, async () => {
    const r = await Product.aggregate([...pipeline, { $count: "total" }]);
    return r[0]?.total || 0;
  });

// Seller join: pull only the 3 public fields instead of the whole user
// document (wishlist, gamification, tokens…) for every card.
const sellerLookup = {
  $lookup: {
    from: "users",
    localField: "seller_id",
    foreignField: "_id",
    as: "seller",
    pipeline: [{ $project: { name: 1, avatar: 1, subscription: 1, role: 1, is_college_verified: 1 } }],
  },
};
import Conversation from "../models/conversation.model.js";
import Deal from "../models/deal.model.js";
import mongoose from "mongoose";
import {
  PRODUCT_STATUS,
  PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_LABELS,
  GIRLS_ONLY_CATEGORIES,
  PRODUCT_CONDITION,
} from "../config/constants.js";
import { getListingLimit } from "../config/subscriptionPlans.js";
import { deleteImageSafely } from "../utils/imagekit.js";
import { notifyPriceDrop } from "./notification.service.js";
import {
  isEligibleGender,
  isAdminRole,
  canViewGirlsFeed,
  canSeeGirlsProduct,
  girlsCornerError,
  assertCanListGirlsOnly,
  GIRLS_ERRORS,
} from "../utils/girlsCorner.js";

// ── Shared browse facets (feed + search) ─────────────────────────────
// condition: one or more whitelisted values ("like_new,gently_used").
// posted_within: "1" | "7" | "30" days; the cutoff is floored to the
// minute so identical requests share a cache key (feedMetaCache).
// negotiable: "true" → only listings open to offers.
const VALID_CONDITIONS = new Set(Object.values(PRODUCT_CONDITION));
const POSTED_WITHIN_DAYS = { 1: 1, 7: 7, 30: 30 };

const applyFacetFilters = (match, { condition, posted_within, negotiable } = {}) => {
  const conds = [
    ...new Set(
      String(condition || "")
        .split(",")
        .map((c) => c.trim())
        .filter((c) => VALID_CONDITIONS.has(c)),
    ),
  ];
  if (conds.length === 1) match.condition = conds[0];
  else if (conds.length > 1) match.condition = { $in: conds };

  const days = POSTED_WITHIN_DAYS[String(posted_within || "")];
  if (days) {
    const minute = 60 * 1000;
    match.createdAt = { $gte: new Date(Math.floor((Date.now() - days * 864e5) / minute) * minute) };
  }

  if (negotiable === true || negotiable === "true") match.is_negotiable = true;
};

// Price range from query strings. Swaps a reversed range instead of
// returning nothing; ignores non-numbers / negatives.
const buildPriceRange = (min_price, max_price) => {
  const num = (v) => {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  let lo = num(min_price);
  let hi = num(max_price);
  if (lo != null && hi != null && lo > hi) [lo, hi] = [hi, lo];
  const range = {};
  if (lo != null) range.$gte = lo;
  if (hi != null) range.$lte = hi;
  return Object.keys(range).length ? range : null;
};

const campusError = (statusCode, message, code) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  return error;
};

// Girls-only categories are implicitly girls-only: picking one auto-enables
// the Girl-only flag at create/update, and default feeds never show them.
const isGirlsOnlyCategory = (category) =>
  typeof category === "string" && GIRLS_ONLY_CATEGORIES.includes(category);

// ---- Marketplace hardening helpers (production-safe, no new deps) ----

// Price guards (defense-in-depth alongside zod): floor ₹10, original cap
// kept at 10M by validation, discount max 90% off.
const assertPriceGuards = (sellingPrice, originalPrice) => {
  if (sellingPrice != null && sellingPrice !== "" && Number(sellingPrice) < 10) {
    throw campusError(400, "Selling price must be at least ₹10.", "INVALID_PRICE");
  }
  if (
    originalPrice != null &&
    originalPrice !== "" &&
    sellingPrice != null &&
    sellingPrice !== "" &&
    Number(sellingPrice) < Number(originalPrice) * 0.1
  ) {
    throw campusError(
      400,
      "Discount cannot exceed 90% of the original price.",
      "INVALID_DISCOUNT",
    );
  }
};

// Image host pin: only our ImageKit endpoint is servable. Read at call time
// so env rotation needs no restart logic beyond the process env.
const assertImageHost = (images) => {
  if (!Array.isArray(images) || images.length === 0) return;
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!endpoint) return; // unconfigured env: zod https+length checks still apply
  for (const image of images) {
    if (image?.url && !String(image.url).startsWith(endpoint)) {
      throw campusError(400, "Image host not allowed.", "INVALID_IMAGE_HOST");
    }
  }
};

// Phone/room-level detail leak guard for the pickup snapshot.
const UNSAFE_ADDRESS_RE = /\d{10}|\broom\b|\bflat\b|house\s*no|door\s*no/i;

// Snapshot must reference one of the seller's saved public spots
// (name -> address_line, detail -> city). Non-matching snapshots are still
// allowed (legacy/manual flows) unless they carry phone-like or
// room/flat-level private detail.
const assertPickupSnapshot = async (snapshot, userId) => {
  if (!snapshot || typeof snapshot !== "object") return;
  const addressLine = String(snapshot.address_line || "").trim();
  const city = String(snapshot.city || "").trim();
  if (!addressLine && !city) return;
  try {
    const { default: PickupSpot } = await import("../models/PickupSpot.model.js");
    const spots = await PickupSpot.find({ user: userId }).select("name detail").lean();
    const norm = (s) => String(s || "").trim().toLowerCase();
    const matched = spots.some(
      (spot) => norm(spot.name) === norm(addressLine) && norm(spot.detail) === norm(city),
    );
    if (matched) return;
  } catch {
    // Lookup failure falls through to the unsafe-pattern screen below.
  }
  const haystack = [addressLine, city, snapshot.additional_info, snapshot.state]
    .filter((v) => typeof v === "string" && v)
    .join(" ");
  if (UNSAFE_ADDRESS_RE.test(haystack)) {
    throw campusError(400, "Use public campus spot only.", "UNSAFE_ADDRESS");
  }
};

// Best-effort boost revocation shared by unlist/delete/sold paths.
const revokeBoostsForProduct = async (productId) => {
  try {
    const { default: Boost } = await import("../models/Boost.model.js");
    await Boost.deleteMany({ product_id: productId, status: "active" });
  } catch {
    // best-effort: product state transition must never fail on boost cleanup
  }
};

// Every public query must be campus-scoped. The campus ObjectId is required
// so a missing campus fails loudly instead of leaking cross-campus data.
const requireCampusId = (campusId) => {
  if (!campusId) {
    throw campusError(
      400,
      "Campus is required. Please pick your campus.",
      "CAMPUS_REQUIRED",
    );
  }
  return new mongoose.Types.ObjectId(campusId);
};

export const createProduct = async (data, user) => {
  // Strip privileged fields that must never be client-controlled.
  // Zod already strips unknown keys, this is defense-in-depth.
  delete data.seller_id;
  delete data.is_boosted;
  delete data.boost_expires_at;
  delete data.boost_tier;
  delete data.views_count;
  delete data.is_deleted;
  delete data.slug;
  delete data.location;
  delete data.meetup_location;
  // Campus is never client-controlled, stamped from the seller below.
  delete data.campus_id;

  // Campus pickup-spot model: snapshot carries only spot name/detail.
  // Drop empty optional snapshot fields so regex validators (pincode,
  // mobile) never trip on "" from legacy clients.
  if (data.pickup_address_snapshot && typeof data.pickup_address_snapshot === "object") {
    for (const key of ["state", "pincode", "mobile", "additional_info"]) {
      const val = data.pickup_address_snapshot[key];
      if (val === "" || val === undefined || val === null) {
        delete data.pickup_address_snapshot[key];
      } else if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) delete data.pickup_address_snapshot[key];
        else data.pickup_address_snapshot[key] = trimmed;
      }
    }
  }

  // Service-level price + host guards (mirror zod, fail with codes).
  assertPriceGuards(data.selling_price, data.original_price);
  assertImageHost(data.images);
  await assertPickupSnapshot(data.pickup_address_snapshot, user._id);

  if (
    data.status !== PRODUCT_STATUS.DRAFT &&
    (!data.images || data.images.length === 0)
  ) {
    throw new Error("Images are required");
  }

  const normalizedTitle = (data.title || "").trim().toLowerCase();
  const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const safeTitle = escapeRegex(normalizedTitle);

  // Repost cooldown: same seller + title + category within 24h at a similar
  // price (±10%) is a recency-farm duplicate.
  const TWENTY_FOUR_HOURS_AGO = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // Only run duplicate guard when we have a complete non-draft payload
  if (
    data.status !== PRODUCT_STATUS.DRAFT &&
    normalizedTitle &&
    data.category &&
    Number.isFinite(Number(data.selling_price))
  ) {
    const priceNum = Number(data.selling_price);
    const existingProduct = await Product.findOne({
      seller_id: user._id,
      status: PRODUCT_STATUS.LISTED,
      category: data.category,
      title: {
        $regex: `^${safeTitle}$`,
        $options: "i",
      },
      selling_price: {
        $gte: priceNum * 0.9,
        $lte: priceNum * 1.1,
      },
      createdAt: {
        $gte: TWENTY_FOUR_HOURS_AGO,
      },
      is_deleted: false,
    });

    if (existingProduct) {
      throw campusError(
        400,
        "You already listed a similar product recently.",
        "DUPLICATE_LISTING",
      );
    }
  }

  data.seller_id = user._id;
  // Defense-in-depth alongside the zod whitelist: privileged states are
  // never client-settable (prevents limit bypass via status:"sold").
  if (data.status && ![PRODUCT_STATUS.DRAFT, PRODUCT_STATUS.LISTED].includes(data.status)) {
    throw campusError(400, "Invalid listing status.", "INVALID_STATUS");
  }
  data.status = data.status || PRODUCT_STATUS.LISTED;
  data.is_deleted = false;

  // Draft cap: at most 50 open drafts per seller (storage/UX bound).
  if (data.status === PRODUCT_STATUS.DRAFT) {
    const draftCount = await Product.countDocuments({
      seller_id: user._id,
      status: PRODUCT_STATUS.DRAFT,
      is_deleted: false,
    });
    if (draftCount >= 50) {
      throw campusError(
        403,
        "Draft limit reached (50 drafts). Publish or delete old drafts first.",
        "DRAFT_LIMIT",
      );
    }
  }

  // Listings belong to the seller's campus. Campus-less accounts pass the
  // onboarding gate first, so this is a guardrail, not a flow.
  const sellerCampusId = user.campus_id?._id || user.campus_id;
  if (!sellerCampusId) {
    throw campusError(
      400,
      "Campus is required. Please pick your campus first.",
      "CAMPUS_REQUIRED",
    );
  }
  const campus = await Campus.findById(sellerCampusId).select("is_active").lean();
  if (!campus || !campus.is_active) {
    throw campusError(
      400,
      "Your campus is unavailable. Please pick your campus again.",
      "CAMPUS_INACTIVE",
    );
  }
  data.campus_id = campus._id;

  // Girls Corner 🌸 — seller opt-in guard. Coerce + strip snapshot (server-set).
  // Girls-only categories auto-enable Girl-only (seller is told in the UI).
  delete data.sellerGenderSnapshot;
  const confirmNotFemale = data.confirmNotFemale;
  delete data.confirmNotFemale;
  if (isGirlsOnlyCategory(data.category)) {
    data.isGirlsOnly = true;
  }
  const wantsGirlsOnly = data.isGirlsOnly === true || data.isGirlsOnly === "true";
  data.isGirlsOnly = Boolean(wantsGirlsOnly);
  if (data.isGirlsOnly) {
    assertCanListGirlsOnly(user, confirmNotFemale);
    if (isEligibleGender(user.gender)) data.sellerGenderSnapshot = "female";
  }

  // Plan entitlement: cap active (listed, visible) listings per tier.
  // Drafts never count. null limit = unlimited (Pro+).
  if (data.status === PRODUCT_STATUS.LISTED) {
    const listingLimit = getListingLimit(user.subscription);
    if (typeof listingLimit === "number") {
      const activeCount = await Product.countDocuments({
        seller_id: user._id,
        status: PRODUCT_STATUS.LISTED,
        is_deleted: false,
      });
      if (activeCount >= listingLimit) {
        const error = new Error(
          `Listing limit reached (${listingLimit} active listings on your plan). Upgrade to list more.`,
        );
        error.statusCode = 403;
        error.code = "LISTING_LIMIT";
        throw error;
      }
    }
  }

  if (user.current_lat != null && user.current_long != null) {
    data.location = {
      type: "Point",
      coordinates: [user.current_long, user.current_lat],
    };
  }

  if (data.attributes?.purchase_date) {
    const parsed = new Date(data.attributes.purchase_date);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid purchase date");
    }
    // Reject future dates
    if (parsed.getTime() > Date.now()) {
      throw new Error("Purchase date cannot be in the future");
    }
    data.attributes.purchase_date = parsed;
  } else if (data.attributes && data.attributes.purchase_date === null) {
    delete data.attributes.purchase_date;
  }

  if (data.original_price && data.selling_price > data.original_price) {
    throw new Error("Selling price cannot be greater than original price");
  }

  if (data.quantity !== undefined) {
    const qty = Number(data.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw campusError(400, "Quantity must be between 1 and 99.", "INVALID_QUANTITY");
    }
    data.quantity = qty;
  }

  // Normalize legal consent timestamp (ISO string -> Date; invalid dropped).
  if (data.terms_accepted_at !== undefined && data.terms_accepted_at !== null) {
    const parsed = new Date(data.terms_accepted_at);
    if (!Number.isNaN(parsed.getTime())) {
      data.terms_accepted_at = parsed;
    } else {
      delete data.terms_accepted_at;
    }
  } else if (data.terms_accepted_at === null) {
    delete data.terms_accepted_at;
  }

  data.seller_tier = sellerRank(user?.subscription);
  const created = await Product.create(data);

  // Atomic post-check (race guard, same pattern as boost): a parallel
  // request may have filled the last plan slot between the pre-check and
  // this insert. Roll back the over-cap insert instead of overserving.
  if (created.status === PRODUCT_STATUS.LISTED) {
    const listingLimit = getListingLimit(user.subscription);
    if (typeof listingLimit === "number") {
      const activeCount = await Product.countDocuments({
        seller_id: user._id,
        status: PRODUCT_STATUS.LISTED,
        is_deleted: false,
      });
      if (activeCount > listingLimit) {
        await Product.deleteOne({ _id: created._id });
        throw campusError(
          403,
          `Listing limit reached (${listingLimit} active listings on your plan). Upgrade to list more.`,
          "LISTING_LIMIT",
        );
      }
    }
  }

  return created;
};

export const getBoostedProducts = async (campusId, viewerGender = null, viewerRole = null, audience = null, limit = 10) => {
  const now = new Date();
  // Home rail asks for 10; the /deals page asks for more (capped).
  const max = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 48);

  // Girls Corner: default pools never include girls-only (admins see both).
  // ?audience=girls_only shows ONLY girls-only boosted (female + admin/support).
  // Indexed filter keeps 1000-concurrent safe.
  const filter = {
    campus_id: requireCampusId(campusId),
    is_boosted: true,
    boost_expires_at: { $gt: now },
    is_deleted: false,
    status: PRODUCT_STATUS.LISTED,
    // Reserved listings can't be bought right now, so they sit out the
    // rail until the deal is cancelled. $ne also matches docs without it.
    is_reserved: { $ne: true },
  };
  if (audience === "girls_only") {
    if (!canViewGirlsFeed(viewerGender, viewerRole)) throw girlsCornerError("GIRLS_CORNER_RESTRICTED");
    filter.isGirlsOnly = true;
  } else if (!isAdminRole(viewerRole)) {
    filter.isGirlsOnly = { $ne: true };
    // Girls-only categories never appear outside Girls Mode.
    filter.category = { $nin: [...GIRLS_ONLY_CATEGORIES] };
  }

  // Boosted rail renders on every Home view: share one query per campus +
  // audience for 30s. The key omits `now` on purpose (it changes every ms).
  // The Product model clears this cache whenever a listing is sold, unlisted,
  // deleted or its boost changes (utils/boostedCache.js), and every read below
  // re-checks the boost window, so a boost never outlives its duration.
  const cacheKey = `boosted:${max}:${keyOf({ ...filter, boost_expires_at: null })}`;
  const rows = await boostedCache.memo(cacheKey, 30 * 1000, () =>
    Product.find(filter)
      .sort({ boost_expires_at: -1 })
      .limit(max)
      .select(
        "title images selling_price original_price category createdAt is_boosted boost_expires_at boost_tier isGirlsOnly hot_until status slug",
      )
      .populate("seller_id", "name avatar subscription role rating is_college_verified")
      .lean(),
  );
  const nowMs = Date.now();
  return rows.filter(
    (p) =>
      p.status === PRODUCT_STATUS.LISTED &&
      p.boost_expires_at &&
      new Date(p.boost_expires_at).getTime() > nowMs,
  );
};

export const getAllProducts = async (query, campusId, viewerGender = null, viewerRole = null) => {
  let {
    page = 1,
    limit = 10,
    search,
    category,
    condition,
    min_price,
    max_price,
    sort = "recommended",
    audience,
    posted_within,
    negotiable,
  } = query;

  // Clamp pagination to prevent DoS via huge limit / negative skip
  page = Number.parseInt(page, 10);
  limit = Number.parseInt(limit, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;
  if (!Number.isInteger(limit) || limit < 1) limit = 10;
  limit = Math.min(limit, 50);
  page = Math.min(page, 1000);

  const skip = (page - 1) * limit;
  const now = rankClock();

  // Base filter, campus first: legacy campus-less listings are excluded
  // from every feed (their sellers assign campus via the onboarding gate).
  const baseMatch = {
    campus_id: requireCampusId(campusId),
    is_deleted: false,
    status: PRODUCT_STATUS.LISTED,
  };

  // Girls Corner 🌸 feed: ?audience=girls_only shows ONLY girls-only
  // listings (female + admin). The default mixed feed NEVER includes
  // girls-only items (only admins see everything) — $ne:true also covers
  // legacy docs missing the field. Indexed compound keeps it scalable.
  const wantsGirlsFeed = audience === "girls_only";
  if (wantsGirlsFeed) {
    if (!canViewGirlsFeed(viewerGender, viewerRole)) throw girlsCornerError("GIRLS_CORNER_RESTRICTED");
    baseMatch.isGirlsOnly = true;
  } else if (!isAdminRole(viewerRole)) {
    baseMatch.isGirlsOnly = { $ne: true };
    // Girls-only categories never appear outside Girls Mode.
    baseMatch.category = { $nin: [...GIRLS_ONLY_CATEGORIES] };
  }

  if (typeof category === "string" && category) {
    // A girls-only category browsed outside Girls Mode stays empty for
    // non-admins (no hint of its listings).
    if (!wantsGirlsFeed && !isAdminRole(viewerRole) && isGirlsOnlyCategory(category)) {
      baseMatch.category = { $in: [] };
    } else {
      baseMatch.category = category;
    }
  }

  applyFacetFilters(baseMatch, { condition, posted_within, negotiable });

  // Price bounds are computed over every filter EXCEPT price, so the
  // slider keeps the full campus range while a price is selected (it used
  // to collapse to the chosen range and could never be widened again).
  const priceBoundsMatch = { ...baseMatch };
  const priceRange = buildPriceRange(min_price, max_price);
  if (priceRange) baseMatch.selling_price = priceRange;

  const pipeline = [{ $match: baseMatch }];

  const priceMetaPipeline = [
    {
      $match: priceBoundsMatch,
    },
  ];

  // SEARCH
  if (typeof search === "string" && search.trim()) {
    const sanitizedQuery = search.trim().slice(0, 100);

    const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const safeQuery = escapeRegex(sanitizedQuery);

    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: safeQuery, $options: "i" } },
          { description: { $regex: safeQuery, $options: "i" } },
        ],
      },
    });

    priceMetaPipeline.push({
      $match: {
        $or: [
          { title: { $regex: safeQuery, $options: "i" } },
          { description: { $regex: safeQuery, $options: "i" } },
        ],
      },
    });

    pipeline.push({
      $addFields: {
        relevanceScore: {
          $cond: [
            {
              $regexMatch: {
                input: "$title",
                regex: safeQuery,
                options: "i",
              },
            },
            10,
            1,
          ],
        },
      },
    });
  }

  // FEED SCORING
  pipeline.push(
    {
      $addFields: {
        hoursSinceCreated: {
          $divide: [{ $subtract: [now, "$createdAt"] }, 1000 * 60 * 60],
        },
        // 1 = reserved for another buyer. First sort key below, so reserved
        // listings always follow available ones, whatever the sort.
        reservedRank: RESERVED_RANK,
      },
    },
    {
      $addFields: {
        recencyScore: {
          $divide: [1, { $add: ["$hoursSinceCreated", 1] }],
        },
        popularityScore: {
          $log10: { $add: ["$views_count", 1] },
        },
        trendingScore: {
          $cond: [{ $gt: ["$views_count", 20] }, 10, 0],
        },
      },
    },
    {
      $addFields: {
        score: {
          $add: [
            { $multiply: ["$recencyScore", 30] },
            { $multiply: ["$popularityScore", 10] },
            "$trendingScore",
            // Plan perk: "Search ranking" Normal / Higher / Highest.
            { $multiply: [{ $ifNull: ["$seller_tier", 0] }, FEED_RANK_WEIGHT] },
          ],
        },
      },
    },
  );

  // SORT - whitelist to prevent injection
  const allowedSorts = ["recommended", "latest", "price_low", "price_high"];
  const safeSort = allowedSorts.includes(sort) ? sort : "recommended";
  const sortOptions = {
    recommended: {
      reservedRank: 1,
      ...(typeof search === "string" && search.trim() ? { relevanceScore: -1 } : {}),
      score: -1,
      createdAt: -1,
      _id: -1,
    },

    // _id breaks ties: Mongo doesn't guarantee an order for equal keys, so
    // without it equal-scored listings could swap between page requests.
    latest: {
      reservedRank: 1,
      createdAt: -1,
      _id: -1,
    },

    price_low: {
      reservedRank: 1,
      selling_price: 1,
      createdAt: -1,
      _id: -1,
    },

    price_high: {
      reservedRank: 1,
      selling_price: -1,
      createdAt: -1,
      _id: -1,
    },
  };

  pipeline.push({
    $sort: sortOptions[safeSort],
  });

  // PAGINATION
  pipeline.push({ $skip: skip }, { $limit: limit });

  // JOIN SELLER
  pipeline.push(
    sellerLookup,
    {
      $unwind: {
        path: "$seller",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        // description intentionally omitted: cards never render it and it is
        // the largest field on a listing (detail page fetches it).
        title: 1,
        images: 1,
        selling_price: 1,
        original_price: 1,
        category: 1,
        attributes: 1,
        createdAt: 1,
        views_count: 1,
        is_boosted: 1,
        boost_expires_at: 1,
        boost_tier: 1,
        hot_until: 1,
        status: 1,
        slug: 1,
        score: 1,
        isGirlsOnly: 1,
        is_reserved: 1,

        "seller._id": 1,
        "seller.name": 1,
        "seller.avatar": 1,
        "seller.subscription": 1,
        "seller.role": 1,
        "seller.is_college_verified": 1,
      },
    },
  );

  // Correct total count - only $match stages (avoids $unwind/$project on missing seller)
  const totalPipeline = pipeline.filter((stage) => stage.$match);

  priceMetaPipeline.push({
    $group: {
      _id: null,
      minPrice: {
        $min: "$selling_price",
      },
      maxPrice: {
        $max: "$selling_price",
      },
    },
  });

  // Feed pages without a text search are identical for everyone with the
  // same filters (viewer-specific rules are already in baseMatch), so share
  // them for a few seconds. The rank clock is in the key so a cached page
  // is never mixed with pages ranked against a different clock bucket.
  const isSearch = typeof search === "string" && search.trim();
  const loadPage = () => Product.aggregate(pipeline);
  const [products, total, priceMeta] = await Promise.all([
    isSearch
      ? loadPage()
      : feedPageCache.memo(`feed:${keyOf({ baseMatch, sort: safeSort, skip, limit, at: now.getTime() })}`, FEED_PAGE_TTL_MS, loadPage),
    cachedCount(totalPipeline),
    feedMetaCache.memo(`price:${keyOf(priceMetaPipeline)}`, PRICE_META_TTL_MS, () =>
      Product.aggregate(priceMetaPipeline),
    ),
  ]);

  const filterMeta = {
    price: {
      min: priceMeta[0]?.minPrice ?? 0,
      max: priceMeta[0]?.maxPrice ?? 0,
    },
  };

  return {
    data: products,

    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },

    filterMeta,
  };
};

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;
// slugify(strict) output + "-" + nanoid(6), lowercased by the schema.
const SLUG_RE = /^[a-z0-9_-]{3,160}$/i;

/* ── Views + Hot deal ──────────────────────────────────────────────────
 * A view = one unique person opening the product page, at most once per
 * 24h. Identity, best first: logged-in user id → anonymous visitor cookie
 * → hashed IP+user-agent (a whole campus often shares ONE Wi-Fi IP, so IP
 * alone would merge hundreds of students into one viewer). Dedupe lives in
 * MongoDB (ProductView unique index + 24h TTL): survives restarts and works
 * across instances, unlike the old in-memory 10-minute IP map.
 */
const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|embedly|headless|lighthouse|pingdom|curl|wget|python-requests|axios\/|node-fetch|postman/i;

const viewerKeyFor = ({ userId, visitorId, ip, userAgent }) => {
  if (userId) return `u:${String(userId)}`;
  if (visitorId && /^[A-Za-z0-9_-]{16,64}$/.test(visitorId)) return `v:${visitorId}`;
  if (!ip) return null;
  const hash = crypto.createHash("sha256").update(`${ip}|${userAgent || ""}`).digest("base64url").slice(0, 32);
  return `ip:${hash}`;
};

const HOUR_MS = 60 * 60 * 1000;

/**
 * Grant the hot-deal tag once, if the listing is young, has enough unique
 * viewers and the campus has a free slot. Atomic on hot_until so two
 * concurrent views can't double-grant. Best-effort: never throws.
 */
const maybeMarkHot = async (product, viewsCount) => {
  try {
    if (product.hot_until) return null; // earned once, never re-granted
    // A listing reserved for another buyer can't be bought right now, so it
    // shouldn't be promoted (or use one of the campus's few hot slots).
    if (product.is_reserved) return null;
    const ageMs = Date.now() - new Date(product.createdAt).getTime();
    if (ageMs > HOT_DEAL.QUALIFY_WINDOW_HOURS * HOUR_MS) return null;
    if (viewsCount < HOT_DEAL.MIN_UNIQUE_VIEWS) return null;

    const now = new Date();
    const activeHot = await Product.countDocuments({
      campus_id: product.campus_id,
      hot_until: { $gt: now },
      status: PRODUCT_STATUS.LISTED,
      is_deleted: false,
      // A hot listing that got reserved frees its slot for an available one.
      is_reserved: { $ne: true },
    });
    if (activeHot >= HOT_DEAL.MAX_PER_CAMPUS) return null;

    const hotUntil = new Date(now.getTime() + HOT_DEAL.DURATION_HOURS * HOUR_MS);
    const res = await Product.updateOne(
      { _id: product._id, hot_until: { $exists: false } },
      { $set: { hot_until: hotUntil } },
    );
    return res.modifiedCount ? hotUntil : null;
  } catch {
    return null;
  }
};

/**
 * Record one product-page view. Returns { counted, views_count, hot_until }.
 * Never counts: the owner, bots, hidden/unlisted listings, other campuses,
 * girls-only listings for ineligible viewers, or a repeat within 24h.
 */
export const recordProductView = async (
  id,
  campusId,
  { userId = null, visitorId = null, ip = null, userAgent = "", viewerGender = null, viewerRole = null } = {},
) => {
  if (!OBJECT_ID_RE.test(String(id || ""))) throw new Error("Product not found");
  const viewerCampusId = requireCampusId(campusId);

  const product = await Product.findOne({ _id: id })
    .select("seller_id campus_id status is_deleted isGirlsOnly createdAt views_count hot_until is_reserved")
    .lean();
  if (!product || String(product.campus_id) !== String(viewerCampusId)) {
    throw new Error("Product not found");
  }

  const unchanged = { counted: false, views_count: product.views_count || 0, hot_until: product.hot_until || null };
  const isOwner = userId && String(product.seller_id) === String(userId);
  if (
    isOwner ||
    product.is_deleted ||
    product.status !== PRODUCT_STATUS.LISTED ||
    (product.isGirlsOnly && !canSeeGirlsProduct(viewerGender, viewerRole)) ||
    BOT_UA.test(String(userAgent || ""))
  ) {
    return unchanged;
  }

  const viewerKey = viewerKeyFor({ userId, visitorId, ip, userAgent });
  if (!viewerKey) return unchanged;

  try {
    await ProductView.create({ product_id: product._id, viewer_key: viewerKey });
  } catch (err) {
    if (err?.code === 11000) return unchanged; // already viewed in the last 24h
    throw err;
  }

  const updated = await Product.findOneAndUpdate(
    { _id: product._id },
    { $inc: { views_count: 1 } },
    { returnDocument: "after", projection: { views_count: 1 } },
  ).lean();
  const viewsCount = updated?.views_count ?? (product.views_count || 0) + 1;
  const hotUntil = product.hot_until || (await maybeMarkHot(product, viewsCount));

  return { counted: true, views_count: viewsCount, hot_until: hotUntil || null };
};

export const getSingleProduct = async (id, campusId, requesterId = null, clientIp = null, viewerGender = null, viewerRole = null, { forEdit = false } = {}) => {
  // Public URLs use the listing slug (/product/casio-fx-991-a1b2c3); old
  // links with the raw ObjectId keep working. isValid() alone is not used:
  // it accepts ANY 12-character string as an ObjectId.
  const ref = String(id || "").trim();
  const byId = OBJECT_ID_RE.test(ref);
  if (!byId && !SLUG_RE.test(ref)) {
    throw new Error("Product not found");
  }
  const viewerCampusId = requireCampusId(campusId);

  // Read first so cross-campus views never increment views_count.
  // Soft-deleted docs are fetched too, gated below so sellers and deal
  // participants keep their history while everyone else gets a 404.
  const product = await Product.findOne(byId ? { _id: ref } : { slug: ref.toLowerCase() })
    // Public seller trust signals for the product page seller card:
    // member since, verified email, level/rank. Nothing private.
    .populate(
      "seller_id",
      "name avatar subscription role createdAt is_email_verified is_college_verified gamification.level gamification.rank_title rating",
    )
    .populate("campus_id", "slug name short_name")
    .lean();

  if (!product) {
    throw new Error("Product not found");
  }

  // Legacy campus-less listings and other-campus listings are invisible.
  if (
    !product.campus_id ||
    product.campus_id._id.toString() !== viewerCampusId.toString()
  ) {
    throw campusError(
      404,
      "This product is not available at your campus.",
      "CAMPUS_MISMATCH",
    );
  }

  // Girls Corner 🌸 anti-enumeration: non-eligible probing IDs get
  // 404 (not 403) to avoid leaking existence. Owner + admin always see it.
  const sellerIdStrEarly = String(product.seller_id?._id || product.seller_id || "");
  const isOwnerEarly = !!requesterId && sellerIdStrEarly && String(requesterId) === sellerIdStrEarly;
  if (product.isGirlsOnly && !isOwnerEarly && !canSeeGirlsProduct(viewerGender, viewerRole)) {
    throw campusError(404, "Product not found", "PRODUCT_NOT_FOUND");
  }
  // Drafts are private to their seller (same 404 as a missing listing).
  if (product.status === PRODUCT_STATUS.DRAFT && !isOwnerEarly) {
    throw campusError(404, "Product not found", "PRODUCT_NOT_FOUND");
  }

  // Views are NOT counted here: this GET also serves hover prefetch, the
  // owner's edit screen and order cards. The product page records a view
  // explicitly via recordProductView (POST /:id/view).
  const sellerIdStr = String(product.seller_id?._id || product.seller_id || "");

  // Pickup snapshot carries seller mobile/pincode, visible to the owner
  // only. Buyers keep the public meetup fields (spot name/city).
  const sellerId = product.seller_id?._id || product.seller_id;
  if (!requesterId || String(sellerId) !== String(requesterId)) {
    if (product.pickup_address_snapshot) {
      delete product.pickup_address_snapshot.mobile;
      delete product.pickup_address_snapshot.pincode;
    }
  }

  // Soft-deleted (sold) listings: only the seller and users with a chat
  // thread on this product may still open it (orders history, receipts).
  // Everyone else gets the same 404 as a missing listing, zero confusion.
  if (product.is_deleted) {
    const req = requesterId ? String(requesterId) : "";
    const isSeller = !!req && !!sellerIdStr && req === sellerIdStr;
    const isParty =
      !!req &&
      (await Conversation.exists({
        product_id: product._id,
        $or: [{ buyer_id: requesterId }, { seller_id: requesterId }],
      }));
    if (!isSeller && !isParty) {
      throw new Error("Product not found");
    }
    product.reservation = { reserved: false, buyerId: null };
    return product;
  }

  // Live reservation flag, same Deal statuses the chat treats as reserved.
  // Drives the product page CTA (Reserved vs Chat with Seller) so it can
  // never disagree with chat/orders. Cancelling the deal clears it.
  // Owner loading the edit form (or any draft): reservation and seller
  // stats are buyer-page extras; skip both queries.
  if (isOwnerEarly && (forEdit || product.status === PRODUCT_STATUS.DRAFT)) {
    product.reservation = { reserved: false, buyerId: null };
    return product;
  }

  const [reservation, activeListings] = await Promise.all([
    getProductReservation(product._id),
    // Seller card "N active listings" (seller_id index; best-effort).
    sellerId
      ? Product.countDocuments({
          seller_id: sellerId,
          campus_id: viewerCampusId,
          is_deleted: false,
          status: PRODUCT_STATUS.LISTED,
        }).catch(() => null)
      : null,
  ]);
  product.reservation = reservation;
  product.seller_stats = { active_listings: activeListings };

  return product;
};

/**
 * Whether a product is currently reserved by a confirmed deal.
 * Returns { reserved, buyerId }, buyerId lets the reserving buyer keep
 * their own Chat CTA while everyone else sees "Reserved".
 */
export const getProductReservation = async (productId) => {
  try {
    const convIds = await Conversation.find({ product_id: productId })
      .select("_id buyer_id")
      .lean();
    if (!convIds.length) return { reserved: false, buyerId: null };
    const deal = await Deal.findOne({
      conversation_id: { $in: convIds.map((c) => c._id) },
      status: { $in: ["deal_confirmed", "pickup_scheduled", "payment_confirmed"] },
    })
      .select("conversation_id")
      .lean();
    if (!deal) return { reserved: false, buyerId: null };
    const conv = convIds.find(
      (c) => String(c._id) === String(deal.conversation_id),
    );
    return { reserved: true, buyerId: conv ? String(conv.buyer_id) : null };
  } catch {
    // Reservation is advisory, never break the product page over it.
    return { reserved: false, buyerId: null };
  }
};

/**
 * Copy a deal's reservation onto its listing (Product.is_reserved), which
 * feeds rank on and rails filter on. Fire-and-forget: callers never await
 * it, so deal actions don't wait on it; a failure only leaves the listing
 * ranked as before. The Deal remains the source of truth, and the product
 * page still checks it directly (getProductReservation).
 */
export const setProductReserved = (productId, reserved) => {
  if (!productId) return;
  Product.updateOne(
    { _id: productId, is_reserved: reserved ? { $ne: true } : true },
    { $set: { is_reserved: Boolean(reserved) } },
  )
    .then((r) => {
      // Trending keeps its own 5-minute cache; refresh it only on a change.
      if (r?.modifiedCount) trendingCache.clear();
    })
    .catch(() => {});
};

export const getSearchSuggestions = async (query, campusId, viewerGender = null, viewerRole = null) => {
  if (typeof query !== "string") return [];
  const sanitizedQuery = query.trim().slice(0, 100).toLowerCase();
  if (sanitizedQuery.length < 2) return [];

  const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const safeQuery = escapeRegex(sanitizedQuery);

  const filter = {
    campus_id: requireCampusId(campusId),
    is_deleted: false,
    status: PRODUCT_STATUS.LISTED,
    title: { $regex: safeQuery, $options: "i" },
  };
  if (!isAdminRole(viewerRole)) filter.isGirlsOnly = { $ne: true };

  return await Product.find(filter)
    .select("title slug images selling_price")
    .limit(6)
    .lean();
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Typo tolerance: single adjacent transpositions per token ("laptpo" ->
// "laptop"). Bounded: tokens capped, only tokens with 4+ chars qualify.
const transpositionVariants = (token) => {
  const variants = new Set();
  if (token.length >= 4 && token.length <= 20) {
    for (let i = 0; i < token.length - 1; i++) {
      const chars = token.split("");
      [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
      const swapped = chars.join("");
      if (swapped !== token) variants.add(escapeRegex(swapped));
    }
  }
  return [...variants].slice(0, 8);
};

// Campus-marketplace synonym groups (bidirectional). Query terms expand to
// group members so "mobile" finds "phone" listings and vice versa.
const SYNONYM_GROUPS = [
  ["laptop", "notebook", "macbook", "thinkpad"],
  ["mobile", "phone", "smartphone", "iphone"],
  ["cycle", "bicycle", "bike"],
  ["book", "textbook", "novel", "notes"],
  ["bottle", "flask", "sipper"],
  ["bag", "backpack", "rucksack"],
  ["headphones", "headphone", "earphones", "earbuds", "headset"],
  ["shoes", "shoe", "sneakers", "footwear"],
  ["watch", "smartwatch"],
  ["calculator", "calc"],
  ["charger", "adapter"],
  ["mouse", "keyboard", "monitor", "speaker"],
  ["jersey", "tshirt", "t-shirt"],
  ["bat", "ball", "racket", "dumbbell"],
  ["mattress", "matress", "bedding"],
  ["lamp", "lantern"],
  ["kettle", "iron", "heater"],
  ["guitar", "instrument"],
  ["coat", "apron"],
  ["table", "chair", "stool"],
];

const synonymVariants = (tokens) => {
  const out = new Set();
  const lowered = tokens.map((t) => t.toLowerCase());
  for (const group of SYNONYM_GROUPS) {
    if (lowered.some((t) => group.includes(t))) {
      for (const member of group) {
        if (!lowered.includes(member)) out.add(escapeRegex(member));
      }
    }
    if (out.size >= 20) break;
  }
  return [...out].slice(0, 20);
};

// Naive stemming assist: plural-stripped variant ("books" -> "book").
// Singular queries already substring-match plurals, so one direction suffices.
const stemVariants = (tokens) => {
  const out = new Set();
  for (const raw of tokens) {
    const t = raw.toLowerCase();
    if (t.length > 4 && t.endsWith("s") && !t.endsWith("ss")) {
      out.add(escapeRegex(t.slice(0, -1)));
    }
  }
  return [...out].slice(0, 5);
};

// Category intelligence: detect category values/labels mentioned in the
// query ("study material" <-> "study_material") so category intent ranks
// and is exposed to clients for shortcut chips.
const detectCategories = (sanitizedQuery) => {
  const normalized = sanitizedQuery.toLowerCase();
  const squashed = normalized.replace(/[\s_]+/g, "");
  const found = [];
  for (const value of Object.values(PRODUCT_CATEGORIES)) {
    const label = (PRODUCT_CATEGORY_LABELS[value] || "").toLowerCase();
    const valueSquashed = value.replace(/_/g, "");
    const labelSquashed = label.replace(/[\s_]+/g, "");
    if (
      (value.length >= 4 && normalized.includes(value.replace(/_/g, " "))) ||
      (label.length >= 4 && normalized.includes(label)) ||
      (valueSquashed.length >= 6 && squashed.includes(valueSquashed)) ||
      (labelSquashed.length >= 6 && squashed.includes(labelSquashed))
    ) {
      found.push({ value, label: PRODUCT_CATEGORY_LABELS[value] || value });
    }
  }
  return found.slice(0, 3);
};

export const searchProducts = async (queryOrOptions = {}, campusId, viewerGender = null, viewerRole = null) => {
  const options =
    typeof queryOrOptions === "string" ? { q: queryOrOptions } : queryOrOptions || {};
  const {
    q: query,
    sort = "relevant",
    category,
    condition,
    min_price,
    max_price,
    audience,
    posted_within,
    negotiable,
  } = options;
  let { page = 1, limit = 20 } = options;

  page = Number.parseInt(page, 10);
  limit = Number.parseInt(limit, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;
  if (!Number.isInteger(limit) || limit < 1) limit = 20;
  limit = Math.min(limit, 50);
  page = Math.min(page, 1000);
  const skip = (page - 1) * limit;

  if (typeof query !== "string" || query.trim().length === 0) {
    return {
      products: [],
      pagination: { total: 0, page, limit, totalPages: 1 },
    };
  }

  const sanitizedQuery = query.trim().slice(0, 100).toLowerCase();

  const safeQuery = escapeRegex(sanitizedQuery);

  const compactQuery = escapeRegex(sanitizedQuery.replace(/\s+/g, ""));
  const rawTokens = sanitizedQuery.split(/\s+/).slice(0, 5);
  const tokens = rawTokens.map(escapeRegex);
  const typoVariants = [
    // Raw tokens: transpositionVariants escapes its own output (passing the
    // already-escaped tokens double-escaped them, e.g. "c++" never matched).
    ...new Set(rawTokens.flatMap(transpositionVariants)),
  ].slice(0, 12);
  // Similar-meaning + stemming expansion for the fallback matcher.
  const synonymClauses = synonymVariants(rawTokens);
  const stemClauses = stemVariants(rawTokens);
  const matchedCategories = detectCategories(sanitizedQuery);

  const now = rankClock();

  // Base visibility filter + whitelisted facet filters.
  const baseMatch = {
    campus_id: requireCampusId(campusId),
    is_deleted: false,
    status: PRODUCT_STATUS.LISTED,
  };
  // Girls Corner 🌸 — search respects audience too. Default search never
  // includes girls-only (admins see everything). Girls-only categories
  // never appear outside Girls Mode.
  if (audience === "girls_only") {
    if (!canViewGirlsFeed(viewerGender, viewerRole)) throw girlsCornerError("GIRLS_CORNER_RESTRICTED");
    baseMatch.isGirlsOnly = true;
  } else if (!isAdminRole(viewerRole)) {
    baseMatch.isGirlsOnly = { $ne: true };
    baseMatch.category = { $nin: [...GIRLS_ONLY_CATEGORIES] };
  }
  if (typeof category === "string" && category) {
    if (audience !== "girls_only" && !isAdminRole(viewerRole) && isGirlsOnlyCategory(category)) {
      baseMatch.category = { $in: [] };
    } else {
      baseMatch.category = category;
    }
  }
  applyFacetFilters(baseMatch, { condition, posted_within, negotiable });
  // Price is applied after candidate scoping so the price bounds (below)
  // can be computed over the same result set without the price filter.
  const priceRange = buildPriceRange(min_price, max_price);

  // Speed: indexed $text first pass scopes candidates (stemming included).
  // Falls back to the full set when $text finds nothing (typos live there).
  let matchScope = baseMatch;
  if (sanitizedQuery.length >= 2) {
    try {
      const textSearch = sanitizedQuery.replace(/[-"\\]/g, " ").slice(0, 100);
      const textIds = await Product.find(
        { ...baseMatch, $text: { $search: textSearch } },
        { _id: 1 },
      )
        .limit(500)
        .lean();
      if (textIds.length > 0) {
        matchScope = { ...baseMatch, _id: { $in: textIds.map((d) => d._id) } };
      }
    } catch {
      // Malformed $text input or missing index: full regex scan below.
    }
  }
  const boundsScope = matchScope;
  if (priceRange) matchScope = { ...matchScope, selling_price: priceRange };

  const relevanceAdds = [
    {
      $cond: [
        {
          $regexMatch: {
            input: "$title",
            regex: safeQuery,
            options: "i",
          },
        },
        10,
        0,
      ],
    },
  ];
  // $or requires at least one clause, only score typos when variants exist.
  if (typoVariants.length > 0) {
    relevanceAdds.push({
      $cond: [
        {
          $or: typoVariants.map((variant) => ({
            $regexMatch: { input: "$title", regex: variant, options: "i" },
          })),
        },
        4,
        0,
      ],
    });
  }
  // Similar-meaning (+2) and explicit category intent (+6) scoring.
  if (synonymClauses.length > 0) {
    relevanceAdds.push({
      $cond: [
        {
          $or: synonymClauses.map((syn) => ({
            $regexMatch: { input: "$title", regex: syn, options: "i" },
          })),
        },
        2,
        0,
      ],
    });
  }
  if (matchedCategories.length > 0) {
    relevanceAdds.push({
      $cond: [
        {
          $in: [
            "$category",
            matchedCategories.map((c) => c.value),
          ],
        },
        6,
        0,
      ],
    });
  }

  const pipeline = [
    { $match: matchScope },

    {
      $match: {
        $or: [
          { title: { $regex: safeQuery, $options: "i" } },
          { title: { $regex: compactQuery, $options: "i" } },
          { description: { $regex: safeQuery, $options: "i" } },
          { category: { $regex: safeQuery, $options: "i" } },

          ...tokens.map((token) => ({
            title: { $regex: token, $options: "i" },
          })),

          ...typoVariants.map((variant) => ({
            title: { $regex: variant, $options: "i" },
          })),

          ...synonymClauses.map((syn) => ({
            title: { $regex: syn, $options: "i" },
          })),

          ...stemClauses.map((stem) => ({
            title: { $regex: stem, $options: "i" },
          })),
        ],
      },
    },

    {
      $addFields: {
        relevanceScore: { $add: relevanceAdds },
      },
    },

    // RECENCY (+ reserved rank, same rule as the feed)
    {
      $addFields: {
        hoursSinceCreated: {
          $divide: [{ $subtract: [now, "$createdAt"] }, 1000 * 60 * 60],
        },
        reservedRank: RESERVED_RANK,
      },
    },
    {
      $addFields: {
        recencyScore: {
          $divide: [1, { $add: ["$hoursSinceCreated", 1] }],
        },
      },
    },

    {
      $addFields: {
        finalScore: {
          $add: [
            "$relevanceScore",
            { $multiply: ["$recencyScore", 30] },
            // Plan perk: higher plans win ties between equally relevant results.
            { $multiply: [{ $ifNull: ["$seller_tier", 0] }, SEARCH_RANK_WEIGHT] },
          ],
        },
      },
    },
  ];

  const allowedSorts = ["relevant", "latest", "price_low", "price_high"];
  const safeSort = allowedSorts.includes(sort) ? sort : "relevant";
  const sortStage = {
    relevant: { reservedRank: 1, finalScore: -1, createdAt: -1, _id: -1 },
    latest: { reservedRank: 1, createdAt: -1, _id: -1 },
    price_low: { reservedRank: 1, selling_price: 1, createdAt: -1, _id: -1 },
    price_high: { reservedRank: 1, selling_price: -1, createdAt: -1, _id: -1 },
  }[safeSort];

  pipeline.push({ $sort: sortStage });
  pipeline.push({ $skip: skip }, { $limit: limit });

  pipeline.push(
    {
      $project: {
        title: 1,
        images: 1,
        selling_price: 1,
        original_price: 1,
        category: 1,
        condition: 1,
        createdAt: 1,
        is_boosted: 1,
        boost_tier: 1,
        hot_until: 1,
        status: 1,
        slug: 1,
        is_reserved: 1,
      },
    },
  );

  // Total from match stages only (same pattern as the feed).
  const totalPipeline = pipeline.filter((stage) => stage.$match);
  // Price bounds: same query + facets, minus the price filter (so the
  // slider always spans the real range of matching listings).
  const textMatch = pipeline[1]?.$match ? [pipeline[1]] : [];
  const boundsPipeline = [
    { $match: boundsScope },
    ...textMatch,
    { $group: { _id: null, minPrice: { $min: "$selling_price" }, maxPrice: { $max: "$selling_price" } } },
  ];
  const [products, total, priceMeta] = await Promise.all([
    Product.aggregate(pipeline),
    cachedCount(totalPipeline),
    feedMetaCache.memo(`sprice:${keyOf(boundsPipeline)}`, PRICE_META_TTL_MS, () =>
      Product.aggregate(boundsPipeline),
    ),
  ]);

  return {
    products,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    filterMeta: {
      price: { min: priceMeta[0]?.minPrice ?? 0, max: priceMeta[0]?.maxPrice ?? 0 },
    },
    matchedCategories,
  };
};

// Trending searches fallback: views + freshness + plan rank, cached 5 minutes
// per campus (a global cache would leak one campus's trends into another's).
const trendingCache = new Map();
const TRENDING_TTL_MS = 5 * 60 * 1000;

export const getTrendingProducts = async (limit = 8, campusId, viewerGender = null, viewerRole = null) => {
  const campusObjectId = requireCampusId(campusId);
  const adminView = isAdminRole(viewerRole);
  const cacheKey = `${campusObjectId.toString()}:${adminView ? "admin" : "all"}`;
  const now = Date.now();
  const cached = trendingCache.get(cacheKey);
  if (cached && cached.data.length > 0 && now - cached.at < TRENDING_TTL_MS) {
    return cached.data.slice(0, limit);
  }
  const filter = {
    campus_id: campusObjectId,
    is_deleted: false,
    status: PRODUCT_STATUS.LISTED,
    // Reserved listings sit out Trending until the deal is cancelled.
    is_reserved: { $ne: true },
  };
  if (!adminView) {
    filter.isGirlsOnly = { $ne: true };
    // Girls-only categories never trend outside Girls Mode.
    filter.category = { $nin: [...GIRLS_ONLY_CATEGORIES] };
  }
  // Trending = popularity that fades with age, plus the plan perk, so the
  // list keeps moving as new listings pick up views instead of freezing on
  // the all-time most-viewed. Candidates: the 100 most-viewed live listings.
  const nowDate = new Date(now);
  const products = await Product.aggregate([
    { $match: filter },
    { $sort: { views_count: -1, createdAt: -1 } },
    { $limit: 100 },
    {
      $addFields: {
        _ageDays: {
          $divide: [{ $subtract: [nowDate, "$createdAt"] }, 1000 * 60 * 60 * 24],
        },
      },
    },
    {
      $addFields: {
        _trendScore: {
          $add: [
            // views: 10 → 10, 100 → 20, 1000 → 30
            { $multiply: [{ $log10: { $add: [{ $ifNull: ["$views_count", 0] }, 1] } }, 10] },
            // freshness: today ≈ 20, 1 day old = 10, a week old ≈ 2.5
            { $divide: [20, { $add: [{ $max: ["$_ageDays", 0] }, 1] }] },
            // Plan perk: Pro / Pro+ listings rank higher in trending too.
            { $multiply: [{ $ifNull: ["$seller_tier", 0] }, TRENDING_RANK_WEIGHT] },
          ],
        },
      },
    },
    { $sort: { _trendScore: -1, createdAt: -1 } },
    { $limit: 8 },
    {
      $project: {
        title: 1,
        images: 1,
        selling_price: 1,
        category: 1,
        views_count: 1,
        is_boosted: 1,
        hot_until: 1,
        status: 1,
        slug: 1,
      },
    },
  ]);
  trendingCache.set(cacheKey, { data: products, at: now });
  // Bound memory: campuses are few, but never grow unbounded.
  if (trendingCache.size > 100) trendingCache.clear();
  return products.slice(0, limit);
};

// GET USER PRODUCTS
// Seller's own listings (My listings, profile, plan checks). Card fields
// only + the cover photo: descriptions, pickup snapshots (with phone) and
// extra photos stay in the DB until a single listing is opened. Served by
// the { seller_id, ... } index.
const MY_PRODUCT_CARD_FIELDS =
  "title slug status category selling_price original_price views_count createdAt updatedAt " +
  "attributes.color attributes.usage_duration is_boosted boost_expires_at boost_tier isGirlsOnly is_reserved";

export const getUserProducts = async (userId) => {
  return await Product.find(
    { seller_id: userId, is_deleted: false },
    { images: { $slice: 1 } },
  )
    .select(MY_PRODUCT_CARD_FIELDS)
    .sort({ createdAt: -1 })
    .lean();
};

// SOFT DELETE PRODUCT
export const deleteProduct = async (productId, userId) => {  const product = await Product.findOne({
    _id: productId,
    seller_id: userId,
  });

  if (!product) {
    throw new Error(
      "Product not found or you don't have permission to delete it",
    );
  }

  if (product.is_deleted) {
    throw new Error("Product is already deleted");
  }

  // Delete all uploaded images from ImageKit (best-effort, never fails request)
  await Promise.allSettled(
    product.images
      .filter((image) => image.fileId)
      .map((image) =>
        deleteImageSafely(image.fileId, {
          ownerId: userId,
          excludeProductId: product._id,
        }),
      ),
  );

  // Soft delete product + revoke any live boost exposure.
  product.is_deleted = true;
  product.is_boosted = false;
  product.boost_expires_at = undefined;
  product.boost_tier = undefined;
  product.hot_until = undefined; // tag ends with the listing's live run
  const saved = await product.save();
  await revokeBoostsForProduct(product._id);
  return saved;
};

// UPDATE PRODUCT (owner only). Editable: title/desc/prices/images/
// attributes/quantity/pickup snapshot. Listing-cap re-check is NOT needed
// for edits (no new active slot), but price floor/gap + image host pin are
// re-validated. Status changes go through dedicated transitions.
export const updateProduct = async (productId, userId, data = {}) => {
  // Strip privileged/server-controlled fields (defense-in-depth).
  delete data.seller_id;
  delete data.is_boosted;
  delete data.boost_expires_at;
  delete data.boost_tier;
  delete data.views_count;
  delete data.is_deleted;
  delete data.slug;
  delete data.location;
  delete data.campus_id;
  // The only client-driven status change is publishing a draft
  // (draft → listed). Every other transition has its own endpoint.
  const wantsPublish = data.status === PRODUCT_STATUS.LISTED;
  delete data.status;

  const product = await Product.findOne({
    _id: productId,
    seller_id: userId,
    is_deleted: false,
  });

  if (!product) {
    throw new Error("Product not found or you don't have permission to edit it");
  }
  const publishing = wantsPublish && product.status === PRODUCT_STATUS.DRAFT;

  const ALLOWED = new Set([
    "title",
    "description",
    "category",
    "condition",
    "selling_price",
    "original_price",
    "is_negotiable",
    "isGirlsOnly",
    "payment_preference",
    "images",
    "attributes",
    "pickup_address_snapshot",
    "quantity",
    "terms_version",
    "terms_accepted_at",
  ]);
  const updates = {};
  for (const key of Object.keys(data)) {
    if (ALLOWED.has(key) && data[key] !== undefined) updates[key] = data[key];
  }
  // Normalize terms_accepted_at (ISO string -> Date; null clears).
  if (updates.terms_accepted_at !== undefined) {
    if (updates.terms_accepted_at === null) {
      delete updates.terms_accepted_at;
    } else {
      const parsed = new Date(updates.terms_accepted_at);
      if (!Number.isNaN(parsed.getTime())) {
        updates.terms_accepted_at = parsed;
      } else {
        delete updates.terms_accepted_at;
      }
    }
  }

  if (updates.attributes?.purchase_date) {
    const parsed = new Date(updates.attributes.purchase_date);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid purchase date");
    }
    if (parsed.getTime() > Date.now()) {
      throw new Error("Purchase date cannot be in the future");
    }
    updates.attributes.purchase_date = parsed;
  } else if (updates.attributes && updates.attributes.purchase_date === null) {
    delete updates.attributes.purchase_date;
  }

  // Price guards on the merged (existing + incoming) values.
  const mergedSelling = updates.selling_price ?? product.selling_price;
  const mergedOriginal = updates.original_price ?? product.original_price;
  assertPriceGuards(mergedSelling, mergedOriginal);
  if (mergedOriginal && mergedSelling > mergedOriginal) {
    throw new Error("Selling price cannot be greater than original price");
  }
  // Girls Corner 🌸 — everyone→girls-only needs female; widening always allowed.
  // Moving into a girls-only category auto-enables Girl-only (and needs
  // female); listings already in one can never be widened to everyone.
  const confirmNotFemale = updates.confirmNotFemale;
  delete updates.confirmNotFemale;
  const mergedCategory = updates.category ?? product.category;
  if (isGirlsOnlyCategory(mergedCategory)) {
    updates.isGirlsOnly = true;
  }
  if (updates.isGirlsOnly !== undefined) {
    const wantsGirls = updates.isGirlsOnly === true || updates.isGirlsOnly === "true";
    if (!wantsGirls && isGirlsOnlyCategory(mergedCategory)) {
      updates.isGirlsOnly = true;
    } else {
      updates.isGirlsOnly = Boolean(wantsGirls);
    }
    if (updates.isGirlsOnly && !product.isGirlsOnly) {
      const { default: UserModel } = await import("../models/User.model.js");
      const editor = await UserModel.findById(userId).select("gender role").lean();
      assertCanListGirlsOnly(editor, confirmNotFemale);
      if (isEligibleGender(editor?.gender)) updates.sellerGenderSnapshot = "female";
    }
  } else if (isGirlsOnlyCategory(mergedCategory) && !product.isGirlsOnly) {
    // Category changed into a girls-only one without touching the flag.
    const { default: UserModel } = await import("../models/User.model.js");
    const editor = await UserModel.findById(userId).select("gender role").lean();
    assertCanListGirlsOnly(editor, confirmNotFemale);
    updates.isGirlsOnly = true;
    if (isEligibleGender(editor?.gender)) updates.sellerGenderSnapshot = "female";
  }
  assertImageHost(updates.images);
  await assertPickupSnapshot(updates.pickup_address_snapshot, userId);

  if (updates.quantity !== undefined) {
    const qty = Number(updates.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw campusError(400, "Quantity must be between 1 and 99.", "INVALID_QUANTITY");
    }
    updates.quantity = qty;
  }

  const oldSellingPrice = Number(product.selling_price);
  Object.assign(product, updates);

  // Publish a draft: same gates as creating a live listing (photos, plan
  // cap, 24h duplicate guard). Required-field validation comes free: the
  // schema's `required` rules switch on once status !== draft. Still ONE
  // write: status + fresh createdAt go out with the edits in this save(),
  // so a draft saved last week publishes as new (feed recency, "Listed
  // just now", Hot deal window).
  let publisher = null;
  if (publishing) {
    if (!product.images || product.images.length === 0) {
      throw campusError(400, "Add at least one photo before publishing.", "IMAGES_REQUIRED");
    }
    const { default: UserModel } = await import("../models/User.model.js");
    publisher = await UserModel.findById(userId).select("subscription").lean();
    const listingLimit = getListingLimit(publisher?.subscription);
    const titleRe = `^${escapeRegex(String(product.title || "").trim())}$`;
    const price = Number(product.selling_price);
    const [activeCount, duplicate] = await Promise.all([
      typeof listingLimit === "number"
        ? Product.countDocuments({ seller_id: userId, status: PRODUCT_STATUS.LISTED, is_deleted: false })
        : 0,
      Product.exists({
        _id: { $ne: product._id },
        seller_id: userId,
        status: PRODUCT_STATUS.LISTED,
        category: product.category,
        title: { $regex: titleRe, $options: "i" },
        selling_price: { $gte: price * 0.9, $lte: price * 1.1 },
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        is_deleted: false,
      }),
    ]);
    if (typeof listingLimit === "number" && activeCount >= listingLimit) {
      throw campusError(
        403,
        `Listing limit reached (${listingLimit} active listings on your plan). Upgrade to list more.`,
        "LISTING_LIMIT",
      );
    }
    if (duplicate) {
      throw campusError(400, "You already listed a similar product recently.", "DUPLICATE_LISTING");
    }
    product.status = PRODUCT_STATUS.LISTED;
    product.seller_tier = sellerRank(publisher?.subscription);
    product.set("createdAt", new Date(), { overwriteImmutable: true });
  }

  try {
    const saved = await product.save();
    // Race guard (same as createProduct): a parallel publish may have taken
    // the last plan slot between the pre-check and this save. Rare, and the
    // extra count only runs for capped plans.
    if (publishing) {
      const listingLimit = getListingLimit(publisher?.subscription);
      if (typeof listingLimit === "number") {
        const activeCount = await Product.countDocuments({
          seller_id: userId,
          status: PRODUCT_STATUS.LISTED,
          is_deleted: false,
        });
        if (activeCount > listingLimit) {
          await Product.updateOne({ _id: saved._id }, { $set: { status: PRODUCT_STATUS.DRAFT } });
          throw campusError(
            403,
            `Listing limit reached (${listingLimit} active listings on your plan). Upgrade to list more.`,
            "LISTING_LIMIT",
          );
        }
      }
    }
    // Fire price-drop wishlist alerts when price genuinely drops — fire-and-forget
    const newSellingPrice = Number(saved.selling_price);
    if (
      updates.selling_price !== undefined &&
      newSellingPrice < oldSellingPrice
    ) {
      notifyPriceDrop({
        productId: saved._id,
        productTitle: saved.title,
        oldPrice: oldSellingPrice,
        newPrice: newSellingPrice,
      }).catch(() => {});
    }
    return saved;
  } catch (err) {
    // Incomplete/invalid edit payloads are client errors, not 500s.
    if (err?.name === "ValidationError") {
      err.statusCode = 400;
    }
    throw err;
  }
};

// MARK SOLD (owner only): listed → sold, boost exposure cleared.
export const markProductSold = async (productId, userId) => {
  const product = await Product.findOne({
    _id: productId,
    seller_id: userId,
    is_deleted: false,
  });

  if (!product) {
    throw new Error("Product not found or you don't have permission to edit it");
  }

  if (product.status === PRODUCT_STATUS.SOLD) {
    return product;
  }

  if (product.status !== PRODUCT_STATUS.LISTED) {
    throw campusError(
      400,
      "Only active listed products can be marked as sold.",
      "INVALID_STATUS_TRANSITION",
    );
  }

  product.status = PRODUCT_STATUS.SOLD;
  product.is_boosted = false;
  product.boost_expires_at = undefined;
  product.boost_tier = undefined;
  product.hot_until = undefined; // tag ends with the listing's live run
  const saved = await product.save();
  await revokeBoostsForProduct(product._id);
  return saved;
};;

// UNLIST PRODUCT
export const unlistProduct = async (productId, userId) => {
  const product = await Product.findOne({
    _id: productId,
    seller_id: userId,
    is_deleted: false,
  });

  if (!product) {
    throw new Error(
      "Product not found or you don't have permission to unlist it",
    );
  }

  if (product.status === PRODUCT_STATUS.UNLISTED) {
    return product;
  }

  product.status = PRODUCT_STATUS.UNLISTED;
  // Unlisted listings lose all boost exposure immediately.
  product.is_boosted = false;
  product.boost_expires_at = undefined;
  product.boost_tier = undefined;
  product.hot_until = undefined; // tag ends with the listing's live run
  const saved = await product.save();
  await revokeBoostsForProduct(product._id);
  return saved;
};

// RELIST PRODUCT
export const relistProduct = async (productId, userId) => {
  const product = await Product.findOne({
    _id: productId,
    seller_id: userId,
    is_deleted: false,
  });

  if (!product) {
    throw new Error(
      "Product not found or you don't have permission to relist it",
    );
  }

  if (product.status === PRODUCT_STATUS.LISTED) {
    return product;
  }

  // Moderation holds: a listing staff blocked, or one auto-hidden for
  // reports, can't be relisted by the seller until staff review it.
  if (product.status === PRODUCT_STATUS.BLOCKED) {
    const error = new Error("This listing was removed by our team and can't be relisted.");
    error.statusCode = 403;
    error.code = "LISTING_BLOCKED";
    throw error;
  }
  if (product.auto_hidden_at) {
    const error = new Error("This listing is paused while our team reviews reports about it.");
    error.statusCode = 403;
    error.code = "LISTING_UNDER_REVIEW";
    throw error;
  }

  const prevStatus = product.status;

  // Relisting reactivates against the plan cap, same rule as creation.
  const { default: UserModel } = await import("../models/User.model.js");
  const owner = await UserModel.findById(product.seller_id)
    .select("subscription gender role")
    .lean();
  // Girls Corner 🌸 — relist re-checks female for girls-only (admins
  // already confirmed when they first listed it).
  // Girls-only categories auto-carry the flag (incl. legacy docs).
  if (isGirlsOnlyCategory(product.category)) {
    product.isGirlsOnly = true;
  }
  if (product.isGirlsOnly && !isEligibleGender(owner?.gender) && owner?.role !== "admin") {
    throw girlsCornerError("NOT_ELIGIBLE_GIRLS_ONLY");
  }
  const listingLimit = getListingLimit(owner?.subscription);
  if (typeof listingLimit === "number") {
    const activeCount = await Product.countDocuments({
      seller_id: product.seller_id,
      status: PRODUCT_STATUS.LISTED,
      is_deleted: false,
    });
    if (activeCount >= listingLimit) {
      const error = new Error(
        `Listing limit reached (${listingLimit} active listings on your plan). Upgrade to list more.`,
      );
      error.statusCode = 403;
      error.code = "LISTING_LIMIT";
      throw error;
    }
  }

  product.status = PRODUCT_STATUS.LISTED;
  let saved;
  try {
    saved = await product.save();
  } catch (err) {
    // Drafts missing required listing fields fail validation on relist,
    // that is a client error (incomplete draft), not a 500.
    if (err?.name === "ValidationError") {
      err.statusCode = 400;
    }
    throw err;
  }

  // Atomic post-check (race guard, same pattern as boost): parallel relists
  // may have filled the last plan slot, revert instead of overserving.
  const postLimit = getListingLimit(owner?.subscription);
  if (typeof postLimit === "number") {
    const activeAfter = await Product.countDocuments({
      seller_id: product.seller_id,
      status: PRODUCT_STATUS.LISTED,
      is_deleted: false,
    });
    if (activeAfter > postLimit) {
      product.status = prevStatus;
      await product.save();
      throw campusError(
        403,
        `Listing limit reached (${postLimit} active listings on your plan). Upgrade to list more.`,
        "LISTING_LIMIT",
      );
    }
  }

  return saved;
};

export const getMyDraftProducts = async (userId) => {
  return await Product.find({
    seller_id: userId,

    status: PRODUCT_STATUS.DRAFT,

    is_deleted: false,
  })
    .sort({ updatedAt: -1 })
    .lean();
};
