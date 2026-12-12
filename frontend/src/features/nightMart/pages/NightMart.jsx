import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { FaPlus } from "react-icons/fa6";
import { ArrowRight, Building2, Clock, Hand, MoonStar, Plus, RefreshCw, SearchX, ShieldCheck, Wallet, X } from "lucide-react";
import Seo from "../../../components/Seo.jsx";
import { cn } from "../../../utils/cn.js";
import { NIGHT_CATEGORIES, POST_NIGHTS, nightStatusLabel } from "../copy/nightMart.copy.js";
import { useNightFeed } from "../hooks/useNightMart.js";
import { useNightActions } from "../hooks/useNightActions.js";
import { useNight } from "../context/NightContext.js";
import NightGridCard from "../components/NightGridCard.jsx";
import NightHeroArt from "../components/NightHeroArt.jsx";
import NightMartIcon from "../components/NightMartIcon.jsx";
import NightCategoryIcon from "../components/NightCategoryIcon.jsx";
import NightSetupCard from "../components/NightSetupCard.jsx";
import {
  BTN_ON_BRAND,
  BTN_ON_BRAND_GLASS,
  BTN_PRIMARY,
  BTN_SECONDARY,
  GUTTER,
  H2,
  H2_SUB,
  NIGHT_PANEL,
  PAGE,
  chipCls,
} from "../ui/nightUi.js";

const TYPES = [
  { key: "all", label: "All" },
  { key: "offer", label: "Has" },
  { key: "request", label: "Needs" },
  { key: "cash_swap", label: "Cash ⇄ UPI" },
];
const TYPE_KEYS = TYPES.map((t) => t.key);
const CATEGORY_KEYS = NIGHT_CATEGORIES.map((c) => c.key);

const EASE = [0.22, 1, 0.36, 1];
const rise = (reduce, delay = 0) => ({
  initial: reduce ? { opacity: 0 } : { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: EASE, delay },
});

const HOW = [
  { icon: Plus, title: "Post or browse", body: `Got extra Maggi? Need a kettle? Post it (it stays up for ${POST_NIGHTS} nights), or see what your block has.` },
  { icon: Hand, title: "Reply and chat", body: "Tap a post to open a private chat. Agree where to meet in the block." },
  { icon: ShieldCheck, title: "Meet, swap, tap Done", body: "Pay when you meet, then both tap Done. That builds your night reputation." },
];

