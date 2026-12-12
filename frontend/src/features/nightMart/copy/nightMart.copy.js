// Night Mart 🌙 words in one place (labels mirror backend/src/config/nightMart.js).
// Students see the feature as "Night Deals"; the code keeps the Night Mart name.
export const NIGHT_NAME = "Night Deals";

export const NIGHT_TYPES = [
  { key: "offer", label: "I have", hint: "Selling, lending or giving away" },
  { key: "request", label: "I need", hint: "Ask your block" },
  { key: "cash_swap", label: "Cash ⇄ UPI", hint: "Swap notes for UPI" },
];

export const NIGHT_MODES = {
  offer: [
    { key: "sell", label: "Sell" },
    { key: "lend", label: "Lend" },
    { key: "free", label: "Free" },
  ],
  request: [
    { key: "buy", label: "Buy" },
    { key: "borrow", label: "Borrow" },
  ],
};

export const NIGHT_CATEGORIES = [
  { key: "instant_food", label: "Maggi & instant food", short: "Maggi & noodles", emoji: "🍜" },
  { key: "snacks", label: "Snacks", emoji: "🍪" },
  { key: "drinks", label: "Drinks", emoji: "🥤" },
  { key: "groceries", label: "Groceries", emoji: "🥚" },
  { key: "appliance", label: "Kettle, iron...", short: "Kettle & iron", emoji: "🔌" },
  { key: "stationery", label: "Stationery", emoji: "✏️" },
  { key: "electronics_accessory", label: "Chargers & cables", short: "Chargers", emoji: "🔋" },
  { key: "other", label: "Other", emoji: "📦" },
];
export const categoryOf = (key) => NIGHT_CATEGORIES.find((c) => c.key === key) || NIGHT_CATEGORIES[NIGHT_CATEGORIES.length - 1];

export const MEET_POINTS = [
  { key: "block_lobby", label: "Block lobby" },
  { key: "my_floor", label: "My floor" },
  { key: "your_floor", label: "Your floor" },
  { key: "night_canteen", label: "Night canteen" },
];
export const meetLabel = (key) => MEET_POINTS.find((m) => m.key === key)?.label || "Block lobby";
/** Where to meet for a post: a block preset, or the author's own pickup spot. */
export const meetText = (post) => (post?.meet_point === "spot" && post?.meet_spot?.name ? post.meet_spot.name : meetLabel(post?.meet_point));

export const CASH_DIRECTIONS = [
  { key: "need_cash", label: "I need cash", hint: "You pay them by UPI, they hand you notes" },
  { key: "need_upi", label: "I have cash", hint: "You hand over notes, they pay you by UPI" },
];

export const REPORT_REASONS = [
  { key: "not_in_block", label: "Not actually in this block" },
  { key: "night_scam", label: "Scam: didn't pay, didn't deliver or fake payment" },
  { key: "price_gouging", label: "Way overpriced" },
  { key: "prohibited_item", label: "Not allowed in hostels" },
  { key: "inappropriate_content", label: "Rude or inappropriate" },
  { key: "spam_or_advertisement", label: "Spam or advertising" },
  { key: "other", label: "Something else" },
];

export const NIGHT_RULES_TEXT = [
  { title: "Only your block", body: "You see and reply to posts from your own hostel block. Your block is locked once set, so pick the one you actually live in." },
  { title: "Meet in person, then pay", body: "Swap at the lobby or a floor. Never pay before you meet, and check UPI in your bank app. Screenshots can be faked." },
  { title: "Nothing against hostel rules", body: "No alcohol, cigarettes, vapes, drugs, medicines or exam papers. Posts with them are blocked, and repeat tries earn a strike." },
  { title: "No room numbers in posts", body: "Posts never show your room. Share it in the chat only if you want to." },
  { title: "Fair prices", body: "Night prices can be a little higher, but don't gouge. Your block can report overpriced posts." },
  { title: "Strikes", body: "No-shows, scams and banned items earn strikes. Three strikes in 30 days pauses Night Deals for you for 7 days." },
];

export const BLOCKER_COPY = {
  GENDER_REQUIRED: { title: "Set your gender first", body: "Blocks are men's or ladies' hostels, so we need your gender before you pick one.", action: { to: "/settings", label: "Open Settings" } },
  HOSTEL_REQUIRED: { title: "Pick your hostel block", body: "Night Deals only shows posts from your own block." },
  HOSTEL_INACTIVE: { title: "Pick your block again", body: "Your block was changed by the campus team. Pick the block you live in now." },
  HOSTEL_GENDER_MISMATCH: { title: "Pick your block again", body: "Your saved block doesn't match your account any more." },
  NIGHT_BANNED: { title: "You're paused from Night Deals", body: "You can use it again once the pause ends." },
  RULES_NOT_ACCEPTED: { title: "Quick rules first", body: "Read and accept the Night Deals rules to start." },
};

export const formatTime = (d) =>
  d ? new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }) : "";

export const formatDay = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

/** "Sun, 9:00 am" */
export const formatWhen = (d) =>
  d ? `${new Date(d).toLocaleDateString("en-IN", { weekday: "short" })}, ${formatTime(d)}` : "";

