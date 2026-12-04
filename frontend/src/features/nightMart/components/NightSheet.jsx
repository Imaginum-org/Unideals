import { useEffect, useId } from "react";
import { X } from "lucide-react";
import { cn } from "../../../utils/cn.js";

/**
 * Night Mart dialog: bottom sheet on phones, centred card from sm up
 * (same language as ReportUserModal). Escape and the backdrop close it
 * unless `busy`.
 */
export default function NightSheet({ open, onClose, busy = false, icon: Icon, iconClass, title, subtitle, children, footer, width = "max-w-[480px]", as = "div", onSubmit }) {
  const headingId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && !busy && onClose?.();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, busy]);

  if (!open) return null;
  const Shell = as;

  return (
    <div
      className="fixed inset-0 z-[999] flex items-end justify-center bg-black/50 backdrop-blur-sm animate-[fadeIn_150ms_ease-out] sm:items-center sm:p-4"
      onClick={() => !busy && onClose?.()}
    >
      <Shell
        {...(as === "form" ? { onSubmit, noValidate: true } : {})}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className={cn(
          "night-sheet flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-neutral-200 bg-white shadow-2xl sm:max-h-[88vh] sm:rounded-3xl dark:border-neutral-800 dark:bg-[#1A1D20]",
          width,
        )}
      >
        <div className="flex items-start gap-3 px-5 pb-3 pt-5 sm:px-6 sm:pt-6">
          {Icon && (
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300", iconClass)}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={headingId} className="text-[17px] font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-slate-500 dark:text-zinc-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            disabled={busy}
            aria-label="Close"
            className="-mr-1.5 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-neutral-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-white"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6">{children}</div>
        {footer && (
          <div className="border-t border-neutral-100 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6 dark:border-neutral-800">
            {footer}
          </div>
        )}
      </Shell>
    </div>
  );
}


export const fieldCls =
  "h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-[16px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)] sm:h-10 sm:text-[14px] dark:border-neutral-700 dark:bg-[#131313] dark:text-white dark:placeholder:text-zinc-500";

export const labelCls = "mb-1.5 block text-[13px] font-semibold text-slate-800 dark:text-zinc-200";
