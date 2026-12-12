import { memo } from "react";
import { Link } from "react-router-dom";
import { MoonStar, Users } from "lucide-react";
import { MdOutlineChatBubbleOutline } from "react-icons/md";
import AvatarComponent from "../../../components/common/AvatarComponent.jsx";
import { TickIcon } from "../../../components/common/VerifiedTick.jsx";
import { ikCard } from "../../../utils/imageTransform.js";
import { cn } from "../../../utils/cn.js";
import { MODE_LABEL, NIGHT_BADGE, categoryOf, postLife, priceLine, respondLabel } from "../copy/nightMart.copy.js";
import NightCategoryIcon from "./NightCategoryIcon.jsx";

/** The picture: the post photo, or the category illustration on a soft tile. */
export function NightMedia({ post, className, iconClass = "h-20 w-20", eager = false }) {
  if (post.image) {
    return (
      <img
        src={ikCard(post.image)}
        alt={post.title}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
      />
    );
  }
  const key = post.type === "cash_swap" ? "cash_swap" : post.category || "other";
  return (
    <div className={cn("absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_40%,rgb(var(--nd-media-a))_0%,rgb(var(--nd-media-b))_70%)]", className)}>
      <NightCategoryIcon value={key} className={cn("drop-shadow-[0_10px_18px_rgba(15,23,42,0.18)] dark:drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]", iconClass)} />
    </div>
  );
}

/**
 * A night post as a marketplace product card (same frame, photo ratio,
 * type scale, price row and seller footer as ProductCard). Tapping opens
 * the post page; on desktop the reply button slides up on hover, like
 * "Chat with seller". Never shows a room, a last name or another block.
 * `preview` renders it as a plain box (the post form's live preview).
 */
function NightGridCard({ post, now, onRespond, responding = false, preview = false }) {
  const badge = NIGHT_BADGE[post.type] || NIGHT_BADGE.offer;
  // Posts stay up for two nights: "2 nights", then "Last night", then minutes.
  const life = postLife(post, now);
  const showQty = post.type === "offer" && post.quantity > 1;
  const savings = post.type === "offer" && post.mode === "sell" && post.mrp && post.mrp > post.price ? post.mrp - post.price : 0;
  const pct = savings ? Math.round((savings / post.mrp) * 100) : 0;
  const catInfo = categoryOf(post.category);
  const cat = post.type === "cash_swap" ? "Cash ⇄ UPI" : catInfo.short || catInfo.label;
  const name = post.isMine ? "You" : post.author?.name || "Someone";
  // In the form preview a sale or a swap has no amount until one is typed.
  const unpriced = (post.type === "offer" && post.mode === "sell" && !post.price) || (post.type === "cash_swap" && !post.cash_swap?.amount);
  const priceText = preview && unpriced ? "₹ —" : priceLine(post);

  const Root = preview ? "div" : Link;
  return (
    <Root
      {...(preview ? {} : { to: `/night/post/${post._id}` })}
      className="group relative block h-full w-full select-none overflow-hidden rounded-2xl border border-nd-line bg-nd-surface font-figtree shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-nd-line3 hover:shadow-[0_16px_32px_-16px_rgba(15,23,42,0.28)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] dark:hover:shadow-[0_16px_32px_-14px_rgba(0,0,0,0.75)]"
    >
      <div className="flex h-full flex-col p-2">
        <div className="pc-media relative aspect-[6/5] w-full overflow-hidden rounded-xl">
          <NightMedia post={post} className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]" />

          <span
            className={cn(
              "pointer-events-none absolute left-2.5 top-2.5 z-20 inline-flex select-none items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold leading-none ring-1 backdrop-blur-md sm:px-2.5 sm:text-[12px]",
              badge.chip,
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", badge.dot)} aria-hidden="true" />
            {badge.short ? (
              <>
                <span className="nm-badge-long">{badge.label}</span>
                <span className="nm-badge-short">{badge.short}</span>
              </>
            ) : (
              badge.label
            )}
          </span>
          <span
            title={life.title}
            className={cn(
              "pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1 rounded-lg bg-zinc-900/85 px-2 py-1 text-[11px] font-semibold tabular-nums leading-none ring-1 ring-white/10 backdrop-blur-md",
              life.soon ? "text-amber-300" : "text-zinc-200",
            )}
          >
            <MoonStar className="h-3 w-3" aria-hidden="true" />
            {life.short}
          </span>
          {post.isMine && (
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 rounded-lg bg-[#3838EC] px-2 py-1 text-[11px] font-semibold leading-none text-white">Your post</span>
          )}

          {!post.isMine && onRespond && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 hidden translate-y-4 scale-95 justify-center opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 md:flex">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onRespond(post);
                }}
                disabled={responding}
                className="pc-chat pointer-events-none flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 font-medium text-[#FCFCFC] shadow-[0_10px_24px_-10px_var(--accent-ring)] transition-all duration-200 hover:scale-[1.02] hover:bg-[var(--accent-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98] disabled:opacity-70 group-focus-within:pointer-events-auto group-hover:pointer-events-auto"
              >
                <MdOutlineChatBubbleOutline className="size-[1.15em]" aria-hidden="true" />
                <span>{responding ? "Opening…" : post.myThreadId ? "Open chat" : respondLabel(post)}</span>
              </button>
            </div>
          )}
        </div>

        <div className="pc-content flex flex-grow flex-col px-1.5 pb-1 pt-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="pc-cat truncate font-semibold tracking-[0.01em] text-nd-accent">{cat}</div>
            {MODE_LABEL[post.mode] && (
              <span className="shrink-0 rounded-full bg-nd-raised px-2 py-0.5 text-[10px] font-bold text-nd-ink3 ring-1 ring-nd-line2">{MODE_LABEL[post.mode]}</span>
            )}
            {post.is_cooked && <span className="shrink-0 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300">Home-cooked</span>}
          </div>

          <h3 className="pc-title mt-1 line-clamp-2 font-semibold leading-[1.3] tracking-[-0.01em] text-nd-ink">{post.title}</h3>

          <div className="mt-2 flex min-w-0 items-center gap-2">
            <span className="pc-price shrink-0 whitespace-nowrap font-bold leading-none tabular-nums tracking-tight text-nd-ink">{priceText}</span>
            {savings > 0 && (
              <>
                <span className="pc-mrp pc-mrp-text min-w-0 truncate font-medium tabular-nums text-nd-faint line-through decoration-nd-faint">₹{post.mrp}</span>
                {pct > 0 && (
                  <span className="pc-save inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-emerald-600 font-medium tabular-nums text-white">Save {pct}%</span>
                )}
              </>
            )}
          </div>

          <div className="mt-auto pt-4">
            <div className="flex min-w-0 items-center gap-2 border-t border-nd-line pt-3">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <AvatarComponent name={post.author?.name || name} imageUrl={post.author?.avatar || undefined} size="small" className="h-6 w-6 shrink-0" />
                <span className="pc-meta min-w-0 truncate font-medium capitalize text-nd-ink3">{name}</span>
                {post.author?.is_college_verified && (
                  <span title="Verified student" className="shrink-0">
                    <TickIcon className="h-4 w-4" />
                    <span className="sr-only">Verified student</span>
                  </span>
                )}
              </div>
              {showQty ? (
                <span className="pc-meta-sm shrink-0 font-medium text-nd-muted">{post.remaining} left</span>
              ) : post.responders_count > 0 ? (
                <span className="pc-meta-sm inline-flex shrink-0 items-center gap-1 font-medium text-nd-muted" title={`${post.responders_count} replied`}>
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {post.responders_count}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </Root>
  );
}

export default memo(NightGridCard);
