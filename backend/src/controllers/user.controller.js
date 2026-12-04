import bcrypt from "bcrypt";
import userModel from "../models/User.model.js";
import { PRODUCT_STATUS, USER_STATUS } from "../config/constants.js";
import Product from "../models/Product.model.js";
import Deal from "../models/deal.model.js";
import { deleteImageSafely, getFileOwnership } from "../utils/imagekit.js";
import { safeErrorMessage } from "../utils/response.js";
import { computeLevel, xpToNextLevel, levelProgress, computeAndAwardBadges, scheduleBadgeRecompute } from "../services/badgeService.js";
import { clearAuthCookies } from "../services/auth.service.js";
import { getInsights } from "../services/insights.service.js";
import { autoVerifyFromAccountEmail, campusDomainsFor, getCollegeStatus, sendCollegeOtp, verifyCollegeOtp } from "../services/collegeVerification.service.js";
import {
  cancelGenderRequest,
  deleteIdCard,
  getGenderRequestStatus,
  submitGenderRequest,
} from "../services/genderRequest.service.js";

// The signed-in user's own profile: never ship credentials or internal
// session/token bookkeeping, and never the precise GPS fix (the client caches
// this object). Secrets with select:false stay excluded as well.
const SELF_PROFILE_EXCLUDE = [
  "-password",
  "-refresh_token",
  "-refresh_token_prev",
  "-refresh_token_prev_expires_at",
  "-verifyTokenEmail",
  "-verifyTokenEmailExpiry",
  "-college_email_otp",
  "-tokenVersion",
  "-reset_password_token",
  "-reset_password_expiry",
  "-forgot_password_otp",
  "-forgot_password_expiry",
  "-oauth_login_token",
  "-oauth_login_expiry",
  "-current_lat",
  "-current_long",
  "-location_updated_at",
  "-gamification.rewards_claimed",
].join(" ");

// GET USER PROFILE
// first_listed_at backfill already attempted for these users (this process).
const firstListedChecked = new Set();

export const getUserProfile = async (req, res) => {
  try {
    const userId = req.userId;

    const user = await userModel
      .findById(userId)
      .select(SELF_PROFILE_EXCLUDE)
      .populate("campus_id", "slug name short_name city state is_active email_domains")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User Not Found",
        success: false,
        error: true,
      });
    }

    // Explicit boolean (lean() skips schema defaults on older accounts), so
    // the client can tell "not verified" from "not loaded yet".
    // Signed in with their college email (verified inbox or Google)? Then
    // they already proved it: grant the tick without the Settings OTP.
    try {
      if (await autoVerifyFromAccountEmail(user)) {
        user.is_college_verified = true;
        user.college_email = String(user.email).trim().toLowerCase();
        user.college_verified_at = new Date();
      }
    } catch {
      // best-effort; the Settings flow still works
    }
    user.is_college_verified = Boolean(user.is_college_verified);
    // Whether this campus supports college email verification yet (VIT
    // campuses do; other colleges once their student domain is added).
    user.college_verification_available = campusDomainsFor(user.campus_id).length > 0;
    if (user.campus_id && typeof user.campus_id === "object") delete user.campus_id.email_domains;

    // Older accounts: derive "first listed" once from their history
    // (deleted/sold listings included), then it's stored for good.
    // Users who never listed have nothing to stamp, so without a memo this
    // ran 2 queries on EVERY profile load forever. Check once per process.
    if (!user.first_listed_at && !firstListedChecked.has(String(userId))) {
      if (firstListedChecked.size > 50_000) firstListedChecked.clear();
      firstListedChecked.add(String(userId));
      const first = await Product.findOne({ seller_id: userId, status: { $ne: PRODUCT_STATUS.DRAFT } })
        .sort({ createdAt: 1 })
        .select("createdAt")
        .lean();
      const sale = first ? null : await Deal.findOne({ "sale.seller_id": userId }).select("completed_at").lean();
      const at = first?.createdAt || sale?.completed_at || null;
      if (at) {
        user.first_listed_at = at;
        userModel.updateOne({ _id: userId, first_listed_at: null }, { $set: { first_listed_at: at } }).catch(() => {});
      }
    }

    if (user.gamification) {
      const xp = user.gamification.total_xp || 0;
      const level = computeLevel(xp);
      user.gamification.level = level;
      user.gamification.xp_to_next_level = xpToNextLevel(xp);
      user.gamification.progress_percent = levelProgress(xp);
      user.gamification.next_level = level + 1;
    }

    return res.status(200).json({
      message: "User Profile Fetched Successfully",
      success: true,
      error: false,
      user: user, // keep same key for frontend
    });
  } catch (err) {
    console.error("Error fetching in getUserProfile", err);

    return res.status(500).json({
      message: safeErrorMessage(err),
      success: false,
      error: true,
    });
  }
};

