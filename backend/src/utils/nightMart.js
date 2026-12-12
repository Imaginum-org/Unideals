/**
 * Night Mart 🌙 helpers: the night window, block rules, error objects and
 * post text checks. Pure functions (no DB) so they are easy to test.
 * Spec: docs/features/night-mart.md
 *
 * Time maths NEVER uses Date#getHours(): that reads the process timezone,
 * and the API host (and the job registry) run in UTC. Every wall-clock
 * question is answered in the campus timezone through Intl.
 */
import { maskPersonalInfo } from "./maskPersonalInfo.js";
import { NIGHT_BLOCKLIST, NIGHT_DEFAULTS, NIGHT_MEDICINE_TERMS, NIGHT_POST_NIGHTS } from "../config/nightMart.js";

// ─── Errors ────────────────────────────────────────────────────────────────

export const NIGHT_ERRORS = Object.freeze({
  NIGHT_MART_DISABLED: { statusCode: 404, message: "Not found" },
  NIGHT_MART_CLOSED: { statusCode: 403, message: "Night Deals is closed right now." },
  HOSTEL_REQUIRED: { statusCode: 409, message: "Pick your hostel block to use Night Deals." },
  HOSTEL_INACTIVE: { statusCode: 409, message: "Your block was updated. Please pick your block again." },
  HOSTEL_GENDER_MISMATCH: { statusCode: 403, message: "You can't select this block." },
  GENDER_REQUIRED: { statusCode: 409, message: "Set your gender in Settings first." },
  HOSTEL_LOCKED: { statusCode: 429, message: "Your block is locked. Request a change with your hostel ID." },
  HOSTEL_REQUEST_PENDING: { statusCode: 409, message: "You already have a block-change request pending." },
  HOSTEL_NOT_FOUND: { statusCode: 404, message: "Hostel block not found." },
  RULES_NOT_ACCEPTED: { statusCode: 409, message: "Please accept the Night Deals rules." },
  COLLEGE_VERIFICATION_REQUIRED: { statusCode: 403, message: "Cash swaps need the college-verified tick. Verify your college email in Settings." },
  NIGHT_BANNED: { statusCode: 403, message: "You're paused from Night Deals for now." },
  NIGHT_LIMIT_REACHED: { statusCode: 429, message: "You've hit tonight's limit." },
  DUPLICATE_NIGHT_POST: { statusCode: 409, message: "You just posted this." },
  PROHIBITED_ITEM: { statusCode: 422, message: "This item isn't allowed on Night Deals (hostel rules)." },
  MEDICINE_NOT_ALLOWED: { statusCode: 422, message: "Medicines can't be posted on Night Deals. Feeling unwell? Contact your block warden or the campus health centre." },
  INAPPROPRIATE_TEXT: { statusCode: 422, message: "Please keep your post clean." },
  PRICE_OUT_OF_RANGE: { statusCode: 422, message: "That price isn't allowed here." },
  PRICE_TOO_HIGH: { statusCode: 422, message: "That's too far above MRP for Night Deals." },
  CASH_SWAP_DISABLED: { statusCode: 403, message: "Cash swaps are turned off on your campus." },
  CASH_SWAP_LIMIT: { statusCode: 422, message: "That cash swap amount isn't allowed." },
  CASH_SWAP_FEE_NOT_ALLOWED: { statusCode: 422, message: "Cash swaps must be exact. No fee." },
  POST_LOCKED_AFTER_RESPONSE: { statusCode: 409, message: "People already replied, so you can only lower the price." },
  NIGHT_POST_NOT_FOUND: { statusCode: 404, message: "Post not found." },
  NIGHT_POST_CLOSED: { statusCode: 410, message: "This post has ended." },
  SELF_RESPONSE: { statusCode: 400, message: "That's your own post." },
  NIGHT_CHAT_CLOSED: { statusCode: 403, message: "This night chat has closed. You can still report it." },
  NOT_A_PRODUCT_CHAT: { statusCode: 400, message: "Not available in a Night Deals chat." },
  NIGHT_THREAD_CLOSED: { statusCode: 409, message: "This night deal is already finished." },
  ALREADY_REPORTED: { statusCode: 409, message: "You already reported this." },
});