function HowItWorks() {
  return (
    <section className={cn(NIGHT_PANEL, "p-5 sm:p-6")}>
      <h2 className="font-figtree text-base font-semibold text-nd-ink md:text-lg">How it works</h2>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {HOW.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-figtree text-[14px] font-semibold text-nd-ink">{title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-nd-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The home hero's layout and type (HomeHero.jsx) at night: same banner
 * shape, curved light shapes and rings, headline with the hand-drawn
 * underline, Sell-style buttons and the trust row; the animated moon scene
 * replaces the campus art.
 */
function NightHero() {
  const reduceMotion = useReducedMotion();
  const { status, now, blockName, canPost, openComposer } = useNight();
  const label = nightStatusLabel(status, now);
  const cash = status?.cashSwap?.enabled;

  return (
    <section
      aria-labelledby="night-hero-title"
      className="relative mx-auto mb-3 mt-3 w-full overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#171A5C_0%,#22239A_52%,#3030C8_100%)] text-white ring-1 ring-inset ring-white/10 sm:mt-4"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.08)_0%,rgba(255,255,255,0)_40%,rgba(255,255,255,0.04)_100%)]" />
        <div className="absolute -right-[12%] -top-[55%] h-[150%] w-[62%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,255,255,0.12),rgba(255,255,255,0.04)_70%,rgba(255,255,255,0))] ring-1 ring-inset ring-white/10" />
        <div className="absolute -bottom-[70%] -right-[18%] h-[120%] w-[78%] rounded-[50%] bg-white/[0.05]" />
        <svg className="absolute -bottom-40 -left-40 h-[420px] w-[420px] opacity-[0.1]" viewBox="0 0 420 420">
          {[80, 130, 180, 205].map((r) => (
            <circle key={r} cx="210" cy="210" r={r} fill="none" stroke="#fff" strokeWidth="1" />
          ))}
        </svg>
        {/* a few stars in the banner sky */}
        {[
          ["8%", "18%"], ["30%", "10%"], ["46%", "28%"], ["18%", "78%"], ["52%", "84%"], ["40%", "60%"],
        ].map(([l, t], i) => (
          <span key={i} className="night-twinkle absolute h-1 w-1 rounded-full bg-white" style={{ left: l, top: t, animationDelay: `${i * 0.7}s` }} />
        ))}
      </div>

      {/* Phones: the moon mark, glowing, top-right */}
      <div aria-hidden="true" className="pointer-events-none absolute right-4 top-4 lg:hidden">
        <span className="nm-glow absolute inset-0 -m-4 rounded-full bg-[radial-gradient(circle,rgba(255,226,140,0.45)_0%,transparent_65%)]" />
        <NightMartIcon color className="relative h-14 w-14 sm:h-16 sm:w-16" />
      </div>

      <div className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-8 px-5 py-8 sm:px-10 sm:py-10 lg:min-h-[380px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:px-14 lg:py-8">
        <div className="max-w-xl">
          <motion.h1
            id="night-hero-title"
            {...rise(reduceMotion, 0.05)}
            className="pr-16 font-figtree text-[27px] font-bold leading-[1.08] tracking-[-0.03em] min-[360px]:text-[30px] sm:text-[38px] lg:pr-0 lg:text-[44px]"
          >
            Gates shut?{" "}
            <span className="relative inline-block min-[360px]:whitespace-nowrap">
              <span className="text-white/75">Your block&apos;s open.</span>
              <svg aria-hidden="true" viewBox="0 0 220 12" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full overflow-visible">
                <motion.path
                  d="M2 9 C 60 2, 150 2, 218 8"
                  fill="none"
                  stroke="#FFD66B"
                  strokeOpacity="0.7"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ pathLength: { duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.55 }, opacity: { duration: 0.15, delay: 0.55 } }}
                />
              </svg>
            </span>
          </motion.h1>

          <motion.p {...rise(reduceMotion, 0.1)} className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80 sm:text-[16px]">
            Maggi, kettles, chargers and cash ⇄ UPI from people in {status?.hostel?.name || "your own block"}. No delivery needed, just meet in the lobby.
          </motion.p>

          {canPost && (
            <motion.div {...rise(reduceMotion, 0.2)} className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={(e) => openComposer("offer", e)} className={BTN_ON_BRAND}>
                <span>Post to your block</span>
                <FaPlus className="size-3" aria-hidden="true" />
              </button>
              <button type="button" onClick={(e) => openComposer("request", e)} className={BTN_ON_BRAND_GLASS}>
                <span>I need something</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
              {cash && (
                <button type="button" onClick={(e) => openComposer("cash_swap", e)} className={BTN_ON_BRAND_GLASS}>
                  <Wallet className="size-4" aria-hidden="true" />
                  <span>Cash ⇄ UPI</span>
                </button>
              )}
            </motion.div>
          )}

          <motion.ul {...rise(reduceMotion, 0.3)} className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-white/80">
            {[
              { k: "when", icon: Clock, text: label.long || label.short },
              { k: "who", icon: Building2, text: blockName ? `Only ${blockName}` : "Only your block" },
              { k: "life", icon: MoonStar, text: `Posts stay up ${POST_NIGHTS} nights` },
              { k: "pay", icon: ShieldCheck, text: "Pay when you meet" },
            ].map(({ k, icon: Icon, text }) => (
              <li key={k} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Icon className="h-4 w-4 text-white" aria-hidden="true" />
                {text}
              </li>
            ))}
          </motion.ul>
        </div>

        <NightHeroArt />
      </div>
    </section>
  );
}


/** Same box as the marketplace's Category tile (Category.jsx), but a filter. */
function CategoryTile({ value, label, active, onClick }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      // The home page's category tile (Category.jsx): white, #E1E5EA border,
      // a shadow on hover and no border colour change. The picked tile just
      // gets a plain blue border.
      className={cn(
        "group flex aspect-[9/8] w-24 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border bg-white py-2.5 font-figtree transition-all duration-300 ease-out hover:shadow-lg active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3838EC] focus-visible:ring-offset-2 focus-visible:ring-offset-nd-page dark:bg-nd-surface dark:hover:bg-nd-surface2 md:w-28 md:gap-3 lg:w-32 xl:w-32",
        active ? "border-[#3838EC]" : "border-[#E1E5EA] dark:border-nd-line",
      )}
    >
      <NightCategoryIcon value={value} className="h-10 w-10 transition-transform duration-300 group-hover:scale-110 lg:h-12 lg:w-12" />
      <span className="line-clamp-2 px-1 text-center text-xs font-semibold text-[#4A5565] dark:text-nd-ink sm:text-sm md:text-base xl:text-sm">{label}</span>
    </button>
  );
}

