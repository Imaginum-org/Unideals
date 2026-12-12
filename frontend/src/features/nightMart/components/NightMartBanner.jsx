import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useUser } from "../../../context/useUserContext.jsx";
import { formatTime } from "../copy/nightMart.copy.js";
import { useNightStatus } from "../hooks/useNightMart.js";
import NightMartIcon from "./NightMartIcon.jsx";

/**
 * Home strip: only while Night Mart is open on my campus (logged in). A
 * small piece of night sky in any theme, as the door into the section.
 * Says nothing at all on campuses where it's off.
 */
export default function NightMartBanner({ className = "" }) {
  const { userDetails } = useUser();
  const { status } = useNightStatus({ enabled: Boolean(userDetails?._id) });
  if (!status?.enabled || !status.isOpen) return null;
  const block = status.hostel?.short_name || status.hostel?.code;
  const when = status.reason === "always_open" ? "open all day" : status.closesAt ? `till ${formatTime(status.closesAt)}` : "open now";

  return (
    <Link
      to="/night"
      className={`group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-[linear-gradient(110deg,#0B0F2A_0%,#171A5C_55%,#2A2AB8_100%)] px-4 py-3 font-figtree shadow-[0_10px_30px_-16px_rgba(56,56,236,0.7)] ring-1 ring-inset ring-white/10 transition-transform hover:-translate-y-px ${className}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute right-16 top-2 h-1 w-1 rounded-full bg-white/70" />
      <span aria-hidden="true" className="pointer-events-none absolute right-40 top-6 h-0.5 w-0.5 rounded-full bg-white/60" />
      <span aria-hidden="true" className="pointer-events-none absolute right-28 bottom-3 h-0.5 w-0.5 rounded-full bg-white/50" />
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/15">
        <NightMartIcon color className="h-7 w-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-white">Night Deals is open{block ? ` in ${block}` : ""}</span>
        <span className="block truncate text-[12.5px] text-white/75">
          Maggi, kettles, cash ⇄ UPI with your block · {when}
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold text-[#3838EC] transition-transform duration-200 group-hover:scale-[1.02] sm:inline-flex">
        Open
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-white/70 sm:hidden" aria-hidden="true" />
    </Link>
  );
}
