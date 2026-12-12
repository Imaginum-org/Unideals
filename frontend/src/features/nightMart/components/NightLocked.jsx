import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, BellRing, Building2, ClipboardList, Clock3, Lock, MoonStar } from "lucide-react";
import Seo from "../../../components/Seo.jsx";
import { cn } from "../../../utils/cn.js";
import { useServerNow } from "../hooks/useNightMart.js";
import { useNight } from "../context/NightContext.js";
import { NIGHT_NAME, POST_NIGHTS, formatTime, formatWhen } from "../copy/nightMart.copy.js";
import { BTN_PRIMARY, BTN_SECONDARY } from "../ui/nightUi.js";
import NightSky from "./NightSky.jsx";
import NightMartIcon from "./NightMartIcon.jsx";
import NightThemeSwitch from "./NightThemeSwitch.jsx";

const EASE = [0.22, 1, 0.36, 1];

/** One box of the countdown; the digits roll when they change. */
function Unit({ value, label }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="relative grid h-[68px] w-[60px] place-items-center overflow-hidden rounded-2xl border border-nd-line bg-nd-surface/90 shadow-[0_18px_40px_-24px_rgba(56,56,236,0.65)] backdrop-blur sm:h-[92px] sm:w-[84px]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={reduce ? { opacity: 0 } : { y: "-60%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: "60%", opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="font-figtree text-[32px] font-bold tabular-nums tracking-tight text-nd-ink sm:text-[44px]"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-nd-faint">{label}</span>
    </div>
  );
}

const pad = (n) => String(n).padStart(2, "0");

/**
 * What students get outside the night window: Night Deals stays locked
 * with a live countdown to opening (server time), then opens by itself.
 * Admins never see this (they can open Night Deals any time).
 */
