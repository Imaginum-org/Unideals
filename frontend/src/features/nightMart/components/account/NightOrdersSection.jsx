import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, MoonStar } from "lucide-react";
import EmptyState from "../../../../components/ui/EmptyState.jsx";
import { cn } from "../../../../utils/cn.js";
import { formatName } from "../../../chat/utils/display.js";
import { CARD, ErrorState, ListSkeleton, TabBar } from "../../../user/components/account/AccountKit.jsx";
import { getMyNightDeals, nightErrorOf } from "../../api/nightMartApi.js";
import { NIGHT_NAME, rupees } from "../../copy/nightMart.copy.js";
import { NightMedia } from "../NightGridCard.jsx";

const STATUS_CHIPS = ["All", "Active", "Completed", "Cancelled"];
const STATUS = {
  open: { label: "Chatting", cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  done: { label: "Done ✓", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  cancelled: { label: "Cancelled", cls: "bg-neutral-100 text-slate-600 dark:bg-white/10 dark:text-zinc-300" },
};
const IN_CHIP = { Active: "open", Completed: "done", Cancelled: "cancelled" };

const nightOf = (key) => {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  return `Night of ${new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}`;
};

/** "From Rahul", "To Priya", "Lent to…" etc. for one side of a night chat. */
const whoLine = (d) => {
  const name = d.otherParty?.name ? formatName(d.otherParty.name) : "someone";
  if (d.type === "cash_swap") return d.role === "buying" ? `Cash from ${name}, you pay by UPI` : `Your cash to ${name}, they pay by UPI`;
  if (d.mode === "lend" || d.mode === "borrow") return d.role === "buying" ? `Borrowing from ${name}` : `Lending to ${name}`;
  return d.role === "buying" ? `From ${name}` : `To ${name}`;
};

const amountOf = (d) => {
  if (d.type === "cash_swap") return rupees(d.cashAmount);
  if (!d.price) return d.mode === "lend" || d.mode === "borrow" ? "Free to borrow" : "Free";
  return d.quantity > 1 ? `${rupees(d.price)} × ${d.quantity}` : rupees(d.price);
};

/**
 * Orders → Night Deals: my night chats on the Buying or Selling side (I
 * receive the item / the cash, or I hand it over), with their state.
 * Payment is in person, so there's no order to track beyond "Done".
 */
export default function NightOrdersSection({ role }) {
  const [deals, setDeals] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setError("");
    try {
      const res = await getMyNightDeals({ role });
      if (mine !== seq.current) return;
      setDeals(res?.deals || []);
      setCounts(res?.counts || {});
    } catch (err) {
      if (mine === seq.current) setError(nightErrorOf(err, "Couldn't load your night deals.").message);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    setLoading(true);
    setFilter("All");
    load();
    const onFocus = () => !document.hidden && load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const shown = useMemo(() => (filter === "All" ? deals : deals.filter((d) => d.status === IN_CHIP[filter])), [deals, filter]);

  if (loading) return <ListSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="flex flex-col gap-4">
      <TabBar ariaLabel="Night deal status" tabs={STATUS_CHIPS.map((s) => ({ value: s, label: s, count: counts[s] }))} value={filter} onChange={setFilter} />

      {deals.length === 0 ? (
        <EmptyState
          variant="orders"
          title={role === "buying" ? "Nothing from your block yet" : "You haven't helped anyone yet"}
          description={
            role === "buying"
              ? `When you reply to a post in ${NIGHT_NAME} (or someone answers your "I need"), the chat shows up here.`
              : `When someone replies to what you posted in ${NIGHT_NAME}, the chat shows up here.`
          }
          primaryAction={{ label: `Open ${NIGHT_NAME}`, to: "/night", icon: MoonStar }}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          variant="orders"
          title={`No ${filter.toLowerCase()} night deals`}
          description="Switch filters to see your other night deals."
          primaryAction={{ label: "Show all", onClick: () => setFilter("All") }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((d) => {
            const st = STATUS[d.status] || STATUS.open;
            return (
              <li key={d.conversationId} className={cn(CARD, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center")}>
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                    <NightMedia post={{ type: d.type, category: d.category, image: d.image, title: d.title }} iconClass="h-9 w-9" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="truncate text-[15px] font-semibold text-slate-900 dark:text-white">{d.title}</p>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", st.cls)}>{st.label}</span>
                    </div>
                    <p className="mt-0.5 text-[13px] text-slate-500 dark:text-zinc-400">
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{amountOf(d)}</span> · {whoLine(d)}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-slate-400 dark:text-zinc-500">
                      {nightOf(d.nightKey)}
                      {d.onMyPost ? " · on your post" : " · you replied"}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/chat?conversation=${d.conversationId}`}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Open chat
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
