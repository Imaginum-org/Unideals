/**
 * Night Mart 🌙: after-curfew market inside your own hostel block.
 * Spec: docs/features/night-mart.md
 *
 * Everything a campus can tune lives on Campus.night_mart (admin portal).
 * The values here are the defaults for those settings plus the fixed rules
 * that are the same everywhere.
 */

export const NIGHT_POST_TYPES = Object.freeze(["offer", "request", "cash_swap"]);

// Which modes each type allows.
export const NIGHT_MODES = Object.freeze({
  offer: ["sell", "lend", "free"],
  request: ["buy", "borrow"],
  cash_swap: [],
});

export const NIGHT_CATEGORIES = Object.freeze([
  "instant_food",
  "snacks",
  "drinks",
  "groceries",
  "appliance",
  "stationery",
  "electronics_accessory",
  "other",
]);

// "spot" = one of the student's own pickup spots (name + how to find you),
// picked like the Sell page's pickup spot.
export const NIGHT_MEET_POINTS = Object.freeze(["block_lobby", "my_floor", "your_floor", "night_canteen", "spot"]);

export const NIGHT_POST_STATUS = Object.freeze({
  OPEN: "open",
  DONE: "done",
  CLOSED: "closed",
  EXPIRED: "expired",
  HIDDEN: "hidden",
});

export const NIGHT_THREAD_STATUS = Object.freeze({
  OPEN: "open",
  DONE: "done",
  CANCELLED: "cancelled",
});

export const HOSTEL_TYPES = Object.freeze(["mens", "ladies", "mixed"]);

export const CASH_DIRECTIONS = Object.freeze(["need_cash", "need_upi"]);

// A post stays up for this many nights: the night it's posted on (or the
// next one, if posted during the day) and the night after, until closing
// time. There's no per-post timer to pick any more.
export const NIGHT_POST_NIGHTS = 2;

// Report reasons a night post can be reported for.
export const NIGHT_REPORT_REASONS = Object.freeze([
  "not_in_block",
  "night_scam",
  "price_gouging",
  "prohibited_item",
  "inappropriate_content",
  "spam_or_advertisement",
  "other",
]);

/** Campus.night_mart defaults (mirrored by the schema defaults). */
export const NIGHT_DEFAULTS = Object.freeze({
  enabled: false,
  timezone: "Asia/Kolkata",
  opens_at: "21:00",
  closes_at: "09:00",
  post_ttl_minutes: 120, // unused since posts last NIGHT_POST_NIGHTS nights (kept for old admin settings)
  chat_grace_hours: 12,
  quiet_from: "01:00",
  rules_version: "1",
  limits: Object.freeze({
    active_posts: 3,
    posts_per_night: 8,
    responses_per_night: 15,
    max_unit_price: 2000,
    max_markup_multiplier: null,
  }),
  cash_swap: Object.freeze({
    enabled: true,
    min_amount: 50,
    max_amount: 2000,
    max_per_night: 5000,
    fee_allowed: false,
    max_fee: 0,
    require_college_verified: true,
  }),
});

// Fixed rules (same on every campus).
export const NIGHT_RULES = Object.freeze({
  FREE_CORRECTION_MS: 24 * 60 * 60 * 1000, // one free block change within 24h of the first pick
  HOSTEL_CHANGE_COOLDOWN_MS: 30 * 24 * 60 * 60 * 1000, // one approved change per 30 days
  DUPLICATE_WINDOW_MS: 30 * 60 * 1000, // same title again within 30 min = duplicate
  AUTO_HIDE_REPORTS: 3, // pending reports that hide a night post
  NO_SHOW_MIN_AGE_MS: 15 * 60 * 1000, // a no-show can be reported 15 min after the chat opened
  NO_SHOW_MIN_DEALS: 3, // reporter needs this many completed night deals for an automatic strike
  STRIKE_WINDOW_MS: 30 * 24 * 60 * 60 * 1000,
  STRIKES_TO_BAN: 3,
  BAN_MS: 7 * 24 * 60 * 60 * 1000,
  PROHIBITED_HITS_FOR_STRIKE: 3, // banned-item attempts in one night that count as a strike
  ALERTS_PER_NIGHT: 6, // block alerts per user per night
  DIGEST_MINUTES: 15,
  ANNOUNCE_WITHIN_MS: 15 * 60 * 1000, // "Night Mart is open" only right after opening
  MAX_QUANTITY: 20,
  MAX_MRP: 100000,
  TITLE_MAX: 80,
  NOTE_MAX: 300,
  SPOT_NAME_MAX: 80, // same limits as a pickup spot
  SPOT_DETAIL_MAX: 180,
  POST_PURGE_MS: 30 * 24 * 60 * 60 * 1000, // posts kept 30 days for report evidence
  REPORTS_PER_HOUR: 10,
});

/**
 * Words that can't appear in a night post. Matched as whole words after
 * lower-casing and folding leetspeak, and also against spaced-out letters
 * ("v a p e", "b.e.e.r"), so "drum" never matches "rum".
 */
export const NIGHT_BLOCKLIST = Object.freeze([
  // alcohol
  "alcohol", "beer", "beers", "vodka", "whisky", "whiskey", "rum", "gin", "wine", "tequila",
  "daaru", "daru", "sharab", "liquor", "booze", "breezer", "brandy",
  // smoking and tobacco
  "cigarette", "cigarettes", "cig", "cigs", "ciggy", "ciggies", "smoke", "smokes", "bidi", "beedi",
  "vape", "vapes", "vaping", "juul", "hookah", "tobacco", "gutka", "gutkha", "khaini", "zarda",
  // drugs
  "weed", "ganja", "charas", "bhang", "hashish", "lsd", "mdma", "cocaine",
  // academic dishonesty
  "answer key", "answerkey", "question paper", "leaked paper", "exam paper",
]);

// Medicines get a kinder message pointing to the warden / health centre.
export const NIGHT_MEDICINE_TERMS = Object.freeze([
  "medicine", "medicines", "meds", "pill", "pills", "painkiller", "painkillers", "antibiotic", "antibiotics",
  "paracetamol", "dolo", "crocin", "calpol", "combiflam", "ibuprofen", "cetirizine", "azithromycin",
  "digene", "sinarest", "cough syrup", "sleeping pill", "sleeping pills",
]);

export const NIGHT_LABELS = Object.freeze({
  type: { offer: "I have", request: "I need", cash_swap: "Cash ⇄ UPI" },
  meet_point: {
    block_lobby: "Block lobby",
    my_floor: "My floor",
    your_floor: "Your floor",
    night_canteen: "Night canteen",
    spot: "A spot",
  },
  cash_direction: { need_cash: "Needs cash, will pay by UPI", need_upi: "Has cash, wants UPI" },
});