export default function NightLocked() {
  const { status, skew, refresh, blockName, leaveToDay } = useNight();
  const reduce = useReducedMotion();
  const now = useServerNow(skew, 1000);
  const opensAt = status?.opensAt ? new Date(status.opensAt).getTime() : null;
  const left = opensAt ? opensAt - now : null;
  const paused = status?.reason === "force_closed" || status?.reason === "block_paused";

  // Time's up: ask the server (it decides, and it may still be paused).
  const asked = useRef(null);
  useEffect(() => {
    if (left !== null && left <= 0 && asked.current !== opensAt) {
      asked.current = opensAt;
      refresh();
    }
  }, [left, opensAt, refresh]);

  const secs = Math.max(0, Math.floor((left || 0) / 1000));
  const days = Math.floor(secs / 86400);
  const units = [
    ...(days ? [{ label: days === 1 ? "day" : "days", value: String(days) }] : []),
    { label: "hours", value: pad(Math.floor((secs % 86400) / 3600)) },
    { label: "mins", value: pad(Math.floor((secs % 3600) / 60)) },
    ...(days ? [] : [{ label: "secs", value: pad(secs % 60) }]),
  ];
  const opensToday = opensAt && new Date(opensAt).toDateString() === new Date(now).toDateString();
  const opensText = opensAt ? `${opensToday ? "tonight" : formatWhen(opensAt).split(",")[0]} at ${formatTime(opensAt)}` : "";
  const hours = status?.opensAt && status?.closesAt ? `${formatTime(status.opensAt)} – ${formatTime(status.closesAt)}` : "Every night";

  const rise = (delay = 0) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-nd-page font-figtree text-nd-ink2">
      <Seo title={`${NIGHT_NAME} is locked | Unideals`} robots="noindex,nofollow" />
      <NightSky />

      <header className="relative z-[1] flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-[4.5vw] sm:pt-6">
        <button
          type="button"
          onClick={leaveToDay}
          className="-ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] font-semibold text-nd-muted transition-colors hover:bg-nd-raised hover:text-nd-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Unideals
        </button>
        <NightThemeSwitch className="h-10 w-10 rounded-full text-[#111111] transition-colors duration-200 hover:bg-[#F3F4F6] dark:text-nd-ink2 dark:hover:bg-nd-raised" />
      </header>

      <main className="relative z-[1] mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-16 pt-6 text-center">
        <motion.div {...rise(0)} className="relative">
          <span aria-hidden="true" className="nm-glow absolute inset-0 -m-8 rounded-full bg-[radial-gradient(circle,rgba(255,214,107,0.35)_0%,transparent_65%)]" />
          <NightMartIcon color className="relative h-20 w-20 sm:h-24 sm:w-24" />
          <span className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full bg-[#3838EC] text-white shadow-[0_8px_20px_-8px_rgba(56,56,236,0.9)] ring-4 ring-nd-page">
            <Lock className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          </span>
        </motion.div>

        <motion.p {...rise(0.05)} className="mt-7 text-[12px] font-bold uppercase tracking-[0.18em] text-nd-accent">
          {paused ? "Paused" : "Locked till night"}
        </motion.p>
        <motion.h1 {...rise(0.08)} className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.02em] text-nd-ink sm:text-[40px]">
          {paused ? `${NIGHT_NAME} is paused` : `${NIGHT_NAME} opens in`}
        </motion.h1>

        {left !== null && left > 0 ? (
          <motion.div {...rise(0.12)} role="timer" aria-live="off" aria-label={`Opens ${opensText}`} className="mt-7 flex items-start gap-2 sm:gap-3">
            {units.map((u, i) => (
              <div key={u.label} className="flex items-start gap-2 sm:gap-3">
                {i > 0 && <span className="pt-4 text-[26px] font-bold text-nd-faint sm:pt-6 sm:text-[34px]">:</span>}
                <Unit value={u.value} label={u.label} />
              </div>
            ))}
          </motion.div>
        ) : null}

        <motion.p {...rise(0.16)} className="mt-7 max-w-md text-[15px] leading-relaxed text-nd-muted">
          {paused
            ? `${status?.override?.reason || "The campus team paused it for now."}${opensText ? ` Back ${opensText}.` : ""}`
            : `Opens ${opensText || "tonight"}${blockName ? ` for ${blockName}` : ""}. Snacks, chargers and cash swaps from your own block, all night.`}
        </motion.p>

        <motion.ul {...rise(0.2)} className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[12.5px] font-semibold">
          {[
            { k: "hours", icon: Clock3, text: hours },
            { k: "nights", icon: MoonStar, text: `Posts stay up ${POST_NIGHTS} nights` },
            ...(blockName ? [{ k: "block", icon: Building2, text: `Only ${blockName}` }] : []),
          ].map(({ k, icon: Icon, text }) => (
            <li key={k} className="inline-flex items-center gap-1.5 rounded-lg border border-nd-line bg-nd-surface/80 px-3 py-1.5 text-nd-ink3 backdrop-blur">
              <Icon className="h-3.5 w-3.5 text-nd-accent" aria-hidden="true" />
              {text}
            </li>
          ))}
        </motion.ul>

        <motion.div {...rise(0.24)} className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <button type="button" onClick={leaveToDay} className={cn(BTN_PRIMARY, "w-full sm:w-auto")}>
            Back to Unideals
          </button>
          <Link to="/productlisted?section=night" className={cn(BTN_SECONDARY, "w-full sm:w-auto")}>
            <ClipboardList className="h-4 w-4" aria-hidden="true" /> Your night posts
          </Link>
        </motion.div>

        <motion.div {...rise(0.28)} className="mt-5 text-[13px] text-nd-muted">
          {status?.alerts ? (
            <span className="inline-flex items-center gap-1.5">
              <BellRing className="h-3.5 w-3.5 text-nd-accent" aria-hidden="true" /> We&apos;ll ping you when it opens.
            </span>
          ) : (
            <Link to="/settings?tab=night-mart" className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-text)] hover:underline">
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" /> Get a ping when it opens
            </Link>
          )}
        </motion.div>
      </main>
    </div>
  );
}
