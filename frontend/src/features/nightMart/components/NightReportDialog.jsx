import { useEffect, useState } from "react";
import { Check, Flag, ShieldCheck } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { toast } from "../../../components/ui/toast.js";
import { cn } from "../../../utils/cn.js";
import { nightErrorOf, reportNightPost } from "../api/nightMartApi.js";
import { REPORT_REASONS } from "../copy/nightMart.copy.js";
import NightSheet, { fieldCls } from "./NightSheet.jsx";

export default function NightReportDialog({ post, onClose, onReported }) {
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReason("");
    setDescription("");
    setError("");
  }, [post?._id]);

  const send = async (e) => {
    e?.preventDefault();
    if (!reason) {
      setError("Pick a reason.");
      return;
    }
    const d = description.trim();
    if (d && d.length < 10) {
      setError("Add a little more detail (10 characters or more), or leave it empty.");
      return;
    }
    setSending(true);
    try {
      const res = await reportNightPost(post._id, { reason, ...(d ? { description: d } : {}) });
      toast.success("Thanks. Our team will take a look.");
      onReported?.(post, res);
      onClose?.();
    } catch (err) {
      setError(nightErrorOf(err).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <NightSheet
      open={Boolean(post)}
      onClose={onClose}
      busy={sending}
      icon={Flag}
      iconClass="bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
      title="Report post"
      subtitle={post?.title}
      as="form"
      onSubmit={send}
      footer={
        <div className="flex flex-col gap-2">
          {error && (
            <p role="alert" className="text-[12.5px] font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <button type="submit" disabled={sending} className="h-11 w-full rounded-lg bg-red-600 text-[14px] font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            <ButtonLoader loading={sending} loadingText="Sending…">
              Send report
            </ButtonLoader>
          </button>
        </div>
      }
    >
      <div role="radiogroup" aria-label="Reason" className="flex flex-col gap-1.5">
        {REPORT_REASONS.map((r) => {
          const on = reason === r.key;
          return (
            <button
              key={r.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setReason(r.key);
                setError("");
              }}
              className={cn(
                "flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[13.5px]",
                on ? "border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/20" : "border-neutral-200 dark:border-neutral-700",
              )}
            >
              <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-full border", on ? "border-red-600 bg-red-600 text-white" : "border-neutral-300 dark:border-neutral-600")}>
                {on && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
              </span>
              <span className="text-slate-900 dark:text-white">{r.label}</span>
            </button>
          );
        })}
      </div>
      <textarea
        rows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value.slice(0, 500))}
        placeholder="What happened? (optional)"
        aria-label="What happened"
        className={cn(fieldCls, "mt-3 h-auto resize-none py-2.5")}
      />
      <p className="mt-2 flex items-start gap-1.5 text-[12px] text-slate-500 dark:text-zinc-400">
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
        Confidential. They won&apos;t know you reported this. Posts with several reports are hidden until we review them.
      </p>
    </NightSheet>
  );
}
