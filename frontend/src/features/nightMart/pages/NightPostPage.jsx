import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, ChevronRight, Clock, Flag, MapPin, MessageCircle, MoonStar, Package, ShieldCheck, Users, X } from "lucide-react";
import Seo from "../../../components/Seo.jsx";
import VerifiedTick from "../../../components/common/VerifiedTick.jsx";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";
import { acquireSocket, releaseSocket } from "../../../services/realtime.js";
import { cn } from "../../../utils/cn.js";
import { getNightPost, nightErrorOf } from "../api/nightMartApi.js";
import {
  MODE_LABEL,
  NIGHT_BADGE,
  categoryOf,
  POST_NIGHTS,
  formatTime,
  formatWhen,
  meetText,
  postLife,
  priceLine,
  respondLabel,
} from "../copy/nightMart.copy.js";
import { useNightFeed } from "../hooks/useNightMart.js";
import { useNightActions } from "../hooks/useNightActions.js";
import { useNight } from "../context/NightContext.js";
import NightGridCard, { NightMedia } from "../components/NightGridCard.jsx";
import NightReportDialog from "../components/NightReportDialog.jsx";
import AvatarComponent from "../../../components/common/AvatarComponent.jsx";
import { BTN_PRIMARY, BTN_SECONDARY, GUTTER, H2, NIGHT_PANEL, PAGE } from "../ui/nightUi.js";

const SAFETY = [
  "Meet in the lobby or on a floor. Pay when you have the item.",
  "Check UPI in your bank app. Screenshots can be faked.",
  "Keep your room number to yourself unless you want to share it.",
];

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-nd-faint" aria-hidden="true" />
      <dt className="w-24 shrink-0 text-[13px] text-nd-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-[13.5px] font-medium text-nd-ink">{children}</dd>
    </div>
  );
}

