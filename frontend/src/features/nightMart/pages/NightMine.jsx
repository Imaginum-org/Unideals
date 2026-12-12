import { Link } from "react-router-dom";
import { FaPlus } from "react-icons/fa6";
import { Settings2 } from "lucide-react";
import Seo from "../../../components/Seo.jsx";
import { cn } from "../../../utils/cn.js";
import { BTN_PRIMARY, GUTTER, NIGHT_PANEL } from "../ui/nightUi.js";
import { useNight } from "../context/NightContext.js";
import MyNightPosts from "../components/MyNightPosts.jsx";
import NightMartIcon from "../components/NightMartIcon.jsx";

/** My posts tonight, with every chat on each. Works after closing time too. */
export default function NightMine() {
  const { status, canPost, openComposer, feedVersion } = useNight();
  return (
    <div className={GUTTER}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pt-5 sm:pt-7">
        <Seo title="Your posts | Night Deals" robots="noindex,nofollow" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-figtree text-[24px] font-bold tracking-[-0.02em] text-nd-ink sm:text-[28px]">Your posts</h1>
            <p className="mt-1 font-figtree text-[13.5px] text-nd-muted">Posts stay up for 2 nights. Here are yours, with the chats on each. Tap a chat to finish the deal.</p>
          </div>
          {canPost && (
            <button type="button" onClick={(e) => openComposer("offer", e)} className={BTN_PRIMARY}>
              <span>New post</span>
              <FaPlus className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <MyNightPosts reloadKey={feedVersion} linkPosts />

        <div className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-8 text-center")}>
          <NightMartIcon color className="h-11 w-11" />
          <p className="font-figtree text-[14.5px] font-semibold text-nd-ink">Only your block sees your posts</p>
          <p className="max-w-sm text-[13px] text-nd-muted">
            Posts never show your room or last name.
            {status?.myCounts && status?.limits ? ` You've posted ${status.myCounts.postsTonight} of ${status.limits.posts_per_night} today.` : ""}
          </p>
          <Link to="/settings?tab=night-mart" className="mt-1 inline-flex items-center gap-1.5 font-figtree text-[13px] font-semibold text-[var(--accent-text)] hover:text-nd-ink">
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" /> Block, floor and alerts
          </Link>
        </div>
      </div>
    </div>
  );
}
