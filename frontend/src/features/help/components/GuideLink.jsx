import { Link } from "react-router-dom";
import { PlayCircle } from "lucide-react";
import { useUser } from "../../../context/useUserContext.jsx";
import { guideHref, readyGuide } from "../videoGuides.js";
import { cn } from "../../../utils/cn.js";

/**
 * Small "▶ Watch the video guide 1:44" link that opens /guides and plays
 * one guide in place. Renders nothing until that guide has a video, and
 * nothing for guests: /guides needs an account.
 *
 * `tone` sets the text colour (defaults to the accent), so surfaces with
 * their own palette, like the Girl Mode panel, can pass theirs.
 */
export default function GuideLink({ guide, label, tone = "text-[var(--accent-text)]", className, ...rest }) {
  const { userDetails } = useUser();
  const g = readyGuide(guide);
  if (!g || !userDetails?._id) return null;
  return (
    <Link
      to={guideHref(g.key)}
      className={cn(
        "inline-flex items-center gap-1.5 rounded text-[12.5px] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]",
        tone,
        className,
      )}
      {...rest}
    >
      <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label || "Watch the video guide"}</span>
      {g.duration && <span className="font-medium tabular-nums opacity-70">{g.duration}</span>}
    </Link>
  );
}
