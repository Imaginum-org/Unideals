import { useState } from "react";
import { CheckCircle2, Moon, UserX, X } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { toast } from "../../../components/ui/toast.js";
import { cn } from "../../../utils/cn.js";
import { cancelNightThread, markNightDone, nightErrorOf, reportNightNoShow } from "../api/nightMartApi.js";
import { meetText, rupees } from "../copy/nightMart.copy.js";

const NO_SHOW_AFTER_MS = 15 * 60 * 1000;

/**
 * Night Mart chat bar (replaces the deal card): what the swap is, Done for
 * both sides, Cancel, and No-show after 15 minutes. No offers or handover
 * codes: payment happens in person.
 */
export default function NightDealBar({ conversation, meId, onChanged }) {
  const night = conversation?.night || {};
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [qty, setQty] = useState("");
  const status = night.status || "open";
  const doneBy = (night.done_by || []).map(String);
  const iDone = doneBy.includes(String(meId));
  const theyDone = doneBy.some((id) => id !== String(meId));
  const isGiver = String(conversation?.seller_id?._id || conversation?.seller_id) === String(meId);
  const readOnly = night.read_only_after && new Date(night.read_only_after) < new Date();
  const startedAt = new Date(night.started_at || conversation?.createdAt || Date.now()).getTime();
  const canNoShow = status === "open" && Date.now() - startedAt >= NO_SHOW_AFTER_MS;
  const multi = night.post_type === "offer" && (night.quantity || 1) > 1;

  const what =
    night.post_type === "cash_swap"
      ? `${rupees(night.cash_amount)} · ${night.cash_direction === "need_cash" ? "cash for UPI" : "UPI for cash"}`
      : `${night.title || "Night deal"}${night.price ? ` · ${rupees(night.price)}` : ""}`;

  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      const res = await fn();
      if (ok) toast.success(typeof ok === "function" ? ok(res) : ok);
      setConfirm(null);
      onChanged?.(res);
    } catch (err) {
      toast.error(nightErrorOf(err).message);
      onChanged?.(null);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-100 bg-white/95 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.25)] backdrop-blur dark:border-indigo-500/20 dark:bg-[#1A1D20]/95">
      <div data-deal-header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Moon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">{what}</p>
          <p className="truncate text-[11.5px] text-slate-500 dark:text-zinc-400">
            Night Deals{night.hostel_code ? ` · ${night.hostel_code}` : ""}
            {night.post?.meet_point
              ? ` · meet at ${night.post.meet_point === "spot" ? meetText(night.post) : meetText(night.post).toLowerCase()}`
              : ""}
          </p>
        </div>
        {status === "done" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Done
          </span>
        ) : status === "cancelled" ? (
          <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-[12px] font-semibold text-slate-600 dark:bg-white/5 dark:text-zinc-300">Cancelled</span>
        ) : readOnly ? (
          <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-[12px] font-semibold text-slate-600 dark:bg-white/5 dark:text-zinc-300">Closed</span>
        ) : (
          <button
            type="button"
            onClick={() => (iDone ? null : setConfirm("done"))}
            disabled={iDone || Boolean(busy)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold",
              iDone ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" : "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]",
            )}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {iDone ? (theyDone ? "Done" : "Waiting for them") : theyDone ? "They tapped Done" : "Done"}
          </button>
        )}
      </div>

      {status === "open" && !readOnly && confirm === "done" && (
        <div className="flex flex-col gap-2 border-t border-neutral-100 px-3.5 py-3 dark:border-neutral-800">
          <p className="text-[13px] text-slate-700 dark:text-zinc-200">Did the swap happen? Only tap Done once you have the item or the money.</p>
          {multi && isGiver && (
            <label className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-zinc-200">
              How many did they take?
              <input
                inputMode="numeric"
                value={qty}
                onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                placeholder="1"
                className="h-9 w-16 rounded-lg border border-neutral-200 px-2 text-center dark:border-neutral-700 dark:bg-[#131313]"
              />
            </label>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirm(null)} className="h-9 flex-1 rounded-lg border border-neutral-200 text-[13px] font-semibold text-slate-700 dark:border-neutral-700 dark:text-zinc-200">
              Not yet
            </button>
            <button
              type="button"
              disabled={busy === "done"}
              onClick={() =>
                run("done", () => markNightDone(conversation._id, Number(qty) || undefined), (r) =>
                  r?.status === "done" ? "Done! Thanks for helping your block." : "Marked done. Waiting for them.",
                )
              }
              className="h-9 flex-1 rounded-lg bg-[var(--accent)] text-[13px] font-semibold text-white disabled:opacity-60"
            >
              <ButtonLoader loading={busy === "done"} loadingText="Saving…">
                Yes, it&apos;s done
              </ButtonLoader>
            </button>
          </div>
        </div>
      )}

      {status === "open" && !readOnly && confirm !== "done" && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-neutral-100 px-3.5 py-2 text-[12px] dark:border-neutral-800">
          <span className="text-slate-500 dark:text-zinc-400">Pay in person. Check UPI in your bank app, not a screenshot.</span>
          <span className="ml-auto flex gap-1">
            {confirm === "cancel" ? (
              <>
                <button type="button" onClick={() => setConfirm(null)} className="rounded-md px-2 py-1 font-semibold text-slate-600 dark:text-zinc-300">
                  Keep
                </button>
                <button type="button" disabled={busy === "cancel"} onClick={() => run("cancel", () => cancelNightThread(conversation._id), "Cancelled.")} className="rounded-md px-2 py-1 font-semibold text-red-600">
                  {busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
                </button>
              </>
            ) : confirm === "noshow" ? (
              <>
                <button type="button" onClick={() => setConfirm(null)} className="rounded-md px-2 py-1 font-semibold text-slate-600 dark:text-zinc-300">
                  Back
                </button>
                <button type="button" disabled={busy === "noshow"} onClick={() => run("noshow", () => reportNightNoShow(conversation._id), "No-show reported.")} className="rounded-md px-2 py-1 font-semibold text-red-600">
                  {busy === "noshow" ? "Reporting…" : "They didn't come"}
                </button>
              </>
            ) : (
              <>
                {canNoShow && (
                  <button type="button" onClick={() => setConfirm("noshow")} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-slate-500 hover:text-red-600 dark:text-zinc-400">
                    <UserX className="h-3.5 w-3.5" aria-hidden="true" /> No-show
                  </button>
                )}
                <button type="button" onClick={() => setConfirm("cancel")} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-slate-500 hover:text-red-600 dark:text-zinc-400">
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                </button>
              </>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
