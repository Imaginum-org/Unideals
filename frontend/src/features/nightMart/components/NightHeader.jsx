import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CiSearch } from "react-icons/ci";
import { FaPlus } from "react-icons/fa6";
import { LuLock, LuMessageSquare } from "react-icons/lu";
import { Building2, ChevronDown, ChevronLeft, ClipboardList, ShieldCheck } from "lucide-react";
import Wordmark from "../../../components/ui/Wordmark.jsx";
import AvatarComponent from "../../../components/common/AvatarComponent.jsx";
import { MsgDropdown, ProfileDropdown } from "../../../components/layout/Header.jsx";
import { toast } from "../../../components/ui/toast.js";
import { clearAccountScopedStorage, useUser } from "../../../context/useUserContext.jsx";
import { logoutUser } from "../../auth/api/authApi.js";
import axios from "../../../services/axiosInstance.js";
import { useChatUnread } from "../../../services/chatUnread.js";
import { timeAgo } from "../../chat/components/ConversationCard.jsx";
import { avatarUrl, formatName } from "../../chat/utils/display.js";
import { cn } from "../../../utils/cn.js";
import { useNight } from "../context/NightContext.js";
import { NIGHT_NAME, formatDay, nightStatusLabel } from "../copy/nightMart.copy.js";
import { DIVIDER } from "../ui/nightUi.js";
import NightMartIcon from "./NightMartIcon.jsx";
import NightThemeSwitch from "./NightThemeSwitch.jsx";

const WORDS = ["Maggi", "Kettle", "Chargers", "Cold drinks", "Bread & eggs", "Chips", "Iron box"];
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Search field, styled exactly like the main navbar's: rotating word
 * placeholder and a Ctrl/⌘ K hint. Searches the block's live posts
 * (`/night?q=`), keeping the other filters.
 */