// UPDATE USER PROFILE
export const updateUserProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const { mobile, gender, campus_slug } = req.body;

    const updateData = {};

    // Mobile validation
    if (mobile !== undefined) {
      if (!/^\d{10}$/.test(mobile)) {
        return res.status(400).json({
          message: "Mobile must be 10 digits",
          success: false,
          error: true,
        });
      }
      updateData.mobile = mobile;
    }

    // Gender: set-once via onboarding gate, then locked (admin approval only).
    // First set (gender==null) is free. Later changes via this route are
    // rejected — users must file POST /requestGenderChange for admin review.
    if (gender !== undefined) {
      const allowed = ["male", "female", "other"];
      if (!allowed.includes(gender)) {
        return res.status(400).json({
          message: "Invalid gender value",
          success: false,
          error: true,
        });
      }
      const current = await userModel.findById(userId).select("gender genderUpdatedAt role").lean();
      if (current && current.gender !== gender) {
        if (current.gender !== null && current.gender !== undefined) {
          return res.status(403).json({
            message: "Gender is locked. Please request admin approval to change it.",
            success: false,
            error: true,
            code: "GENDER_LOCKED",
          });
        }
        updateData.gender = gender;
        updateData.genderUpdatedAt = new Date();
      }
    }

    // Campus selection (onboarding gate + Settings change).
    // Slug validated against active directory; live listings migrate
    // to the new campus in the same request.
    let movedListings = 0;
    if (campus_slug !== undefined) {
      const { getActiveCampusBySlug } = await import(
        "../services/campus.service.js"
      );
      let campus;
      try {
        campus = await getActiveCampusBySlug(campus_slug);
      } catch (e) {
        return res.status(e.statusCode || 400).json({
          message: e.message,
          success: false,
          error: true,
          ...(e.code ? { code: e.code } : {}),
        });
      }
      updateData.campus_id = campus._id;

      // Night Mart 🌙: a hostel block on another campus no longer applies.
      try {
        const { clearHostelIfOtherCampus } = await import("../services/nightMart.service.js");
        await clearHostelIfOtherCampus(userId, campus._id);
      } catch (e) {
        console.error("[NightMart] hostel check after campus change failed:", e?.message);
      }

      try {
        const Product = (await import("../models/Product.model.js")).default;
        const result = await Product.updateMany(
          { seller_id: userId, is_deleted: false, status: "listed" },
          { $set: { campus_id: campus._id } },
        );
        movedListings = result?.modifiedCount || 0;
      } catch {
        // best-effort only — profile update still succeeds
      }
    }

    const updatedUser = await userModel
      .findByIdAndUpdate(userId, updateData, {
        new: true,
        runValidators: true,
      })
      .select(SELF_PROFILE_EXCLUDE)
      .populate("campus_id", "slug name short_name city state is_active")
      .lean();

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found",
        success: false,
        error: true,
      });
    }

    // Recompute badges/gamification in background if profile fields change
    // Coalesced: bursts of edits trigger one recompute (badgeService).
    scheduleBadgeRecompute(userId);

    if (updatedUser.gamification) {
      const xp = updatedUser.gamification.total_xp || 0;
      const level = computeLevel(xp);
      updatedUser.gamification.level = level;
      updatedUser.gamification.xp_to_next_level = xpToNextLevel(xp);
      updatedUser.gamification.progress_percent = levelProgress(xp);
      updatedUser.gamification.next_level = level + 1;
    }

    // Girls Corner 🌸 auto-unlist: leaving female unlists girls-only listings
    // (reversible via relist once eligible again). Widening is free.
    let unlistedGirlsOnly = 0;
    if (updateData.gender !== undefined && updateData.gender !== "female") {
      try {
        const Product = (await import("../models/Product.model.js")).default;
        const r = await Product.updateMany(
          { seller_id: userId, isGirlsOnly: true, status: "listed", is_deleted: false },
          { $set: { status: "unlisted", is_boosted: false } },
        );
        unlistedGirlsOnly = r?.modifiedCount || 0;
      } catch {
        // best-effort only
      }
    }

    return res.status(200).json({
      message: "Profile updated successfully",
      success: true,
      error: false,
      user: updatedUser, // keep same key
      movedListings,
      unlistedGirlsOnly,
    });
  } catch (err) {
    console.error("Error updating profile:", err);

    return res.status(500).json({
      message: safeErrorMessage(err),
      success: false,
      error: true,
    });
  }
};

