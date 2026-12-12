import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ClipboardList, MessageCircle } from "lucide-react";
import { toast } from "../../../components/ui/toast.js";
import { cn } from "../../../utils/cn.js";
import { closeNightPost, getMyNightPosts, nightErrorOf } from "../api/nightMartApi.js";
import { formatWhen, priceLine } from "../copy/nightMart.copy.js";
import { NIGHT_PANEL } from "../ui/nightUi.js";
import { NightMedia } from "./NightGridCard.jsx";

export const NIGHT_POST_STATUS = {
  open: { label: "Live", cls: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-200" },
  done: { label: "Done", cls: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200" },
  closed: { label: "Closed", cls: "bg-nd-raised text-nd-ink3" },
  expired: { label: "Ended", cls: "bg-nd-raised text-nd-ink3" },
  hidden: { label: "Hidden after reports", cls: "bg-red-500/10 text-red-700 dark:bg-red-500/15 dark:text-red-200" },
};
const STATUS = NIGHT_POST_STATUS;
const THREAD = { open: "Chatting", done: "Done ✓", cancelled: "Cancelled" };

/** My recent posts (they stay up two nights), with the chats on each. */
export default function MyNightPosts({ reloadKey = 0, linkPosts = false }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await getMyNightPosts();
      setPosts(res?.posts || []);
    } catch {
      // the section just stays empty
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const close = async (post) => {
    setClosing(post._id);
    try {
      await closeNightPost(post._id);
      toast.success("Post closed.");
      load();
    } catch (err) {
      toast.error(nightErrorOf(err).message);
    } finally {
      setClosing(null);
    }
  };

  if (loading) {
    return linkPosts ? <div className="browse-shimmer h-40 rounded-2xl border border-nd-line bg-nd-surface" /> : null;
  }
  if (posts.length === 0) {
    return linkPosts ? (
      <div className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-10 text-center")}>
        <ClipboardList className="h-7 w-7 text-[var(--accent-text)]" aria-hidden="true" />
        <p className="font-figtree text-[15px] font-semibold text-nd-ink">No posts in the last few nights</p>
        <p className="max-w-xs text-[13px] text-nd-muted">What you post shows up here, with every chat on it.</p>
      </div>
    ) : null;
  }

  return (
    <section aria-labelledby="my-night-posts" className={NIGHT_PANEL}>
      <h2 id="my-night-posts" className="border-b border-nd-line px-4 py-3 font-figtree text-[14px] font-semibold text-nd-ink">
        {posts.length} post{posts.length === 1 ? "" : "s"}
      </h2>
      <ul className="divide-y divide-nd-line">
        {posts.map((p) => {
          const st = p.live ? STATUS.open : STATUS[p.status] || STATUS.expired;
          return (
            <li key={p._id} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl">
                  <NightMedia post={p} iconClass="h-8 w-8" />
                </span>
                <div className="min-w-0 flex-1">
                  {linkPosts ? (
                    <Link to={`/night/post/${p._id}`} className="block truncate font-figtree text-[14px] font-semibold text-nd-ink hover:text-[var(--accent-text)]">
                      {p.title}
                    </Link>
                  ) : (
                    <p className="truncate font-figtree text-[14px] font-semibold text-nd-ink">{p.title}</p>
                  )}
                  <p className="text-[12px] text-nd-muted">
                    {priceLine(p)} · posted {formatWhen(p.createdAt)}
                    {p.live ? ` · up till ${formatWhen(p.expires_at)}` : ""}
                    {p.type === "offer" && p.quantity > 1 ? ` · ${p.remaining}/${p.quantity} left` : ""}
                  </p>
                </div>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", st.cls)}>{st.label}</span>
                {p.live && (
                  <button type="button" onClick={() => close(p)} disabled={closing === p._id} className="shrink-0 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-nd-muted transition-colors hover:bg-nd-raised hover:text-red-600 disabled:opacity-50 dark:hover:text-red-300">
                    {closing === p._id ? "Closing…" : "Close"}
                  </button>
                )}
              </div>
              {p.threads.length > 0 && (
                <ul className="flex flex-col gap-1 pl-[60px]">
                  {p.threads.map((t) => (
                    <li key={t._id}>
                      <Link to={`/chat?conversation=${t._id}`} className="flex items-center gap-2 rounded-lg bg-nd-raised px-2.5 py-2 text-[13px] transition-colors hover:bg-nd-raised2">
                        <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate font-medium text-nd-ink">{t.otherParty?.name || "Someone"}</span>
                        <span className="text-[12px] text-nd-muted">{THREAD[t.status] || ""}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-nd-faint" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