export function NightSearch({ className, shortcut = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const inputRef = useRef(null);
  const onHome = location.pathname === "/night";
  const current = onHome ? params.get("q") || "" : "";
  const [draft, setDraft] = useState({ base: current, text: current });
  const [word, setWord] = useState(0);
  // Follow the URL when it changes underneath (chip cleared, back button).
  const text = draft.base === current ? draft.text : current;

  useEffect(() => {
    if (text) return undefined;
    const t = setInterval(() => setWord((w) => (w + 1) % WORDS.length), 2600);
    return () => clearInterval(t);
  }, [text]);

  useEffect(() => {
    if (!shortcut) return undefined;
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      const pressed = e.key?.toLowerCase() === "k" && (isMac ? e.metaKey : e.ctrlKey);
      if (!pressed) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shortcut]);

  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(onHome ? params : undefined);
    const q = text.trim();
    if (q) next.set("q", q);
    else next.delete("q");
    setDraft({ base: q, text: q });
    navigate(`/night${next.toString() ? `?${next}` : ""}`);
  };

  return (
    <form role="search" onSubmit={submit} className={cn("relative min-w-0", className)}>
      <CiSearch size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#090A0B] dark:text-nd-ink3" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={text}
        onChange={(e) => setDraft({ base: current, text: e.target.value.slice(0, 60) })}
        aria-label="Search posts in your block"
        className="h-11 w-full min-w-0 rounded-xl border border-transparent bg-[#F3F4F6] pl-11 pr-4 font-figtree text-sm text-[#111111] outline-none transition-colors duration-200 hover:bg-[#ECEEF2] focus:bg-[#F7F8FA] focus:ring-4 focus:ring-[#3838EC]/10 dark:bg-nd-raised dark:text-nd-ink dark:hover:bg-nd-raised2 dark:focus:bg-nd-surface dark:focus:ring-[#3838EC]/25 [&::-webkit-search-cancel-button]:hidden lg:pr-24"
      />
      {!text && (
        <span className="pointer-events-none absolute left-11 top-1/2 flex max-w-[calc(100%-4rem)] -translate-y-1/2 items-center gap-1 truncate font-figtree text-sm lg:max-w-[calc(100%-7rem)]">
          <span className="shrink-0 text-[#9AA0AE] dark:text-nd-faint">Search your block for</span>
          <span className="relative inline-flex h-[22px] min-w-0 items-center overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={WORDS[word]}
                initial={reduceMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { y: -14, opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="truncate font-medium text-[#2E4BFF] dark:text-nd-accent"
              >
                {WORDS[word]}
              </motion.span>
            </AnimatePresence>
          </span>
        </span>
      )}
      {!text && shortcut && (
        <div className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md bg-[#F7F8FA] px-1.5 py-[3px] shadow-[0_1px_2px_rgba(23,27,80,0.12)] ring-1 ring-[#E3E6EC] dark:bg-nd-surface dark:shadow-none dark:ring-nd-line2 lg:flex">
          {isMac ? (
            <>
              <kbd className="font-sans text-[10px] font-semibold leading-none text-nd-faint">⌘</kbd>
              <kbd className="font-sans text-[10px] font-semibold leading-none text-nd-faint">K</kbd>
            </>
          ) : (
            <>
              <kbd className="font-sans text-[10px] font-semibold uppercase leading-none tracking-wide text-nd-faint">Ctrl</kbd>
              <span className="h-2.5 w-px bg-nd-line2" />
              <kbd className="font-sans text-[10px] font-semibold leading-none text-nd-faint">K</kbd>
            </>
          )}
        </div>
      )}
    </form>
  );
}

/**
 * My block, where the main navbar shows the campus: locked (with a lock,
 * like the campus pill) unless the one free change is still open, then it
 * opens the block picker.
 */
function BlockPill({ compact = false }) {
  const { status, now, openPicker } = useNight();
  const h = status?.hostel;
  const name = h?.active ? h.short_name || h.code : null;
  const label = nightStatusLabel(status, now);
  const changeUntil = h?.active ? h.freeChangeUntil || h.repickUntil : null;
  // Built exactly like the main navbar's campus pill (no border or ring).
  const pill = cn("flex min-w-0 items-center gap-2 rounded-xl bg-[#F3F4F6] dark:bg-nd-raised", compact ? "h-9 px-3" : "px-4 py-2.5");
  const text = cn("min-w-0 truncate whitespace-nowrap font-semibold text-[#111111] dark:text-nd-ink", compact ? "text-[13px]" : "hidden text-sm md:block");
  const icon = <Building2 className={cn("shrink-0 text-[#2E4BFF] dark:text-[#A5B0FF]", compact ? "size-4" : "size-[18px]")} aria-hidden="true" />;

  if (!name || changeUntil) {
    return (
      <button
        type="button"
        onClick={openPicker}
        title={name ? `Change your block (you can until ${formatDay(changeUntil)})` : "Pick your hostel block"}
        className={cn(pill, "group transition-colors duration-200 hover:bg-[#ECEEF4] dark:hover:bg-nd-raised2")}
      >
        {icon}
        <span className={text}>{name || "Pick your block"}</span>
        <ChevronDown className="size-3.5 shrink-0 text-neutral-500 transition-colors group-hover:text-[#2E4BFF] dark:text-nd-muted dark:group-hover:text-[#A5B0FF]" aria-hidden="true" />
      </button>
    );
  }
  return (
    <div title={`Your block · ${label.long}. Moved rooms? Request a change in Settings.`} className={cn(pill, "cursor-default")}>
      {icon}
      <span className={text}>{name}</span>
      <LuLock size={12} className="shrink-0 text-neutral-400 dark:text-nd-faint" aria-label="Locked" />
    </div>
  );
}

/** Avatar with the same profile menu as the main navbar. */
function ProfileMenu() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { userDetails, loading: userLoading, clearUserData } = useUser();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Same as the main navbar's sign out.
  const logout = async () => {
    try {
      const response = await logoutUser();
      if (response.data.success) {
        clearUserData();
        clearAccountScopedStorage();
        setOpen(false);
        toast.success("Logged out successfully");
        navigate("/");
      }
    } catch {
      toast.error("Logout failed");
    }
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open profile menu"
        aria-expanded={open}
        className="flex items-center gap-0.5 rounded-full p-0.5 transition-colors duration-200 hover:bg-nd-raised"
      >
        <AvatarComponent
          name={userDetails?.name}
          imageUrl={userDetails?.avatar?.url}
          size="medium"
          plan={userDetails?.subscription}
          role={userDetails?.role}
          isOwn
          isLoading={userLoading}
          className="rounded-full"
          showBadge
        />
        <ChevronDown className={cn("size-4 shrink-0 text-nd-muted transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && <ProfileDropdown userDetails={userDetails} userLoading={userLoading} onClose={() => setOpen(false)} onLogout={logout} />}
      </AnimatePresence>
    </div>
  );
}

/** Closes a popover on outside tap, Escape and route change. */
function usePopover() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

/**
 * Chats: the main navbar's small messages box (newest five), showing my
 * night chats. A row opens that chat; "View all chats" opens the inbox.
 */
function ChatBox({ buttonClass, iconClass }) {
  const navigate = useNavigate();
  const chatBadge = useChatUnread(true);
  const { open, setOpen, ref } = usePopover();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get("/api/conversations", { params: { limit: 5, kind: "night" } });
      setItems(
        (res.data?.data || []).map((c) => ({
          _id: c._id,
          img: avatarUrl(c?.otherParty?.avatar) || "/userdp.webp",
          title: c?.product?.title || "Night deal",
          preview: `${formatName(c?.otherParty?.name)} · ${c?.last_message || "Say hi"}`,
          time: timeAgo(c?.last_activity_at),
          unread: c?.unread || 0,
        })),
      );
    } catch {
      // keep what we had; the box still offers "View all chats"
    } finally {
      setLoading(false);
    }
  }, []);

  const toggle = () =>
    setOpen((v) => {
      if (!v) load();
      return !v;
    });
  const nightUnread = items.reduce((n, c) => n + (c.unread || 0), 0);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-label={chatBadge > 0 ? `Chats, ${chatBadge} unread` : "Chats"}
        aria-expanded={open}
        title="Chats"
        className={cn(buttonClass, open && "bg-[#F3F4F6] dark:bg-nd-raised")}
      >
        <LuMessageSquare className={iconClass} aria-hidden="true" />
        {chatBadge > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2E4BFF] px-1 text-[10px] font-bold text-white">
            {chatBadge > 99 ? "99+" : chatBadge}
          </span>
        )}
      </button>
      <div className="absolute right-0 top-full">
        <AnimatePresence>
          {open && (
            <MsgDropdown
              title="Night chats"
              items={items}
              unread={nightUnread}
              loading={loading}
              emptyText="No night chats yet. Reply to a post and it shows up here."
              viewAllLabel="View all chats"
              onOpen={(c) => {
                setOpen(false);
                navigate(`/chat?conversation=${c._id}`);
              }}
              onViewAll={() => {
                setOpen(false);
                navigate("/chat");
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** The main navbar's round icon buttons (bell, messages), as-is in light. */
const ICON_BTN = "relative shrink-0 rounded-full p-2 transition-colors duration-200 hover:bg-[#F3F4F6] dark:hover:bg-nd-raised";
const ICON = "size-[22px] text-[#111111] dark:text-nd-ink2";

/**
 * Back to Unideals: the main navbar's "Night Deals" button, mirrored (same
 * light grey fill and shape). A click sweeps the screen into the day site.
 */
function UnidealsButton() {
  const { leaveToDay } = useNight();
  return (
    <button
      type="button"
      onClick={leaveToDay}
      title="Back to Unideals"
      aria-label={`Leave ${NIGHT_NAME}, back to Unideals`}
      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#F4F5F7] px-2 text-sm font-medium text-[#111111] transition-colors duration-200 hover:bg-[#ECEDF1] dark:bg-white/[0.06] dark:text-nd-ink2 dark:hover:bg-white/10 lg:pl-2.5 lg:pr-3.5"
    >
      <img src="/logo.svg" alt="" className="size-[22px] shrink-0 rounded-[6px] bg-white" />
      <span className="hidden whitespace-nowrap lg:inline">Unideals</span>
    </button>
  );
}

/**
 * The Night Deals navbar, built like the main Unideals navbar: floating
 * rounded bar, wordmark | block pill (where the campus pill sits) | search,
 * then divider | Unideals | light/dark | Your posts | Chats | divider, then
 * Post + avatar. Light mode uses the main navbar's own colours.
 */
export default function NightHeader() {
  const { pathname } = useLocation();
  const { canPost, openComposer, leaveToDay, adminAccess, status, now } = useNight();
  const admin = adminAccess ? nightStatusLabel(status, now) : null;

  return (
    <nav className="sticky top-0 z-50 border-b border-neutral-200/80 bg-white/90 pt-[env(safe-area-inset-top)] font-figtree backdrop-blur-xl dark:border-nd-line dark:bg-nd-deep/90 sm:border-0 sm:bg-transparent sm:px-[4.5vw] sm:pt-3 sm:backdrop-blur-none sm:dark:bg-transparent">
      <div className="mx-auto flex h-14 w-full min-w-0 max-w-[var(--page-max)] items-center justify-between px-5 sm:h-16 sm:rounded-2xl sm:border sm:border-[#ECEEF3] sm:bg-[#F7F8FA] sm:px-5 sm:shadow-[0_10px_36px_-16px_rgba(23,27,80,0.22)] sm:dark:border-nd-line sm:dark:bg-nd-surface/95 sm:dark:shadow-[0_10px_36px_-16px_rgba(0,0,0,0.8)] sm:dark:backdrop-blur-xl">
        {/* Phones: back to Unideals, the mark and my block; light/dark and chats on the right. */}
        <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" onClick={leaveToDay} aria-label="Back to Unideals" className="-ml-2 grid h-10 w-9 shrink-0 place-items-center rounded-full text-[#111111] active:scale-95 dark:text-nd-ink3">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <Link to="/night" className="shrink-0" aria-label={`${NIGHT_NAME} home`}>
              <NightMartIcon color className="h-7 w-7" />
            </Link>
            <BlockPill compact />
          </div>
          <div className="flex shrink-0 items-center">
            <NightThemeSwitch className={ICON_BTN} iconClass={ICON} />
            <ChatBox buttonClass={ICON_BTN} iconClass={ICON} />
          </div>
        </div>

        {/* Desktop: wordmark | my block | search | Unideals, light/dark, your posts, chats | Post + avatar. */}
        <div className="hidden w-full min-w-0 flex-nowrap items-center gap-2 sm:flex md:gap-3 lg:gap-4">
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <Link
              to="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                leaveToDay(e);
              }}
              aria-label="Back to Unideals home"
              title="Back to Unideals"
              className="flex h-11 shrink-0 items-center"
            >
              <Wordmark fontSize={21} fontWeight={700} letterSpacing={-0.5} className="text-nd-ink" />
            </Link>
            <span aria-hidden="true" className={DIVIDER} />
            <BlockPill />
            {admin && (
              <span title={admin.long} className="hidden items-center gap-1 text-[12px] font-semibold text-amber-700 dark:text-amber-300 xl:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Admin view
              </span>
            )}
          </div>

          <NightSearch shortcut className="w-full max-w-[220px] flex-1 sm:max-w-[160px] md:max-w-[200px] lg:max-w-[300px] xl:ml-2 xl:max-w-[400px]" />

          <div className="flex flex-1 items-center">
            <div className="flex flex-1 items-center justify-end gap-1 pr-1 sm:gap-2 lg:gap-3 xl:gap-4">
              <span aria-hidden="true" className={cn(DIVIDER, "mr-1 hidden md:block")} />
              <UnidealsButton />
              <NightThemeSwitch className={ICON_BTN} iconClass={ICON} />
              <NavLink
                to="/night/mine"
                aria-label="Your posts"
                title="Your posts"
                className={({ isActive }) => cn(ICON_BTN, isActive && "bg-[#F3F4F6] dark:bg-nd-raised")}
              >
                <ClipboardList className={ICON} aria-hidden="true" />
              </NavLink>
              <ChatBox buttonClass={ICON_BTN} iconClass={ICON} />
              <span aria-hidden="true" className={cn(DIVIDER, "mr-1 hidden sm:mr-2 md:block lg:mr-3 xl:mr-4")} />
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              {canPost && pathname !== "/night/new" ? (
                <button
                  type="button"
                  onClick={(e) => openComposer("offer", e)}
                  className="flex shrink-0 items-center gap-2 rounded-lg bg-[#3838EC] px-3 py-2 text-sm font-medium text-[#FCFCFC] transition-all duration-200 hover:scale-[1.02] md:px-4 md:text-base lg:px-5"
                >
                  <span>Post</span>
                  <FaPlus className="size-3" aria-hidden="true" />
                </button>
              ) : null}
              <ProfileMenu />
            </div>
          </div>
        </div>
      </div>

      {/* Phones: full-width search under the bar while browsing. */}
      {pathname === "/night" && (
        <div className="px-5 pb-2.5 sm:hidden">
          <NightSearch />
        </div>
      )}
    </nav>
  );
}