export const updateUserAvatar = async (req, res) => {
  try {
    const userId = req.userId;
    const { avatar } = req.body;

    if (!avatar?.url || !avatar?.fileId) {
      return res.status(400).json({
        success: false,
        error: true,
        message: "Avatar URL and fileId are required",
      });
    }

    if (
      typeof avatar.url !== "string" ||
      !avatar.url.startsWith("https://") ||
      avatar.url.length > 2048
    ) {
      return res.status(400).json({
        success: false,
        error: true,
        message: "Invalid avatar URL",
      });
    }

    // Pin avatars to ImageKit endpoint when configured, allow Google avatars
    const endpoint = process.env.IMAGEKIT_URL_ENDPOINT;
    // Fail closed: without a configured endpoint we cannot verify host.
    if (!endpoint) {
      return res.status(500).json({
        success: false,
        error: true,
        message: "Avatar service unavailable",
      });
    }
    // Compare with a trailing slash so "https://ik.imagekit.io/abc" does not
    // also accept another account's "https://ik.imagekit.io/abcdef/...".
    const endpointPrefix = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;
    const isImageKit = avatar.url.startsWith(endpointPrefix);
    const isGoogle = /^https:\/\/lh\d*\.googleusercontent\.com\//.test(avatar.url);
    if (!isImageKit && !isGoogle) {
      return res.status(400).json({
        success: false,
        error: true,
        message: "Avatar must be hosted on our image service",
      });
    }

    if (
      typeof avatar.fileId !== "string" ||
      !/^[A-Za-z0-9_\-/]+$/.test(avatar.fileId) ||
      avatar.fileId.length > 256
    ) {
      // Google avatars have no fileId - allow empty fileId for them
      if (!(isGoogle && !avatar.fileId)) {
        return res.status(400).json({
          success: false,
          error: true,
          message: "Invalid avatar file ID",
        });
      }
    }

    // Ownership: the new avatar file must be the caller's own upload.
    // Otherwise a user could adopt someone else's fileId and have it
    // purged on their next avatar change.
    if (isImageKit && avatar.fileId) {
      const ownership = await getFileOwnership(avatar.fileId);
      if (
        !ownership.exists ||
        (ownership.ownerId && ownership.ownerId !== String(userId).toLowerCase())
      ) {
        return res.status(403).json({
          success: false,
          error: true,
          message: "Avatar file must be your own upload",
        });
      }
    }

    const user = await userModel.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: true,
        message: "User not found",
      });
    }

    // Delete previous uploaded avatar (ownership + reference checked).
    if (user.avatar?.fileId && user.avatar.fileId !== avatar.fileId) {
      await deleteImageSafely(user.avatar.fileId, {
        ownerId: userId,
        excludeUserId: userId,
      });
    }

    user.avatar = {
      url: avatar.url,
      fileId: avatar.fileId,
    };

    await user.save();

    const updatedUser = await userModel
      .findById(userId)
      .select(SELF_PROFILE_EXCLUDE)
      .lean();

    // Coalesced: bursts of edits trigger one recompute (badgeService).
    scheduleBadgeRecompute(userId);

    if (updatedUser?.gamification) {
      const xp = updatedUser.gamification.total_xp || 0;
      const level = computeLevel(xp);
      updatedUser.gamification.level = level;
      updatedUser.gamification.xp_to_next_level = xpToNextLevel(xp);
      updatedUser.gamification.progress_percent = levelProgress(xp);
      updatedUser.gamification.next_level = level + 1;
    }

    return res.status(200).json({
      success: true,
      error: false,
      message: "Avatar updated successfully",
      user: updatedUser,
    });
  } catch (err) {
    console.error("Error updating avatar:", err);

    return res.status(500).json({
      success: false,
      error: true,
      message: safeErrorMessage(err, "Internal server error"),
    });
  }
};

