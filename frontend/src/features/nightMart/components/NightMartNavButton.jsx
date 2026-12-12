import { Link } from "react-router-dom";
import { cn } from "../../../utils/cn.js";
import NightMartIcon from "./NightMartIcon.jsx";

/**
 * Main navbar entry into Night Mart 🌙. Shaped like the navbar's own icon
 * buttons, with a very light grey fill so it stands out a little without
 * shouting: a gold moon cradling a bag, plus the "Night Mart" label on wide
 * screens. The bag keeps it from reading as the dark-mode toggle beside it.
 */
export default function NightMartNavButton({ live = false, compact = false, className }) {
  const label = live ? "Night Deals, open now" : "Night Deals";

  if (compact) {
    return (
      <Link
        to="/night"
        aria-label={label}
        title={label}
        className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#F4F5F7] text-[#090A0B] transition duration-200 hover:bg-[#ECEDF1] active:scale-95 dark:bg-white/[0.06] dark:text-neutral-300 dark:hover:bg-white/10", className)}
      >
        <NightMartIcon duo className="h-[22px] w-[22px]" />
      </Link>
    );
  }

  return (
    <Link
      to="/night"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#F4F5F7] px-2 text-sm font-medium text-[#111111] transition-colors duration-200 hover:bg-[#ECEDF1] dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-white/10 lg:pl-2.5 lg:pr-3.5",
        className,
      )}
    >
      <NightMartIcon duo className="size-[22px] shrink-0" />
      <span className="hidden whitespace-nowrap lg:inline">Night Deals</span>
    </Link>
  );
}
