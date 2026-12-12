import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, MessageCircle, MoonStar } from "lucide-react";
import EmptyState from "../../../../components/ui/EmptyState.jsx";
import { toast } from "../../../../components/ui/toast.js";
import { cn } from "../../../../utils/cn.js";
import { formatName } from "../../../chat/utils/display.js";
import { CARD, ErrorState, ListSkeleton, TabBar } from "../../../user/components/account/AccountKit.jsx";
import { closeNightPost, getMyNightPosts, nightErrorOf } from "../../api/nightMartApi.js";
import { NIGHT_NAME, POST_NIGHTS, categoryOf, formatWhen, priceLine } from "../../copy/nightMart.copy.js";
import { NightMedia } from "../NightGridCard.jsx";

const FILTERS = ["All", "Live", "Ended"];
const STATUS = {
  live: { label: "Live", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  done: { label: "Done", cls: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300" },
  closed: { label: "Closed", cls: "bg-neutral-100 text-slate-600 dark:bg-white/10 dark:text-zinc-300" },
  expired: { label: "Ended", cls: "bg-neutral-100 text-slate-600 dark:bg-white/10 dark:text-zinc-300" },
  hidden: { label: "Hidden after reports", cls: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};
const THREAD = { open: "Chatting", done: "Done ✓", cancelled: "Cancelled" };

/**
 * My listings → Night Deals: every night post still kept (30 days), live
 * ones first, with the chats on each. Works any time of day, so students
 * can check their posts while Night Deals is locked.
 */
export default function NightListingsSection() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [closing, setClosing] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await getMyNightPosts({ scope: "all" });
      setPosts(res?.posts || []);
    } catch (err) {
      setError(nightErrorOf(err, "Couldn't load your night posts.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const live = posts.filter((p) => p.live).length;
    return { All: posts.length, Live: live, Ended: posts.length - live };
  }, [posts]);
  const shown = useMemo(() => {
    const list = filter === "Live" ? posts.filter((p) => p.live) : filter === "Ended" ? posts.filter((p) => !p.live) : posts;
    return [...list].sort((a, b) => Number(b.live) - Number(a.live));
  }, [posts, filter]);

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

  if (loading) return <ListSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!posts.length) {
    return (
      <EmptyState
        variant="listings"
        title={`No ${NIGHT_NAME} posts yet`}
        description={`Post snacks, chargers or a cash swap to your hostel block between 9 PM and 9 AM. Each post stays up for ${POST_NIGHTS} nights.`}
        primaryAction={{ label: `Open ${NIGHT_NAME}`, to: "/night", icon: MoonStar }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-2 text-[13px] leading-relaxed text-slate-500 dark:text-zinc-400">
        <MoonStar className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
        Only your hostel block sees these. Each post stays up for {POST_NIGHTS} nights, then ends on its own.
      </p>
      <TabBar ariaLabel="Filter night posts" tabs={FILTERS.map((f) => ({ value: f, label: f, count: counts[f] }))} value={filter} onChange={setFilter} />

      {shown.length === 0 ? (
        <EmptyState
          variant="listings"
          title={filter === "Live" ? "Nothing live right now" : "No ended posts"}
          description={filter === "Live" ? `Your posts show up here while they're up (${POST_NIGHTS} nights).` : "Posts move here once they end."}
          primaryAction={{ label: "Show all", onClick: () => setFilter("All") }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((p) => {
            const st = p.live ? STATUS.live : STATUS[p.status] || STATUS.expired;
            const cat = p.type === "cash_swap" ? "Cash ⇄ UPI" : categoryOf(p.category).short || categoryOf(p.category).label;
            return (
              <li key={p._id} className={cn(CARD, "p-4")}>
                <div className="flex items-start gap-3.5">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <NightMedia post={p} iconClass="h-10 w-10" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-[var(--accent-text)]">{cat}</p>
                        <p className="truncate text-[15px] font-semibold text-slate-900 dark:text-white">{p.title}</p>
                      </div>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", st.cls)}>{st.label}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-zinc-400">
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{priceLine(p)}</span>
                      {p.type === "offer" && p.quantity > 1 ? ` · ${p.remaining}/${p.quantity} left` : ""}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-slate-400 dark:text-zinc-500">
                      Posted {formatWhen(p.createdAt)} · {p.live ? `up till ${formatWhen(p.expires_at)}` : `ended ${formatWhen(p.expires_at)}`}
                    </p>
                  </div>
                </div>

                {(p.threads.length > 0 || p.live) && (
                  <div className="mt-3 flex flex-col gap-2 border-t border-neutral-200/80 pt-3 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {p.threads.length === 0 ? (
                        <span className="text-[12.5px] text-slate-400 dark:text-zinc-500">No chats yet</span>
                      ) : (
                        p.threads.map((t) => (
                          <Link
                            key={t._id}
                            to={`/chat?conversation=${t._id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-strong)]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.otherParty?.name ? formatName(t.otherParty.name) : "Someone"}
                            <span className="font-medium opacity-75">· {THREAD[t.status] || ""}</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        ))
                      )}
                    </div>
                    {p.live && (
                      <button
                        type="button"
                        onClick={() => close(p)}
                        disabled={closing === p._id}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 px-3.5 text-[13px] font-semibold text-slate-700 transition-colors hover:border-red-300 hover:text-red-600 disabled:opacity-60 dark:border-neutral-700 dark:text-zinc-200 dark:hover:text-red-300"
                      >
                        {closing === p._id ? "Closing…" : "Close post"}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