export const removeUserAvatar = async (req, res) => {
  try {
    const userId = req.user._id;

    const user = await userModel.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Delete custom avatar from ImageKit
    if (user.avatar?.fileId) {
      await deleteImageSafely(user.avatar.fileId, {
        ownerId: userId,
        excludeUserId: userId,
      });
    }

    // Remove custom avatar
    user.avatar = {
      url: null,
      fileId: null,
    };

    await user.save();

    const safeUser = await userModel
      .findById(userId)
      .select(SELF_PROFILE_EXCLUDE)
      .lean();

    return res.status(200).json({
      success: true,
      message: "Avatar removed successfully",
      user: safeUser,
    });
  } catch (error) {
    console.error("Remove avatar error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove avatar",
    });
  }
};

// DELETE ACCOUNT (SOFT DELETE)
export const deleteAccount = async (req, res) => {
  try {
    const userId = req.userId;
    const { password } = req.body || {};

    // Password re-auth: a stolen session alone must not delete the account.
    // Google-only accounts have no known password — they set one via
    // Forgot Password first (surfaced in the UI error below).
    if (!password || typeof password !== "string") {
      return res.status(400).json({
        message: "Please enter your password to confirm deletion.",
        success: false,
        error: true,
        code: "PASSWORD_REQUIRED",
      });
    }

    const account = await userModel.findById(userId).select("+password");
    if (!account) {
      return res.status(404).json({
        message: "User not found or already deleted",
        success: false,
        error: true,
      });
    }

    const bcryptOk = await bcrypt.compare(password, account.password);
    if (!bcryptOk) {
      return res.status(403).json({
        message:
          "Incorrect password. Google sign-in users can set one via Forgot Password first.",
        success: false,
        error: true,
        code: "INVALID_PASSWORD",
      });
    }

    const deletedUser = await userModel.findByIdAndUpdate(
      userId,
      {
        status: USER_STATUS.INACTIVE,
        refresh_token: null,
        refresh_token_prev: null,
        refresh_token_prev_expires_at: null,
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );

    if (!deletedUser) {
      return res.status(404).json({
        message: "User not found or already deleted",
        success: false,
        error: true,
      });
    }

    // Unlist live listings so ghost storefronts don't remain
    let deletedProductIds = [];
    try {
      const Product = (await import("../models/Product.model.js")).default;
      const owned = await Product.find(
        { seller_id: userId, is_deleted: false },
        { _id: 1 },
      ).lean();
      deletedProductIds = (owned || []).map((p) => p._id);
      await Product.updateMany(
        { seller_id: userId, is_deleted: false, status: "listed" },
        { $set: { status: "unlisted", is_boosted: false } },
      );
      // Clear boost flags on all owned listings (sold/unlisted included)
      await Product.updateMany(
        { seller_id: userId, is_boosted: true },
        { $set: { is_boosted: false } },
      );
    } catch {
      // best-effort only
    }

    // Best-effort orphan cleanup: pull owned products from others'
    // wishlists, delete Boost docs (credits stay spent), clear wishlists.
    try {
      if (deletedProductIds.length > 0) {
        await userModel.updateMany(
          { wishlist: { $in: deletedProductIds } },
          { $pull: { wishlist: { $in: deletedProductIds } } },
        );
      }
    } catch {
      // best-effort only
    }
    try {
      const Boost = (await import("../models/Boost.model.js")).default;
      await Boost.deleteMany({ user_id: userId });
    } catch {
      // best-effort only
    }
    // A pending gender request's ID photo goes with the account.
    try {
      await deleteIdCard(userId);
      await userModel.updateOne(
        { _id: userId, "genderChangeRequest.status": "pending" },
        { $set: { "genderChangeRequest.status": "cancelled", "genderChangeRequest.reviewedAt": new Date() } },
      );
    } catch {
      // best-effort only
    }
    // Unideals AI chats are personal data with no reason to outlive the account.
    try {
      const AssistantConversation = (await import("../models/AssistantConversation.model.js")).default;
      await AssistantConversation.deleteMany({ user_id: userId });
    } catch {
      // best-effort only
    }

    // Reuse the shared clearer so Secure/SameSite/Path always match the
    // flags the cookies were set with (a mismatched clear leaves orphans).
    clearAuthCookies(res);

    res.status(200).json({
      message: "Account deleted successfully",
      success: true,
      error: false,
    });
  } catch (err) {
    console.error("Error in deleteAccount controller:", err);

    return res.status(500).json({
      message: safeErrorMessage(err, "Server error while deleting account"),
      success: false,
      error: true,
    });
  }
};
// Chat preferences: wallpaper + read receipts + typing indicators.
// Strict whitelist, unknown keys ignored, wrong types rejected.
const CHAT_WALLPAPERS = ["default", "campus", "grid", "paper", "waves"];

export const updateChatSettings = async (req, res) => {
  try {
    const userId = req.userId;
    const body = req.body || {};
    const set = {};

    if (body.wallpaper !== undefined) {
      if (typeof body.wallpaper !== "string" || !CHAT_WALLPAPERS.includes(body.wallpaper)) {
        return res.status(400).json({
          message: "Invalid wallpaper",
          success: false,
          error: true,
        });
      }
      set["chat_settings.wallpaper"] = body.wallpaper;
    }
    for (const key of ["read_receipts", "typing_indicators"]) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== "boolean") {
          return res.status(400).json({
            message: `Invalid value for ${key}`,
            success: false,
            error: true,
          });
        }
        set[`chat_settings.${key}`] = body[key];
      }
    }

    if (Object.keys(set).length === 0) {
      return res.status(400).json({
        message: "Nothing to update",
        success: false,
        error: true,
      });
    }

    // Read receipts control is a Pro/Pro+ perk (admins are always entitled).
    // Base users stay on the default (enabled) and cannot switch it off.
    if (set["chat_settings.read_receipts"] === false) {
      const me = await userModel
        .findById(userId)
        .select("subscription role")
        .lean();
      const entitled =
        me &&
        (me.role === "admin" ||
          me.subscription === "pro" ||
          me.subscription === "pro_plus");
      if (!entitled) {
        return res.status(403).json({
          message: "Read receipts control is a Pro feature. Upgrade to unlock it.",
          success: false,
          error: true,
          code: "UPGRADE_REQUIRED",
        });
      }
    }

    const updated = await userModel
      .findByIdAndUpdate(userId, { $set: set }, { new: true })
      .select("chat_settings")
      .lean();

    if (!updated) {
      return res.status(404).json({
        message: "User Not Found",
        success: false,
        error: true,
      });
    }

    return res.status(200).json({
      message: "Chat settings updated",
      success: true,
      error: false,
      chat_settings: {
        wallpaper: "default",
        read_receipts: true,
        typing_indicators: true,
        ...(updated.chat_settings || {}),
      },
    });
  } catch (err) {
    console.error("Error updating chat settings:", err);
    return res.status(500).json({
      message: safeErrorMessage(err),
      success: false,
      error: true,
    });
  }
};