function CategorySection({ value, onChange }) {
  return (
    <section aria-labelledby="night-cats" className="flex w-full flex-col gap-2 lg:gap-4">
      <div>
        <h2 id="night-cats" className={H2}>
          Shop by Category
        </h2>
        <p className={H2_SUB}>
          <span className="sm:hidden">Snacks, chargers, kettles &amp; more</span>
          <span className="hidden sm:inline">Snacks, chargers, kettles and late-night saves, all from your block.</span>
        </p>
      </div>
      <div role="tablist" aria-label="Categories" className="no-scrollbar flex snap-x gap-2 overflow-x-auto overscroll-x-contain scroll-smooth px-0.5 py-2 md:gap-3 lg:gap-4">
        <div className="flex-shrink-0 snap-start">
          <CategoryTile value="all" label="All" active={!value} onClick={() => onChange("")} />
        </div>
        {NIGHT_CATEGORIES.map((c) => (
          <div key={c.key} className="flex-shrink-0 snap-start">
            <CategoryTile value={c.key} label={c.short || c.label} active={value === c.key} onClick={() => onChange(value === c.key ? "" : c.key)} />
          </div>
        ))}
      </div>
    </section>
  );
}

function GridSkeleton({ count = 10 }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="rounded-2xl border border-nd-line bg-nd-surface p-2">
          <div className="browse-shimmer aspect-[6/5] rounded-xl bg-nd-raised" />
          <div className="mt-3 h-3 w-1/3 rounded bg-nd-raised" />
          <div className="mt-2 h-4 w-3/4 rounded bg-nd-raised" />
          <div className="mt-2 h-5 w-1/2 rounded bg-nd-raised" />
          <div className="mt-4 h-6 rounded border-t border-nd-line" />
        </li>
      ))}
    </ul>
  );
}

