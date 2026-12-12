import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { toast } from "../../../components/ui/toast.js";
import { acceptNightRules, nightErrorOf } from "../api/nightMartApi.js";
import { NIGHT_RULES_TEXT } from "../copy/nightMart.copy.js";
import NightSheet from "./NightSheet.jsx";

export default function RulesSheet({ open, onClose, version, onAccepted, readOnly = false }) {
  const [saving, setSaving] = useState(false);

  const accept = async () => {
    setSaving(true);
    try {
      const status = await acceptNightRules(version);
      onAccepted?.(status);
      onClose?.();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
      if (err?.response?.status === 409) onAccepted?.(null, { refresh: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <NightSheet
      open={open}
      onClose={onClose}
      busy={saving}
      icon={ShieldCheck}
      iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
      title="Night Deals rules"
      subtitle="Keep it safe and fair for your block."
      footer={
        readOnly ? (
          <button type="button" onClick={onClose} className="h-11 w-full rounded-lg border border-neutral-200 text-[14px] font-semibold text-slate-700 dark:border-neutral-700 dark:text-zinc-200">
            Close
          </button>
        ) : (
          <button type="button" onClick={accept} disabled={saving} className="h-11 w-full rounded-lg bg-[var(--accent)] text-[14px] font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60">
            <ButtonLoader loading={saving} loadingText="Saving…">
              I agree
            </ButtonLoader>
          </button>
        )
      }
    >
      <ol className="flex flex-col gap-3">
        {NIGHT_RULES_TEXT.map((r, i) => (
          <li key={r.title} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[12px] font-semibold text-slate-600 dark:bg-white/5 dark:text-zinc-300">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-slate-900 dark:text-white">{r.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500 dark:text-zinc-400">{r.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12px] leading-relaxed text-slate-400 dark:text-zinc-500">
        Unideals only connects you with block-mates. Payment and the swap happen between you, so follow your hostel&apos;s rules.
      </p>
    </NightSheet>
  );
}