// GENDER CHANGE REQUESTS (gender is set-once; changes need staff approval).
// POST is multipart: `requestedGender` + an `idCard` photo of the college ID.
// Re-sending while pending replaces the request and the photo.
const sendGenderError = (res, err, fallback) => {
  const status = err?.statusCode && err.statusCode < 500 ? err.statusCode : 500;
  if (status === 500) console.error(fallback, err);
  return res.status(status).json({ message: safeErrorMessage(err, fallback), success: false, error: true });
};

export const requestGenderChange = async (req, res) => {
  try {
    const genderChangeRequest = await submitGenderRequest({
      userId: req.userId,
      requestedGender: req.body?.requestedGender,
      file: req.file,
    });
    return res.status(200).json({
      message: "Request sent. Our team will review your ID and get back to you.",
      success: true,
      error: false,
      genderChangeRequest,
    });
  } catch (err) {
    return sendGenderError(res, err, "Could not send your request");
  }
};

export const cancelGenderChange = async (req, res) => {
  try {
    const genderChangeRequest = await cancelGenderRequest(req.userId);
    return res.status(200).json({
      message: "Request cancelled and your ID photo deleted.",
      success: true,
      error: false,
      genderChangeRequest,
    });
  } catch (err) {
    return sendGenderError(res, err, "Could not cancel your request");
  }
};