/** "More from your block": same category first, live posts only. */
function MoreFromBlock({ post }) {
  const { meId, now } = useNight();
  const category = post.type === "cash_swap" ? "" : post.category || "";
  const { posts, setPosts } = useNightFeed({ enabled: true, category, meId });
  const onGone = useCallback((p) => setPosts((prev) => prev.filter((x) => x._id !== p._id)), [setPosts]);
  const { respond, respondingId } = useNightActions({ onGone });
  const others = posts.filter((p) => p._id !== post._id).slice(0, 5);
  if (!others.length) return null;
  const cat = category ? categoryOf(category) : null;
  return (
    <section aria-labelledby="more-night" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="more-night" className={H2}>
          {cat ? `More ${(cat.short || cat.label).toLowerCase()} in your block` : "More from your block"}
        </h2>
        <Link to={category ? `/night?cat=${category}` : "/night"} className="inline-flex shrink-0 items-center gap-0.5 font-figtree text-sm font-semibold text-[var(--accent-text)] hover:text-nd-ink">
          See all <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {others.map((p) => (
          <li key={p._id}>
            <NightGridCard post={p} now={now} onRespond={respond} responding={respondingId === p._id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One night post, laid out like a product page. */
export default function NightPostPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { now, status, canPost, refresh: refreshStatus } = useNight();
  const [state, setState] = useState({ id: null, post: null, error: null });
  const [reporting, setReporting] = useState(null);
  const loading = state.id !== postId;
  const post = loading ? null : state.post;

  const load = useCallback(async () => {
    try {
      const res = await getNightPost(postId);
      setState({ id: postId, post: res?.post || null, error: null });
    } catch (err) {
      setState({ id: postId, post: null, error: nightErrorOf(err) });
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  // Live: price/quantity edits, someone taking the last one, closing.
  useEffect(() => {
    const socket = acquireSocket();
    const onUpdate = (patch) => {
      if (patch?._id !== postId) return;
      setState((s) => (s.post ? { ...s, post: { ...s.post, ...patch, isMine: s.post.isMine, myThreadId: s.post.myThreadId } } : s));
    };
    const onRemove = ({ postId: gone } = {}) => {
      if (gone === postId) setState((s) => (s.post ? { ...s, post: { ...s.post, live: false } } : s));
    };
    socket.on("night:post:update", onUpdate);
    socket.on("night:post:remove", onRemove);
    return () => {
      socket.off("night:post:update", onUpdate);
      socket.off("night:post:remove", onRemove);
      releaseSocket(socket);
    };
  }, [postId]);

  const onGone = useCallback(() => setState((s) => (s.post ? { ...s, post: { ...s.post, live: false } } : s)), []);
  const onClosed = useCallback(() => {
    refreshStatus();
    navigate("/night/mine");
  }, [navigate, refreshStatus]);
  const { respond, close, respondingId, closingId } = useNightActions({ onGone, onClosed });

  if (loading) {
    return (
      <div className={GUTTER}>
        <div className={cn(PAGE, "grid gap-6 pt-5 lg:grid-cols-2 lg:pt-8")}>
          <div className="browse-shimmer aspect-square rounded-2xl bg-nd-surface lg:aspect-[5/4]" />
          <div className="flex flex-col gap-3">
            <div className="h-6 w-24 rounded-lg bg-nd-raised" />
            <div className="h-9 w-3/4 rounded bg-nd-raised" />
            <div className="h-8 w-32 rounded bg-nd-raised" />
            <div className="mt-4 h-11 w-48 rounded-lg bg-nd-raised" />
            <div className="h-40 rounded-2xl bg-nd-surface" />
          </div>
        </div>
      </div>
    );
  }

  if (!post) {
    const code = state.error?.code;
    const closed = code === "NIGHT_POST_CLOSED";
    // Anything but "gone": I'm not set up (block, rules, pause), so say that.
    const setup = Boolean(code) && !closed && code !== "NIGHT_POST_NOT_FOUND";
    return (
      <div className="mx-auto w-full max-w-xl px-5 pt-10">
        <Seo title="Night Deals | Unideals" robots="noindex,nofollow" />
        <section className={cn(NIGHT_PANEL, "flex flex-col items-center gap-2 px-6 py-12 text-center")}>
          <Package className="h-8 w-8 text-[var(--accent-text)]" aria-hidden="true" />
          <h1 className="font-figtree text-[18px] font-semibold text-nd-ink">
            {closed ? "This post has ended" : setup ? "Night Deals isn't ready for you yet" : "Post not found"}
          </h1>
          <p className="max-w-sm text-[13.5px] text-nd-muted">
            {closed
                ? "Someone got there first, or the post timed out."
                : setup
                  ? state.error?.message
                  : "It may have been removed, or it's from another block."}
          </p>
          <Link to="/night" className={cn(BTN_PRIMARY, "mt-3")}>
            {setup ? "Go to Night Deals" : "Browse your block"}
          </Link>
        </section>
      </div>
    );
  }

  const badge = NIGHT_BADGE[post.type] || NIGHT_BADGE.offer;
  const cat = post.type === "cash_swap" ? { emoji: "💵", label: "Cash ⇄ UPI", key: "" } : categoryOf(post.category);
  const life = postLife(post, now);
  const live = post.live !== false && life.live;
  const soon = live && life.soon;
  const struck = post.type === "offer" && post.mode === "sell" && post.mrp && post.mrp > post.price;
  const authorName = post.isMine ? "You" : post.author?.name || "Someone";

  return (
    <div className={GUTTER}>
      <div className={cn(PAGE, "flex flex-col gap-8 pt-4 sm:pt-6 lg:gap-12")}>
        <Seo title={`${post.title} | Night Deals`} robots="noindex,nofollow" />

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 font-figtree text-[13px] text-nd-muted">
          <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/night"))} aria-label="Back" className="-ml-1.5 mr-1 grid h-9 w-9 place-items-center rounded-full hover:bg-nd-raised hover:text-nd-ink sm:hidden">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link to="/night" className="shrink-0 hover:text-nd-ink">
            Night Deals
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <Link to={cat.key ? `/night?cat=${cat.key}` : "/night?type=cash_swap"} className="shrink-0 hover:text-nd-ink">
            {cat.short || cat.label}
          </Link>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 sm:block" aria-hidden="true" />
          <span className="hidden min-w-0 truncate text-nd-ink2 sm:block">{post.title}</span>
        </nav>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
          {/* Picture */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-nd-line bg-nd-surface lg:aspect-[5/4]">
              <NightMedia post={post} iconClass="h-40 w-40 sm:h-52 sm:w-52" eager />
              {!live && (
                <div className="absolute inset-0 grid place-items-center bg-black/55">
                  <span className="rounded-full bg-black/70 px-4 py-1.5 text-[14px] font-semibold text-white">Ended</span>
                </div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="flex min-w-0 flex-col gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold leading-none ring-1", badge.cls)}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", badge.dot)} aria-hidden="true" />
                  {badge.label}
                </span>
                {MODE_LABEL[post.mode] && <span className="rounded-lg bg-nd-raised px-2.5 py-1 text-[12px] font-medium leading-none text-nd-ink2 ring-1 ring-nd-line2">{MODE_LABEL[post.mode]}</span>}
                {post.is_cooked && <span className="rounded-lg bg-orange-500/15 px-2.5 py-1 text-[12px] font-medium leading-none text-orange-700 dark:text-orange-300">Home-cooked</span>}
                <span className="rounded-lg bg-nd-raised px-2.5 py-1 text-[12px] font-semibold leading-none text-nd-accent ring-1 ring-nd-line2">
                  {cat.emoji} {cat.short || cat.label}
                </span>
              </div>
              <h1 className="mt-3 break-words font-figtree text-[24px] font-bold leading-tight tracking-[-0.02em] text-nd-ink sm:text-[30px]">{post.title}</h1>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="font-figtree text-[28px] font-bold tabular-nums tracking-tight text-nd-ink sm:text-[32px]">{priceLine(post)}</p>
                {struck ? (
                  <>
                    <p className="text-[15px] font-medium text-nd-faint line-through decoration-nd-faint">₹{post.mrp}</p>
                    <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[12px] font-medium text-white">Save {Math.round(((post.mrp - post.price) / post.mrp) * 100)}%</span>
                  </>
                ) : post.mrp ? (
                  <p className="text-[14px] text-nd-muted">MRP ₹{post.mrp}</p>
                ) : null}
                {post.type === "offer" && post.mode === "sell" && post.quantity > 1 && <p className="text-[13px] text-nd-muted">each</p>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[12.5px]">
                <span title={life.title} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1", soon ? "bg-amber-400/15 text-amber-700 dark:text-amber-200" : "bg-nd-raised text-nd-ink3")}>
                  <MoonStar className="h-3.5 w-3.5" aria-hidden="true" />
                  {live ? life.long : "Ended"}
                </span>
                {post.type === "offer" && post.quantity > 1 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-nd-raised px-3 py-1 text-nd-ink3">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                    {post.remaining} of {post.quantity} left
                  </span>
                )}
                {post.responders_count > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-nd-raised px-3 py-1 text-nd-ink3">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {post.responders_count} replied
                  </span>
                )}
              </div>
            </div>

            {/* Action */}
            <div className="flex flex-col gap-2">
              {post.isMine ? (
                <>
                  <p className="text-[13px] text-nd-muted">This is your post. Replies open private chats with you.</p>
                  <div className="flex flex-wrap gap-3">
                    <Link to="/night/mine" className={BTN_PRIMARY}>
                      <MessageCircle className="h-4 w-4" aria-hidden="true" /> Chats on your posts
                    </Link>
                    {live && (
                      <button
                        type="button"
                        onClick={() => close(post)}
                        disabled={closingId === post._id}
                        className={cn(BTN_SECONDARY, "hover:text-red-600 dark:hover:text-red-300")}
                      >
                        <ButtonLoader loading={closingId === post._id} loadingText="Closing…">
                          <X className="h-4 w-4" aria-hidden="true" /> Close post
                        </ButtonLoader>
                      </button>
                    )}
                  </div>
                </>
              ) : post.myThreadId ? (
                <button type="button" onClick={() => respond(post)} className={cn(BTN_PRIMARY, "w-full sm:w-fit")}>
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Open chat
                </button>
              ) : live && canPost ? (
                <button
                  type="button"
                  onClick={() => respond(post)}
                  disabled={respondingId === post._id}
                  className={cn(BTN_PRIMARY, "w-full sm:w-fit")}
                >
                  <ButtonLoader loading={respondingId === post._id} loadingText="Opening chat…">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" /> {respondLabel(post)}
                  </ButtonLoader>
                </button>
              ) : (
                <p className="rounded-xl bg-nd-surface px-4 py-3 text-[13.5px] text-nd-ink3 ring-1 ring-inset ring-nd-line">
                  {live ? (status?.isOpen ? "You can't reply right now." : "Night Deals is closed right now.") : "This post has ended."}
                </p>
              )}
              {!post.isMine && (
                <p className="text-[12px] text-nd-faint">Opens a private chat with {post.author?.name || "them"}. Nobody else in the block sees it.</p>
              )}
            </div>

            {post.note && (
              <div className={cn(NIGHT_PANEL, "px-4 py-3.5")}>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-nd-faint">Note</p>
                <p className="mt-1 whitespace-pre-line break-words text-[14px] leading-relaxed text-nd-ink2">{post.note}</p>
              </div>
            )}

            <dl className={cn(NIGHT_PANEL, "divide-y divide-nd-line px-4 py-1")}>
              <Detail icon={MapPin} label="Meet at">
                {meetText(post)}
                {post.floor !== null && post.floor !== undefined ? ` · floor ${post.floor}` : ""}
                {post.meet_spot?.detail ? <span className="block font-normal text-nd-muted">{post.meet_spot.detail}</span> : null}
              </Detail>
              {post.return_by && (
                <Detail icon={CalendarClock} label="Return by">
                  {formatTime(post.return_by)}
                </Detail>
              )}
              <Detail icon={Clock} label="Posted">
                {formatWhen(post.createdAt)}
              </Detail>
              <Detail icon={MoonStar} label={live ? "Up till" : "Ended"}>
                {formatWhen(post.expires_at)}
                {live ? <span className="font-normal text-nd-muted"> · up for {POST_NIGHTS} nights</span> : null}
              </Detail>
            </dl>

            {/* Who */}
            <div className={cn(NIGHT_PANEL, "flex items-center gap-3 px-4 py-3.5")}>
              <AvatarComponent name={post.author?.name || authorName} imageUrl={post.author?.avatar || undefined} size="medium" className="shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-figtree text-[14.5px] font-semibold text-nd-ink">
                  <span className="truncate">{authorName}</span>
                  {post.author?.is_college_verified && <VerifiedTick verified size="xs" />}
                </p>
                <p className="text-[12.5px] text-nd-muted">
                  Lives in your block
                  {post.author?.deals_done > 0 ? ` · ${post.author.deals_done} night deal${post.author.deals_done === 1 ? "" : "s"} done` : ""}
                </p>
              </div>
            </div>

            {/* Safety */}
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3.5">
              <p className="flex items-center gap-2 font-figtree text-[13.5px] font-semibold text-emerald-700 dark:text-emerald-200">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Swap safely
              </p>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[13px] leading-relaxed text-nd-ink3 marker:text-emerald-400/60">
                {SAFETY.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>

            {!post.isMine && (
              <button type="button" onClick={() => setReporting(post)} className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-nd-muted hover:text-red-600 dark:hover:text-red-300">
                <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report this post
              </button>
            )}
          </div>
        </div>

        {status?.isOpen && status?.eligible && <MoreFromBlock post={post} />}

        <NightReportDialog
          post={reporting}
          onClose={() => setReporting(null)}
          onReported={(_, res) => {
            if (res?.hidden) navigate("/night", { replace: true });
          }}
        />
      </div>
    </div>
  );
}