/** Countdown clock: "04:12:09", or "1d 02:12:09" past a day. */
export const formatCountdown = (ms) => {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const d = Math.floor(s / 86400);
  const hms = [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return d ? `${d}d ${hms}` : hms;
};

// Every post stays up for this many nights (backend NIGHT_POST_NIGHTS).
export const POST_NIGHTS = 2;

/**
 * How long a post has left, counted in nights: "2 nights" on the night
 * it's posted, "Last night" on the second, minutes in the final hour.
 * `title` is the exact end, for tooltips.
 */
export const postLife = (post, now = Date.now()) => {
  const end = post?.expires_at ? new Date(post.expires_at).getTime() : 0;
  const left = end - now;
  const title = end ? `Up till ${formatWhen(end)}` : "";
  if (!end || left <= 0) return { short: "Ended", long: "Ended", title, soon: true, live: false };
  if (left < 60 * 60 * 1000) return { short: formatLeft(left), long: `${formatLeft(left)} left`, title, soon: true, live: true };
  if (left > 14 * 60 * 60 * 1000) return { short: `${POST_NIGHTS} nights`, long: `Up for ${POST_NIGHTS} nights`, title, soon: false, live: true };
  return { short: "Last night", long: `Last night · ends ${formatTime(end)}`, title, soon: false, live: true };
};

/** "1h 20m", "12m", "45s" */
export const formatLeft = (ms) => {
  if (!Number.isFinite(ms) || ms <= 0) return "now";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${s}s`;
};

export const priceLine = (post) => {
  if (post.type === "cash_swap") return rupees(post.cash_swap?.amount);
  if (post.mode === "free") return "Free";
  if (post.mode === "lend" || post.mode === "borrow") return post.price ? `${rupees(post.price)} to borrow` : "Free to borrow";
  if (post.type === "request") return post.price ? `Up to ${rupees(post.price)}` : "Name your price";
  return rupees(post.price);
};

export const respondLabel = (post) => {
  if (post.type === "cash_swap") return "I'll swap";
  if (post.type === "request") return "I can help";
  if (post.mode === "lend") return "Borrow it";
  if (post.mode === "free") return "I'll take it";
  return "I want this";
};

/**
 * One line for the open/closed pill (header, hero, nav). "always_open" is
 * the NIGHT_MART_ALWAYS_OPEN switch: no countdown, it's simply open.
 */
export const nightStatusLabel = (status, now = Date.now()) => {
  if (!status) return { tone: "loading", short: "…", long: "" };
  if (!status.enabled) return { tone: "off", short: "Not on yet", long: "Not on for your campus yet" };
  // Admins can open it any time; say it's closed for students.
  if (status.adminAccess) {
    return {
      tone: "admin",
      short: "Admin",
      long: status.opensAt ? `Admin view · opens for students at ${formatTime(status.opensAt)}` : "Admin view · closed for students",
    };
  }
  if (status.isOpen) {
    if (status.reason === "always_open") return { tone: "open", short: "Open", long: "Open all day" };
    const left = status.closesAt ? new Date(status.closesAt).getTime() - now : null;
    return {
      tone: "open",
      short: "Open",
      long: status.closesAt ? `Open till ${formatTime(status.closesAt)}${left > 0 && left < 3600000 ? ` · ${formatLeft(left)} left` : ""}` : "Open now",
    };
  }
  if (status.reason === "force_closed" || status.reason === "block_paused") {
    return { tone: "paused", short: "Paused", long: status.override?.reason || "Paused by the campus team" };
  }
  const opens = status.opensAt ? new Date(status.opensAt) : null;
  const sameDay = opens && opens.toDateString() === new Date(now).toDateString();
  return {
    tone: "closed",
    short: "Closed",
    long: opens ? `Opens ${sameDay ? "" : `${formatDay(opens)} `}at ${formatTime(opens)}` : "Closed",
  };
};

/** Category → tile colours for cards without a photo. */
export const CATEGORY_TINT = {
  instant_food: "from-amber-400/25 to-orange-500/10",
  snacks: "from-yellow-300/20 to-amber-500/10",
  drinks: "from-sky-400/25 to-cyan-500/10",
  groceries: "from-emerald-400/20 to-lime-500/10",
  appliance: "from-violet-400/25 to-indigo-500/10",
  stationery: "from-rose-400/20 to-pink-500/10",
  electronics_accessory: "from-teal-400/20 to-sky-500/10",
  other: "from-slate-300/15 to-slate-500/10",
  cash_swap: "from-emerald-300/20 to-amber-300/10",
};

/** Kind badge on cards and the post page. */
export const NIGHT_BADGE = {
  offer: {
    label: "Has",
    cls: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-300/25",
    chip: "bg-zinc-900/85 text-emerald-300 ring-emerald-400/30",
    dot: "bg-emerald-400",
  },
  request: {
    label: "Needs",
    cls: "bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-300/25",
    chip: "bg-zinc-900/85 text-sky-300 ring-sky-400/30",
    dot: "bg-sky-400",
  },
  cash_swap: {
    label: "Cash ⇄ UPI",
    short: "Cash",
    cls: "bg-amber-500/10 text-amber-800 ring-amber-500/25 dark:bg-amber-300/15 dark:text-amber-100 dark:ring-amber-200/25",
    chip: "bg-zinc-900/85 text-amber-300 ring-amber-400/30",
    dot: "bg-amber-400",
  },
};
export const MODE_LABEL = { lend: "Lending", free: "Free", borrow: "Borrow" };
