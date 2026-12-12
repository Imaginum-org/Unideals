import { useEffect, useMemo, useState } from "react";
import { Building2, Check, Lock, Search } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { toast } from "../../../components/ui/toast.js";
import { cn } from "../../../utils/cn.js";
import { listNightHostels, nightErrorOf, setNightHostel } from "../api/nightMartApi.js";
import NightSheet, { fieldCls, labelCls } from "./NightSheet.jsx";

const TYPE_LABEL = { mens: "Men's hostels", ladies: "Ladies' hostels", mixed: "Hostels" };

/**
 * Pick the block I live in. The server only offers blocks of my campus that
 * fit my account, and locks the choice after the one free correction.
 */
export default function BlockPicker({ open, onClose, current, onSaved }) {
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(current?._id || "");
  const [floor, setFloor] = useState(current?.floor ?? "");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPicked(current?._id || "");
    setFloor(current?.floor ?? "");
    setConfirming(false);
    setQuery("");
    setLoading(true);
    listNightHostels()
      .then((r) => setHostels(r?.hostels || []))
      .catch((err) => toast.error(nightErrorOf(err).message))
      .finally(() => setLoading(false));
  }, [open, current?._id, current?.floor]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? hostels.filter((h) => [h.code, h.name, h.short_name].some((v) => String(v || "").toLowerCase().includes(q)))
      : hostels;
    const out = new Map();
    for (const h of list) {
      const k = h.type || "mixed";
      out.set(k, [...(out.get(k) || []), h]);
    }
    return [...out.entries()];
  }, [hostels, query]);

  const chosen = hostels.find((h) => h._id === picked) || null;
  const changing = Boolean(current?._id) && picked !== current?._id;

  const save = async () => {
    if (!chosen || saving) return;
    if (!confirming && (!current?._id || changing)) {
      setConfirming(true);
      return;
    }
    setSaving(true);
    try {
      const floorVal = floor === "" ? null : Number(floor);
      const status = await setNightHostel({ hostel_id: chosen._id, ...(floor !== "" || current ? { floor: floorVal } : {}) });
      toast.success(`You're in ${chosen.short_name || chosen.name}.`);
      onSaved?.(status);
      onClose?.();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <NightSheet
      open={open}
      onClose={onClose}
      busy={saving}
      icon={Building2}
      title={current?._id ? "Change your block" : "Which block do you live in?"}
      subtitle="Night Deals shows posts from your own block only."
      footer={
        confirming ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!current?._id
                ? `Set ${chosen?.short_name || chosen?.name} as your block? You can fix a mistake once in the next 24 hours. After that it's locked.`
                : `Move to ${chosen?.short_name || chosen?.name}? This uses your one change.`}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setConfirming(false)} disabled={saving} className="h-11 rounded-lg border border-neutral-200 text-[14px] font-semibold text-slate-700 dark:border-neutral-700 dark:text-zinc-200">
                Back
              </button>
              <button type="button" onClick={save} disabled={saving} className="h-11 rounded-lg bg-[var(--accent)] text-[14px] font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60">
                <ButtonLoader loading={saving} loadingText="Saving…">
                  Yes, that&apos;s my block
                </ButtonLoader>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={save}
            disabled={!chosen || saving || (!changing && current?._id && String(floor) === String(current?.floor ?? ""))}
            className="h-11 w-full rounded-lg bg-[var(--accent)] text-[14px] font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {chosen ? `Continue with ${chosen.short_name || chosen.name}` : "Pick your block"}
          </button>
        )
      }
    >
      {hostels.length > 8 && (
        <label className="relative mb-3 block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search blocks (e.g. E, MH-E)" aria-label="Search blocks" className={cn(fieldCls, "pl-9")} />
        </label>
      )}

      {loading ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100 dark:bg-white/5" />
          ))}
        </div>
      ) : hostels.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 p-4 text-[13px] text-slate-500 dark:bg-white/[0.03] dark:text-zinc-400">
          No blocks are set up for your campus yet. We&apos;ll let you know when Night Deals opens for you.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(([type, list]) => (
            <section key={type}>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-400 dark:text-zinc-500">{TYPE_LABEL[type] || "Blocks"}</p>
              <div role="radiogroup" aria-label={TYPE_LABEL[type]} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {list.map((h) => {
                  const on = picked === h._id;
                  return (
                    <button
                      key={h._id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setPicked(h._id);
                        setConfirming(false);
                      }}
                      className={cn(
                        "relative flex min-h-[64px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors",
                        on
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-ring)]"
                          : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-white/[0.03]",
                      )}
                    >
                      <span className="text-[14px] font-semibold text-slate-900 dark:text-white">{h.short_name || h.code}</span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">{h.residents ? `${h.residents} here` : h.code}</span>
                      {on && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          {chosen && (
            <div>
              <label htmlFor="night-floor" className={labelCls}>
                Your floor <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="night-floor"
                inputMode="numeric"
                value={floor}
                onChange={(e) => setFloor(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                placeholder="e.g. 3 (0 = ground)"
                className={fieldCls}
              />
              <p className="mt-1 text-[12px] text-slate-500 dark:text-zinc-400">
                Only shown on your posts if you turn it on. Your room number is never shown.
              </p>
            </div>
          )}
        </div>
      )}
    </NightSheet>
  );
}