export const getGenderChangeStatus = async (req, res) => {
  try {
    const status = await getGenderRequestStatus(req.userId);
    return res.status(200).json({ success: true, error: false, ...status });
  } catch (err) {
    return sendGenderError(res, err, "Could not load your request");
  }
};

// GET /api/user/insights: earnings, spend, deals waiting and rating for Overview.
export const getMyInsights = async (req, res) => {
  try {
    const data = await getInsights(req.userId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: safeErrorMessage(error, "Could not load insights") });
  }
};

// ── College email verification (verified tick) ──
const sendCollegeError = (res, err, fallback) => {
  const status = err?.statusCode && err.statusCode < 600 ? err.statusCode : 500;
  if (status >= 500) console.error(fallback, err?.message || err);
  // Our own AppErrors (incl. 503 "couldn't send the code") are safe to show;
  // anything unexpected gets the generic fallback.
  const message = err?.isOperational ? err.message : safeErrorMessage(err, fallback);
  return res.status(status).json({ message, success: false, error: true });
};

// GET /api/user/college-verification
export const getCollegeVerification = async (req, res) => {
  try {
    const data = await getCollegeStatus(req.userId);
    return res.status(200).json({ success: true, error: false, data });
  } catch (err) {
    return sendCollegeError(res, err, "Could not load verification status");
  }
};

// POST /api/user/college-verification/send-otp { email }
export const sendCollegeVerificationOtp = async (req, res) => {
  try {
    const data = await sendCollegeOtp(req.userId, req.body?.email);
    return res.status(200).json({ success: true, error: false, message: `We sent a 6-digit code to ${data.email}.`, data });
  } catch (err) {
    return sendCollegeError(res, err, "Could not send the code");
  }
};

// POST /api/user/college-verification/verify { code }
export const verifyCollegeVerificationOtp = async (req, res) => {
  try {
    const data = await verifyCollegeOtp(req.userId, req.body?.code);
    // +50 XP is part of the badge recompute; best-effort.
    computeAndAwardBadges(req.userId).catch(() => {});
    return res.status(200).json({ success: true, error: false, message: "College email verified. Your verified tick is live.", data });
  } catch (err) {
    return sendCollegeError(res, err, "Could not verify the code");
  }
};
