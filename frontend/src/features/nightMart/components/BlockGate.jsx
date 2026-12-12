import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Lock, Search } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { toast } from "../../../components/ui/toast.js";
import { cn } from "../../../utils/cn.js";
import { useUser } from "../../../context/useUserContext.jsx";
import { listNightHostels, nightErrorOf, setNightHostel, updateNightPreferences } from "../api/nightMartApi.js";
import { BLOCKER_COPY, NIGHT_NAME } from "../copy/nightMart.copy.js";
import NightMartIcon from "./NightMartIcon.jsx";

const TYPE_LABEL = { mens: "Men's hostels", ladies: "Ladies' hostels", mixed: "Hostels" };
const TYPE_ONE = { mens: "Men's hostel", ladies: "Ladies' hostel", mixed: "Hostel" };

// "MH-P" → "P", "LH-A" → "A": the letter students call the block by.
const blockLetter = (h) => String(h.code || h.short_name || h.name || "?").split(/[-\s]/).pop().slice(0, 2).toUpperCase();

/**
 * "Which block do you live in?", in the same full-screen format as
 * CampusGate and GenderGate (logo, welcome, selectable cards, one Continue).
 *
 * - At the start (MainLayout), right after campus and gender: can be skipped,
 *   or answered with "I don't live in a hostel".
 * - Inside Night Deals (`night`), when the block is missing or has to be picked
 *   again: no skip, just a way back to Unideals.
 */
