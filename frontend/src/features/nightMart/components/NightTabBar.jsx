import { NavLink, useLocation } from "react-router-dom";
import { ClipboardList, MessageCircle, Plus } from "lucide-react";
import { useChatUnread } from "../../../services/chatUnread.js";
import { cn } from "../../../utils/cn.js";
import { useNight } from "../context/NightContext.js";
import NightMartIcon from "./NightMartIcon.jsx";

// Same tab as the main MobileTabBar: pill behind the active icon, small label.
function Tab({ to, end, label, icon: Icon, badge = 0, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-1.5 text-[10.5px] font-medium tracking-[0.01em] transition-colors",
          isActive ? "text-[var(--accent-text)]" : "text-nd-muted active:text-nd-ink",
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cn("relative grid h-7 w-12 place-items-center rounded-full transition-colors", isActive && "bg-[var(--accent-soft)]")}>
            {children || <Icon className="h-[21px] w-[21px]" strokeWidth={isActive ? 2.3 : 1.9} aria-hidden="true" />}
            {badge > 0 && (
              <span className="absolute -top-0.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#FF3B30] px-1 text-[9.5px] font-bold leading-none text-white ring-2 ring-nd-deep">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </span>
          <span className="max-w-full truncate leading-none [@media(max-height:480px)]:sr-only">{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Phones: Night Mart's bottom tabs, built like the main tab bar. */
export default function NightTabBar() {
  const { canPost, openComposer, openPicker, status, leaveToDay } = useNight();
  const chatBadge = useChatUnread(true);
  const { pathname } = useLocation();
  const needsBlock = status?.enabled && status?.blockers?.[0]?.startsWith("HOSTEL");
  // The post form has its own bottom bar with the Post button.
  if (pathname === "/night/new") return null;

  return (
    <nav
      aria-label="Night Deals"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-nd-line bg-nd-deep/90 pb-[env(safe-area-inset-bottom)] font-figtree backdrop-blur-xl supports-[backdrop-filter]:bg-nd-deep/80 sm:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch px-1 [@media(max-height:480px)]:h-12">
        <Tab to="/night" end label="Night Deals">
          <NightMartIcon color className="h-[23px] w-[23px]" />
        </Tab>
        <Tab to="/night/mine" label="Your posts" icon={ClipboardList} />

        <div className="flex flex-1 items-center justify-center">
          <button
            type="button"
            onClick={(e) => (canPost ? openComposer("offer", e) : needsBlock ? openPicker() : null)}
            disabled={!canPost && !needsBlock}
            aria-label={canPost ? "Post to your block" : "Pick your block to post"}
            className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--accent)] text-white shadow-[0_8px_20px_-6px_var(--accent-ring)] transition-transform duration-150 active:scale-95 disabled:opacity-50 [@media(max-height:480px)]:h-10 [@media(max-height:480px)]:w-10 [@media(max-height:480px)]:rounded-xl"
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>

        <Tab to="/chat" label="Chats" icon={MessageCircle} badge={chatBadge} />
        <button
          type="button"
          onClick={leaveToDay}
          aria-label="Leave Night Deals, back to Unideals"
          className="group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-1.5 text-[10.5px] font-medium tracking-[0.01em] text-nd-muted transition-colors active:text-nd-ink"
        >
          <span className="grid h-7 w-12 place-items-center rounded-full">
            <img src="/logo.svg" alt="" className="h-[21px] w-[21px] rounded-[5px] bg-white p-[1px]" />
          </span>
          <span className="max-w-full truncate leading-none [@media(max-height:480px)]:sr-only">Unideals</span>
        </button>
      </div>
    </nav>
  );
}