function Browse() {
  const { meId, now, status, openComposer } = useNight();
  const [params, setParams] = useSearchParams();
  const type = TYPE_KEYS.includes(params.get("type")) ? params.get("type") : "all";
  const cat = CATEGORY_KEYS.includes(params.get("cat")) ? params.get("cat") : "";
  const q = (params.get("q") || "").slice(0, 60);
  const filtered = type !== "all" || Boolean(cat) || Boolean(q.trim());

  const { posts, setPosts, loading, error, reload, loadMore, nextCursor, loadingMore } = useNightFeed({ enabled: true, type, category: cat, q, meId });
  const onGone = useCallback((post) => setPosts((prev) => prev.filter((p) => p._id !== post._id)), [setPosts]);
  const { respond, respondingId } = useNightActions({ onGone });

  const setFilter = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  return (
    <>
      <CategorySection value={cat} onChange={(c) => setFilter({ cat: c, type: c && type === "cash_swap" ? "" : type === "all" ? "" : type })} />

      <section aria-labelledby="night-live" className="flex flex-col gap-3 lg:gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 id="night-live" className={H2}>
              {cat ? NIGHT_CATEGORIES.find((c) => c.key === cat)?.label : "Live in your block"}
            </h2>
            <p className={H2_SUB}>Every post stays up for {POST_NIGHTS} nights, then ends on its own.</p>
          </div>
          <div className="flex min-w-0 max-w-full items-center gap-2">
            <div role="tablist" aria-label="Kind of post" className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto">
              {TYPES.filter((t) => t.key !== "cash_swap" || status?.cashSwap?.enabled).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={type === t.key}
                  onClick={() => setFilter({ type: t.key === "all" ? "" : t.key, cat: t.key === "cash_swap" ? "" : cat })}
                  className={chipCls(type === t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={reload} aria-label="Refresh" title="Refresh" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-nd-line2 bg-nd-field text-nd-muted transition-colors hover:border-[var(--accent-ring)] hover:text-nd-ink">
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
            </button>
          </div>
        </div>

        {q.trim() && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-nd-muted">
            Results for
            <button type="button" onClick={() => setFilter({ q: "" })} className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 font-semibold text-[var(--accent-text)]">
              &ldquo;{q}&rdquo; <X className="h-3.5 w-3.5" aria-label="Clear search" />
            </button>
          </div>
        )}

        {error ? (
          <p className="rounded-2xl bg-red-500/10 p-4 text-[13px] text-red-700 ring-1 ring-inset ring-red-500/20 dark:text-red-200">{error.message}</p>
        ) : loading && posts.length === 0 ? (
          <GridSkeleton />
        ) : posts.length === 0 ? (
          <div className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-12 text-center")}>
            {filtered ? <SearchX className="h-8 w-8 text-[var(--accent-text)]" aria-hidden="true" /> : <NightMartIcon color className="h-12 w-12" />}
            <p className="mt-1 font-figtree text-[16px] font-semibold text-nd-ink">{filtered ? "Nothing like that in your block right now" : "Quiet in your block right now"}</p>
            <p className="max-w-sm text-[13.5px] text-nd-muted">
              {filtered ? "Ask for it: everyone in your block sees it straight away." : "Be the first: post what you need or what you can spare tonight."}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={(e) => openComposer(filtered ? "request" : "offer", e)} className={BTN_PRIMARY}>
                <span>{filtered ? "Ask your block" : "Post to your block"}</span>
                <FaPlus className="size-3" aria-hidden="true" />
              </button>
              {filtered && (
                <button type="button" onClick={() => setParams({}, { replace: true })} className={BTN_SECONDARY}>
                  Clear filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {posts.map((p) => (
              <li key={p._id}>
                <NightGridCard post={p} now={now} onRespond={respond} responding={respondingId === p._id} />
              </li>
            ))}
          </ul>
        )}

        {nextCursor && (
          <button type="button" onClick={loadMore} disabled={loadingMore} className={cn(BTN_SECONDARY, "mx-auto")}>
            {loadingMore ? "Loading…" : "Show more"}
          </button>
        )}
      </section>
    </>
  );
}

/** Night Mart home: my block's live posts, laid out like the Unideals home. */
export default function NightMart() {
  const { status, loading, error, refresh, ready, blocker, feedVersion, openRules } = useNight();

  return (
    <div className={GUTTER}>
      <div className={cn(PAGE, "flex flex-col gap-5 sm:gap-6 lg:gap-8")}>
        <Seo title="Night Deals | Unideals" robots="noindex,nofollow" />
        {loading && !status ? (
          <>
            <div className="browse-shimmer mt-3 h-[300px] rounded-2xl bg-nd-surface sm:mt-4 lg:h-[380px]" />
            <GridSkeleton count={5} />
          </>
        ) : error && !status ? (
          <div className={cn(NIGHT_PANEL, "mt-4 p-6 text-center text-[14px] text-nd-ink3")}>
            {error}{" "}
            <button type="button" onClick={refresh} className="font-semibold text-[var(--accent-text)]">
              Try again
            </button>
          </div>
        ) : !status?.enabled ? (
          <>
            <section className={cn(NIGHT_PANEL, "mt-4 flex flex-col items-center gap-3 px-6 py-12 text-center")}>
              <NightMartIcon color className="h-16 w-16" />
              <h1 className="font-figtree text-[22px] font-bold text-nd-ink">Night Deals isn&apos;t on for your campus yet</h1>
              <p className="max-w-md text-[14px] text-nd-muted">
                It&apos;s a late-night market inside your hostel block for Maggi, kettles and cash swaps. We&apos;ll let you know when it opens on your campus.
              </p>
              <Link to="/" className={cn(BTN_SECONDARY, "mt-2")}>
                Back to Unideals
              </Link>
            </section>
            <HowItWorks />
          </>
        ) : (
          <>
            <NightHero />
            {blocker && <NightSetupCard />}

            {ready && status.isOpen && <Browse key={feedVersion} />}

            {ready && !status.isOpen && (
              <section className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-10 text-center")}>
                <NightMartIcon color className="h-12 w-12" />
                <p className="mt-1 font-figtree text-[16px] font-semibold text-nd-ink">See you tonight</p>
                <p className="max-w-sm text-[13.5px] text-nd-muted">
                  {status.alerts ? "You'll get a notification when Night Deals opens in your block." : "Turn on block alerts in Settings to get a ping when Night Deals opens."}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-3">
                  <Link to="/night/mine" className={BTN_SECONDARY}>
                    Your posts
                  </Link>
                  {!status.alerts && (
                    <Link to="/settings?tab=night-mart" className={BTN_PRIMARY}>
                      Turn on alerts
                    </Link>
                  )}
                </div>
              </section>
            )}

            {!ready && <HowItWorks />}

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 pb-2 text-[12.5px] text-nd-muted">
              {status.hostel && (
                <Link to="/settings?tab=night-mart" className="inline-flex items-center gap-1 hover:text-nd-ink">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> {status.hostel.name || status.hostel.code}
                </Link>
              )}
              <button type="button" onClick={openRules} className="inline-flex items-center gap-1 hover:text-nd-ink">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Rules
              </button>
              {status.cashSwap?.enabled && (
                <span className="inline-flex items-center gap-1">
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" /> Cash swaps up to ₹{status.cashSwap.max_amount}
                </span>
              )}
              {status.myCounts && ready && (
                <span>
                  Today: {status.myCounts.postsTonight}/{status.limits?.posts_per_night} posts · {status.myCounts.responsesTonight}/{status.limits?.responses_per_night} chats
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