export default function BlockGate({ night = false, blocker = "HOSTEL_REQUIRED", onDone, onSkip }) {
  const { userDetails } = useUser();
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setLoadError("");
    listNightHostels()
      .then((r) => setHostels(r?.hostels || []))
      .catch((err) => setLoadError(nightErrorOf(err, "Couldn't load the blocks.").message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? hostels.filter((h) => [h.code, h.name, h.short_name].some((v) => String(v || "").toLowerCase().includes(q))) : hostels;
    const out = new Map();
    for (const h of list) out.set(h.type || "mixed", [...(out.get(h.type || "mixed") || []), h]);
    return [...out.entries()];
  }, [hostels, query]);

  const chosen = hostels.find((h) => h._id === picked) || null;
  const again = blocker !== "HOSTEL_REQUIRED";
  const first = (userDetails?.name || "").trim().split(/\s+/)[0];

  const handleContinue = async () => {
    if (!chosen || saving) return;
    setError("");
    setSaving(true);
    try {
      const status = await setNightHostel({ hostel_id: chosen._id });
      toast.success(`You're in ${chosen.short_name || chosen.name}.`);
      onDone?.(status);
    } catch (err) {
      setError(nightErrorOf(err).message);
    } finally {
      setSaving(false);
    }
  };

  const noHostel = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await updateNightPreferences({ day_scholar: true });
      onSkip?.("day_scholar");
    } catch (err) {
      setError(nightErrorOf(err).message);
      setLeaving(false);
    }
  };

  // Night Deals uses its own palette; at the start it matches the other gates.
  const card = (active) =>
    night
      ? active
        ? "border-[#3838EC] bg-nd-selected shadow-[0_0_0_3px_rgba(56,56,236,0.25)]"
        : "border-nd-line bg-nd-surface hover:border-nd-line3"
      : active
        ? "border-[#4F46E5] bg-[#EEF0FF] shadow-[0_0_0_3px_rgba(79,70,229,0.15)] dark:bg-[#1A1D20]"
        : "border-[#E2E8F0] bg-[#F7F8FA] hover:border-[#C7D2FE] dark:border-0 dark:bg-[#1A1D20]";
  const muted = night ? "text-nd-muted" : "text-[#64748B] dark:text-slate-400";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={cn("relative z-[1] min-h-screen w-full font-figtree", !night && "bg-[#F7F9FD] dark:bg-[#131313]")}
    >
      <div className="mx-auto flex min-h-screen w-full max-w-[640px] flex-col items-center justify-center px-6 py-10">
        {night ? (
          <div className="flex items-center gap-2">
            <NightMartIcon color className="h-10 w-10" />
            <span className="text-2xl font-semibold text-nd-ink">{NIGHT_NAME}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="Unideals" className="h-10 w-10 object-cover" />
            <span className="text-2xl font-semibold text-black dark:text-white">Unideals</span>
          </div>
        )}

        <h1 className={cn("mt-6 text-center text-2xl font-bold sm:text-3xl", night ? "text-nd-ink" : "text-[#0F172A] dark:text-white")}>
          {again ? BLOCKER_COPY[blocker]?.title || "Pick your block again" : `${first ? `${first}, w` : "W"}hich block do you live in? 🏠`}
        </h1>
        <p className={cn("mt-2 text-center text-sm sm:text-base", night ? "text-nd-ink3" : "text-[#64748B] dark:text-slate-300")}>
          {again ? BLOCKER_COPY[blocker]?.body : `${NIGHT_NAME} shows snacks, chargers and cash swaps from your own hostel block.`}
        </p>

        {hostels.length > 8 && (
          <div className="relative mt-6 w-full">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search blocks (e.g. P, MH-P)"
              aria-label="Search blocks"
              className={cn(
                "h-12 w-full rounded-xl border pl-11 pr-4 text-sm outline-none transition placeholder:text-[#94A3B8] focus:border-[#3838EC] focus:ring-4 focus:ring-[#3838EC]/10",
                night ? "border-nd-line2 bg-nd-field text-nd-ink" : "border-[#E2E8F0] bg-[#F7F8FA] text-[#0F172A] dark:border-0 dark:bg-[#1A1D20] dark:text-white",
              )}
            />
          </div>
        )}

        <div className="mt-4 flex w-full flex-col gap-4">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={cn("h-[68px] animate-pulse rounded-2xl", night ? "bg-nd-surface" : "bg-gray-200 dark:bg-zinc-800")} />
              ))}
            </div>
          ) : loadError || hostels.length === 0 || groups.length === 0 ? (
            <div className={cn("rounded-2xl border px-4 py-6 text-center", night ? "border-nd-line bg-nd-surface" : "border-[#E2E8F0] bg-[#F7F8FA] dark:border-0 dark:bg-[#1A1D20]")}>
              <p className={cn("text-sm", muted)}>
                {loadError || (hostels.length === 0 ? "No blocks are set up for your campus yet." : `No block matches "${query}".`)}
              </p>
              {loadError && (
                <button type="button" onClick={load} className="mt-3 rounded-lg bg-[#3938EC] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2829D8]">
                  Retry
                </button>
              )}
            </div>
          ) : (
            groups.map(([type, list]) => (
              <section key={type}>
                {groups.length > 1 && <p className={cn("mb-2 text-[11px] font-bold uppercase tracking-[0.12em]", muted)}>{TYPE_LABEL[type] || "Blocks"}</p>}
                <div role="radiogroup" aria-label={TYPE_LABEL[type] || "Blocks"} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {list.map((h) => {
                    const active = picked === h._id;
                    return (
                      <button
                        key={h._id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setPicked(h._id);
                          setError("");
                        }}
                        className={cn(
                          "relative flex min-w-0 items-center gap-2.5 rounded-2xl border-2 py-2.5 pl-2.5 pr-6 text-left sm:gap-3 sm:py-3 sm:pl-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 active:scale-[0.98]",
                          night && "focus-visible:ring-offset-nd-page",
                          card(active),
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[15px] font-bold sm:h-10 sm:w-10 sm:text-base",
                            active ? "bg-[#4F46E5] text-white" : night ? "bg-nd-raised text-nd-accent" : "bg-[#EEF0FF] text-[#4F46E5] dark:bg-zinc-800",
                          )}
                        >
                          {blockLetter(h)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block truncate text-[13.5px] font-bold sm:text-[14px]", night ? "text-nd-ink" : "text-[#0F172A] dark:text-white")}>{h.short_name || h.code}</span>
                          <span className={cn("block truncate text-xs", muted)}>{h.residents ? `${h.residents} live here` : TYPE_ONE[h.type] || "Hostel"}</span>
                        </span>
                        <span
                          className={cn(
                            "absolute right-2 top-2 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 transition-colors",
                            active ? "border-[#4F46E5] bg-[#4F46E5] text-white" : night ? "border-nd-line2 text-transparent" : "border-[#CBD5E1] text-transparent dark:border-zinc-700",
                          )}
                        >
                          <Check size={11} strokeWidth={3} aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        <p className={cn("mt-4 flex w-full items-start gap-2 text-xs", muted)}>
          <Lock size={13} className="mt-px shrink-0" aria-hidden="true" />
          Only your block sees your posts. You can fix a mistake once in the first 24 hours, then it&apos;s locked. Your room number is never shown.
        </p>

        {error && (
          <p className="mt-4 w-full rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 ring-1 ring-red-100 dark:bg-red-950/20 dark:text-red-300 dark:ring-red-900/40">{error}</p>
        )}

        <button
          type="button"
          onClick={handleContinue}
          disabled={!chosen || saving}
          className="mt-6 w-full rounded-lg bg-[#3938EC] py-3.5 text-sm font-semibold text-white transition hover:bg-[#2829D8] focus:outline-none focus:ring-4 focus:ring-[#3938EC]/25 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ButtonLoader loading={saving} loadingText="Saving…">
            {chosen ? `Continue with ${chosen.short_name || chosen.code}` : "Continue"}
          </ButtonLoader>
        </button>

        <div className={cn("mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs", muted)}>
          {night ? (
            <Link to="/" className="flex items-center gap-1.5 font-medium transition hover:text-nd-ink">
              <ArrowLeft size={13} aria-hidden="true" />
              Back to Unideals
            </Link>
          ) : (
            <>
              <button type="button" onClick={noHostel} disabled={leaving} className="font-medium transition hover:text-[#3938EC] disabled:opacity-60">
                {leaving ? "Saving…" : "I don't live in a hostel"}
              </button>
              <span aria-hidden="true" className="h-3 w-px bg-current opacity-30" />
              <button type="button" onClick={() => onSkip?.("later")} className="font-medium transition hover:text-[#3938EC]">
                Skip for now
              </button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