export const nightError = (code, extra = {}) => {
  const base = NIGHT_ERRORS[code] || { statusCode: 400, message: code };
  const err = new Error(extra.message || base.message);
  err.statusCode = extra.statusCode || base.statusCode;
  err.code = code;
  err.isOperational = true;
  for (const [k, v] of Object.entries(extra)) {
    if (k !== "message" && k !== "statusCode" && v !== undefined) err[k] = v;
  }
  return err;
};

// Fields of a night error the API sends back (besides message + code).
export const NIGHT_ERROR_EXTRAS = ["opensAt", "until", "retryAfter", "limit", "term"];

// ─── Config ────────────────────────────────────────────────────────────────

const plain = (v) => (v && typeof v.toObject === "function" ? v.toObject() : v || {});

/** Campus.night_mart merged over the defaults (handles old documents). */
export const resolveNightConfig = (raw) => {
  const cfg = plain(raw);
  return {
    ...NIGHT_DEFAULTS,
    ...cfg,
    limits: { ...NIGHT_DEFAULTS.limits, ...plain(cfg.limits) },
    cash_swap: { ...NIGHT_DEFAULTS.cash_swap, ...plain(cfg.cash_swap) },
    override: { mode: "auto", until: null, reason: null, ...plain(cfg.override) },
    extra_blocked_terms: Array.isArray(cfg.extra_blocked_terms) ? cfg.extra_blocked_terms : [],
  };
};

// ─── Time ──────────────────────────────────────────────────────────────────

