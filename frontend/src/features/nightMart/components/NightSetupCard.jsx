import { Link } from "react-router-dom";
import { Building2, CircleAlert, ShieldCheck } from "lucide-react";
import { cn } from "../../../utils/cn.js";
import { BLOCKER_COPY, formatDay } from "../copy/nightMart.copy.js";
import { useNight } from "../context/NightContext.js";
import { BTN_PRIMARY, NIGHT_PANEL } from "../ui/nightUi.js";

/** What's still missing before I can use Night Mart (block, rules, pause), with the fix. */
export default function NightSetupCard() {
  const { blocker, status, openPicker, openRules } = useNight();
  const copy = BLOCKER_COPY[blocker] || { title: "Night Deals isn't ready for you yet", body: "" };
  const action =
    blocker === "HOSTEL_REQUIRED" || blocker === "HOSTEL_INACTIVE" || blocker === "HOSTEL_GENDER_MISMATCH"
      ? { label: "Pick your block", onClick: openPicker, icon: Building2 }
      : blocker === "RULES_NOT_ACCEPTED"
        ? { label: "Read the rules", onClick: openRules, icon: ShieldCheck }
        : null;
  return (
    <section className={cn(NIGHT_PANEL, "flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between")}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <CircleAlert className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div>
          <p className="font-figtree text-[15px] font-semibold text-nd-ink">{copy.title}</p>
          <p className="mt-0.5 text-[13px] text-nd-muted">
            {copy.body}
            {blocker === "NIGHT_BANNED" && status?.bannedUntil ? ` Back on ${formatDay(status.bannedUntil)}.` : ""}
          </p>
        </div>
      </div>
      {action ? (
        <button type="button" onClick={action.onClick} className={BTN_PRIMARY}>
          <action.icon className="h-4 w-4" aria-hidden="true" /> {action.label}
        </button>
      ) : copy.action ? (
        <Link to={copy.action.to} className={BTN_PRIMARY}>
          {copy.action.label}
        </Link>
      ) : null}
    </section>
  );
}