export const HM_RX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const parseHM = (value) => {
  const m = HM_RX.exec(String(value ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const pad = (n) => String(n).padStart(2, "0");

const formatters = new Map();
const formatterFor = (timeZone) => {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
};

/** Wall-clock parts of an instant in a timezone. */
export const zonedParts = (date, timeZone) => {
  const out = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(date)) out[type] = value;
  const hour = Number(out.hour) % 24; // some engines print 24 for midnight
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour,
    minute: Number(out.minute),
    second: Number(out.second),
  };
};

const offsetMs = (date, timeZone) => {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
};

/** A wall-clock time (date + minutes after midnight) in a timezone → instant. */
export const zonedToUtc = ([y, m, d], minutes, timeZone) => {
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = offsetMs(new Date(guess), timeZone);
  let t = guess - first;
  const second = offsetMs(new Date(t), timeZone);
  if (second !== first) t = guess - second; // DST edge (not used in India, kept correct)
  return new Date(t);
};

const addDays = ([y, m, d], n) => {
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
};

const ymdKey = ([y, m, d]) => `${y}-${pad(m)}-${pad(d)}`;

/**
 * The scheduled window that contains `now`, or the next one.
 * Returns { opensAt, closesAt, nightKey, isOpen }.
 */
const scheduledWindow = (now, openM, closeM, timeZone) => {
  const p = zonedParts(now, timeZone);
  const today = [p.year, p.month, p.day];
  const nowM = p.hour * 60 + p.minute;
  const crosses = closeM <= openM;
  let openDay;
  if (crosses) {
    openDay = nowM < closeM ? addDays(today, -1) : today;
  } else {
    openDay = nowM >= closeM ? addDays(today, 1) : today;
  }
  const opensAt = zonedToUtc(openDay, openM, timeZone);
  const closesAt = zonedToUtc(crosses ? addDays(openDay, 1) : openDay, closeM, timeZone);
  return { opensAt, closesAt, nightKey: ymdKey(openDay), isOpen: now >= opensAt && now < closesAt };
};

/** Local date of (now - 12h): the "night" a moment belongs to outside the schedule. */
const nightKeyFallback = (now, timeZone) => {
  const p = zonedParts(new Date(now.getTime() - 12 * 60 * 60 * 1000), timeZone);
  return ymdKey([p.year, p.month, p.day]);
};

/** Opening and closing minutes: the block's own timing, else the campus's. */
const windowMinutes = (cfg, hostel) => ({
  openM: parseHM(hostel?.night_mart?.opens_at) ?? parseHM(cfg.opens_at) ?? parseHM(NIGHT_DEFAULTS.opens_at),
  closeM: parseHM(hostel?.night_mart?.closes_at) ?? parseHM(cfg.closes_at) ?? parseHM(NIGHT_DEFAULTS.closes_at),
});

/**
 * NIGHT_MART_ALWAYS_OPEN=true removes the time window (testing / pilots):
 * every enabled campus is open all day. Campus off, a paused block and an
 * admin "force closed" still win. Read at call time so it can be flipped
 * with a restart and no code change.
 */
export const isAlwaysOpen = () => String(process.env.NIGHT_MART_ALWAYS_OPEN || "").toLowerCase() === "true";

const ALWAYS_OPEN_HORIZON_MS = 24 * 60 * 60 * 1000;

/**
 * Is Night Mart open for this campus (and block) right now?
 *
 * Precedence: campus off → block paused → force_closed → force_open →
 * block timing → campus timing.
 *
 * @returns {{ enabled, isOpen, reason, opensAt, closesAt, nightKey, timezone, serverNow, override }}
 */
export const getNightWindow = ({ config, hostel = null, now = new Date() }) => {
  const cfg = resolveNightConfig(config);
  const timeZone = cfg.timezone || NIGHT_DEFAULTS.timezone;
  const base = { enabled: Boolean(cfg.enabled), timezone: timeZone, serverNow: now };
  if (!cfg.enabled) return { ...base, isOpen: false, reason: "disabled", opensAt: null, closesAt: null, nightKey: null };

  const { openM, closeM } = windowMinutes(cfg, hostel);
  const sched = scheduledWindow(now, openM, closeM, timeZone);

  if (hostel && hostel.night_mart?.enabled === false) {
    return { ...base, isOpen: false, reason: "block_paused", opensAt: null, closesAt: null, nightKey: sched.nightKey };
  }

  const ov = cfg.override || {};
  const until = ov.until ? new Date(ov.until) : null;
  const overrideActive = until && until > now && (ov.mode === "force_open" || ov.mode === "force_closed");
  const override = overrideActive ? { mode: ov.mode, until, reason: ov.reason || null } : null;

  if (override?.mode === "force_closed") {
    // Next opening: the scheduled window at the moment the pause ends.
    const after = scheduledWindow(until, openM, closeM, timeZone);
    return {
      ...base,
      isOpen: false,
      reason: "force_closed",
      opensAt: after.isOpen ? until : after.opensAt,
      closesAt: after.closesAt,
      nightKey: sched.nightKey,
      override,
    };
  }

  if (isAlwaysOpen()) {
    // Rolling close a day ahead: posts keep their own TTL; nothing is cut
    // at 6 AM. opensAt is only set inside the real window, so the "it's
    // open" alert still goes out at the scheduled time and not at noon.
    return {
      ...base,
      isOpen: true,
      reason: "always_open",
      opensAt: sched.isOpen ? sched.opensAt : null,
      closesAt: new Date(now.getTime() + ALWAYS_OPEN_HORIZON_MS),
      nightKey: sched.isOpen ? sched.nightKey : nightKeyFallback(now, timeZone),
      override,
    };
  }

  if (override?.mode === "force_open") {
    const closesAt = sched.isOpen && sched.closesAt > until ? sched.closesAt : until;
    return {
      ...base,
      isOpen: true,
      reason: "force_open",
      opensAt: sched.isOpen ? sched.opensAt : now,
      closesAt,
      nightKey: sched.isOpen ? sched.nightKey : nightKeyFallback(now, timeZone),
      override,
    };
  }

  return {
    ...base,
    isOpen: sched.isOpen,
    reason: sched.isOpen ? "scheduled" : "closed",
    opensAt: sched.opensAt,
    closesAt: sched.closesAt,
    nightKey: sched.nightKey,
    override: null,
  };
};

/**
 * When a post made at `now` comes down: closing time of its last night.
 * The night that's open now (or, during the day, the coming one) is the
 * first; the post stays up through `nights` of them. Always the schedule
 * (campus or block timing), never an override, so a post made in a
 * force-open afternoon still runs through the next real nights.
 */
export const postEndsAt = ({ config, hostel = null, now = new Date(), nights = NIGHT_POST_NIGHTS }) => {
  const cfg = resolveNightConfig(config);
  const timeZone = cfg.timezone || NIGHT_DEFAULTS.timezone;
  const { openM, closeM } = windowMinutes(cfg, hostel);
  const first = scheduledWindow(now, openM, closeM, timeZone);
  const p = zonedParts(first.closesAt, timeZone);
  return zonedToUtc(addDays([p.year, p.month, p.day], Math.max(1, nights) - 1), closeM, timeZone);
};

/** True from quiet_from until the window closes (no block alerts then). */
export const isQuietHours = ({ config, window, now = new Date() }) => {
  if (!window?.isOpen || !window.opensAt) return false;
  const cfg = resolveNightConfig(config);
  const quietM = parseHM(cfg.quiet_from);
  if (quietM === null) return false;
  const p = zonedParts(window.opensAt, cfg.timezone);
  let quietAt = zonedToUtc([p.year, p.month, p.day], quietM, cfg.timezone);
  if (quietAt <= window.opensAt) quietAt = zonedToUtc(addDays([p.year, p.month, p.day], 1), quietM, cfg.timezone);
  return now >= quietAt && (!window.closesAt || quietAt < window.closesAt);
};

/** Window length in minutes for validation (handles crossing midnight). */
export const windowLengthMinutes = (opensAt, closesAt) => {
  const o = parseHM(opensAt);
  const c = parseHM(closesAt);
  if (o === null || c === null) return null;
  return c > o ? c - o : 24 * 60 - o + c;
};

// ─── Blocks ────────────────────────────────────────────────────────────────

/** Who may live in a block of this type. */
export const hostelAllowsGender = (type, gender) => {
  if (!gender) return false;
  if (type === "ladies") return gender === "female";
  if (type === "mens") return gender === "male" || gender === "other";
  return true; // mixed
};

/** Posts from blocks that share a zone go to one feed. */
export const feedKeyFor = (hostel) =>
  hostel?.zone ? `${hostel.campus_id}:zone:${String(hostel.zone).toLowerCase()}` : `${hostel.campus_id}:${hostel._id}`;

export const nightRoom = (feedKey) => `night:${feedKey}`;

export const blockLabel = (hostel) => hostel?.short_name || hostel?.name || hostel?.code || "your block";

// ─── Post text ─────────────────────────────────────────────────────────────

const LEET = { 4: "a", 3: "e", 0: "o", 1: "i", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };

const foldText = (text) =>
  String(text || "")
    .toLowerCase()
    .split("")
    .map((ch) => LEET[ch] || ch)
    .join("")
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1"); // "beeeer" → "beer"

/** Words of the text, with runs of single letters joined ("v a p e" → "vape"). */
const wordsOf = (text) => {
  const raw = foldText(text).split(/\s+/).filter(Boolean);
  const words = [];
  let run = "";
  for (const w of raw) {
    if (w.length === 1) {
      run += w;
      continue;
    }
    if (run.length > 1) words.push(run);
    else if (run) words.push(run);
    run = "";
    words.push(w);
  }
  if (run) words.push(run);
  return words;
};

const containsPhrase = (words, phrase) => {
  const parts = foldText(phrase).split(/\s+/).filter(Boolean);
  if (!parts.length) return false;
  if (parts.length === 1) return words.includes(parts[0]);
  for (let i = 0; i + parts.length <= words.length; i++) {
    if (parts.every((p, j) => words[i + j] === p)) return true;
  }
  return false;
};

/**
 * Banned-item check for a night post.
 * @returns {{ blocked: boolean, medicine: boolean, term: string|null }}
 */
export const screenNightText = (text, extraTerms = []) => {
  const words = wordsOf(text);
  if (!words.length) return { blocked: false, medicine: false, term: null };
  for (const term of NIGHT_MEDICINE_TERMS) {
    if (containsPhrase(words, term)) return { blocked: true, medicine: true, term };
  }
  for (const term of [...NIGHT_BLOCKLIST, ...extraTerms]) {
    if (term && containsPhrase(words, term)) return { blocked: true, medicine: false, term };
  }
  return { blocked: false, medicine: false, term: null };
};

// "room 512", "rm no. 412", "room #B-204", and block-room codes like "E-512" / "e512".
const ROOM_RX = /\b(?:room|rm)\s*(?:no\.?|number|num|#)?\s*[:#-]?\s*[a-z]?\s*-?\s*\d{2,4}\b/gi;
const BLOCK_ROOM_RX = /\b[a-t]-?\d{3,4}\b/gi;

/** Hides contact details and room numbers in post text. */
export const maskNightText = (text) =>
  maskPersonalInfo(String(text || ""))
    .replace(ROOM_RX, "[room hidden]")
    .replace(BLOCK_ROOM_RX, "[room hidden]");

/** Normalised title for the duplicate check (no leetspeak folding: "!" is not "i" here). */
export const dupKey = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9ऀ-ॿ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** First name only, for public post cards. */
export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "Someone";
