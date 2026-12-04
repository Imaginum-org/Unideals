import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CiSearch } from "react-icons/ci";
import { FaPlus } from "react-icons/fa6";
import { LuMessageSquare } from "react-icons/lu";
import { ChevronLeft, ClipboardList, LogOut } from "lucide-react";
import Wordmark from "../../../components/ui/Wordmark.jsx";
import AvatarComponent from "../../../components/common/AvatarComponent.jsx";
import { useUser } from "../../../context/useUserContext.jsx";
import { useChatUnread } from "../../../services/chatUnread.js";
import { cn } from "../../../utils/cn.js";
import { useNight } from "../context/NightContext.js";
import { nightStatusLabel } from "../copy/nightMart.copy.js";
import { DIVIDER, ICON_BTN } from "../ui/nightUi.js";
import NightMartIcon from "./NightMartIcon.jsx";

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
      <CiSearch size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-300" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={text}
        onChange={(e) => setDraft({ base: current, text: e.target.value.slice(0, 60) })}
        aria-label="Search posts in your block"
        className="h-11 w-full min-w-0 rounded-xl border border-transparent bg-[#1A1F38] pl-11 pr-4 font-figtree text-sm text-white outline-none transition-colors duration-200 hover:bg-[#20264A] focus:bg-[#12162A] focus:ring-4 focus:ring-[#3838EC]/25 [&::-webkit-search-cancel-button]:hidden lg:pr-24"
      />
      {!text && (
        <span className="pointer-events-none absolute left-11 top-1/2 flex max-w-[calc(100%-4rem)] -translate-y-1/2 items-center gap-1 truncate font-figtree text-sm lg:max-w-[calc(100%-7rem)]">
          <span className="shrink-0 text-neutral-500">Search your block for</span>
          <span className="relative inline-flex h-[22px] min-w-0 items-center overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={WORDS[word]}
                initial={reduceMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { y: -14, opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="truncate font-medium text-[#8FA2FF]"
              >
                {WORDS[word]}
              </motion.span>
            </AnimatePresence>
          </span>
        </span>
      )}
      {!text && shortcut && (
        <div className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-md bg-[#12162A] px-1.5 py-[3px] ring-1 ring-[#2A3256] lg:flex">
          {isMac ? (
            <>
              <kbd className="font-sans text-[10px] font-semibold leading-none text-neutral-500">⌘</kbd>
              <kbd className="font-sans text-[10px] font-semibold leading-none text-neutral-500">K</kbd>
            </>
          ) : (
            <>
              <kbd className="font-sans text-[10px] font-semibold uppercase leading-none tracking-wide text-neutral-500">Ctrl</kbd>
              <span className="h-2.5 w-px bg-[#2A3256]" />
              <kbd className="font-sans text-[10px] font-semibold leading-none text-neutral-500">K</kbd>
            </>
          )}
        </div>
      )}
    </form>
  );
}

/**
 * Night Mart's navbar: the main Unideals navbar's layout and controls
 * (floating rounded bar, wordmark | pill, search, icon buttons, Sell-style
 * button, avatar), on the night palette. The Night Mart pill sits where
 * the campus pill does.
 */
export default function NightHeader() {
  const { pathname } = useLocation();
  const { status, now, canPost, openComposer, openPicker } = useNight();
  const { userDetails, loading: userLoading } = useUser();
  const chatBadge = useChatUnread(true);
  const needsBlock = status?.enabled && status?.blockers?.[0]?.startsWith("HOSTEL");
  const label = nightStatusLabel(status, now);

  const mineCls = ({ isActive }) => cn(ICON_BTN, isActive && "bg-[#1A1F38] text-white");

  return (
    <nav className="sticky top-0 z-50 border-b border-[#232A45] bg-[#0B0F20]/90 pt-[env(safe-area-inset-top)] font-figtree backdrop-blur-xl sm:border-0 sm:bg-transparent sm:px-[4.5vw] sm:pt-3 sm:backdrop-blur-none">
      <div className="mx-auto flex h-14 w-full min-w-0 max-w-[var(--page-max)] items-center justify-between px-5 sm:h-16 sm:rounded-2xl sm:border sm:border-[#232A45] sm:bg-[#12162A]/95 sm:px-5 sm:shadow-[0_10px_36px_-16px_rgba(0,0,0,0.8)] sm:backdrop-blur-xl">
        {/* Phones: back to Unideals and the mark; chats on the right. */}
        <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:hidden">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link to="/" aria-label="Back to Unideals" className="-ml-2 grid h-10 w-9 shrink-0 place-items-center rounded-full text-neutral-300 active:scale-95">
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </Link>
            <Link to="/night" className="group flex shrink-0 items-center gap-1.5" aria-label="Night Mart home">
              <NightMartIcon color className="h-7 w-7" />
              <span className="text-[18px] font-bold tracking-[-0.02em] text-white">Night Mart</span>
            </Link>
          </div>
          <Link to="/chat" className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full" aria-label={chatBadge > 0 ? `Chats, ${chatBadge} unread` : "Chats"}>
            <LuMessageSquare size={22} className="text-neutral-300" aria-hidden="true" />
            {chatBadge > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2E4BFF] px-1 text-[10px] font-bold text-white ring-2 ring-[#0B0F20]">
                {chatBadge > 99 ? "99+" : chatBadge}
              </span>
            )}
          </Link>
        </div>

        {/* Desktop: wordmark | Night Mart pill | search | icons | Post + avatar. */}
        <div className="hidden w-full min-w-0 flex-nowrap items-center gap-2 sm:flex md:gap-3 lg:gap-4">
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <Link to="/" aria-label="Back to Unideals home" title="Back to Unideals" className="flex h-11 shrink-0 items-center">
              <Wordmark fontSize={21} fontWeight={700} letterSpacing={-0.5} className="text-white" />
            </Link>
            <span aria-hidden="true" className={DIVIDER} />
            <Link
              to="/night"
              title={`Night Mart · ${label.long}`}
              className="group flex min-w-0 items-center gap-2 rounded-xl bg-[#1A1F38] px-3 py-2 ring-1 ring-inset ring-[#2A3256] transition-colors duration-200 hover:bg-[#20264A]"
            >
              <NightMartIcon color className="size-[22px] shrink-0" />
              <span className="hidden whitespace-nowrap text-sm font-semibold text-white md:block">Night Mart</span>
            </Link>
          </div>

          <NightSearch shortcut className="w-full max-w-[220px] flex-1 sm:max-w-[180px] md:max-w-[220px] lg:max-w-[320px] xl:ml-2 xl:max-w-[420px]" />

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1 pr-1 sm:gap-2 lg:gap-3">
            <span aria-hidden="true" className={cn(DIVIDER, "mr-1 hidden md:block")} />
            <NavLink to="/night/mine" className={mineCls} aria-label="Your posts" title="Your posts">
              <ClipboardList className="size-[21px]" aria-hidden="true" />
            </NavLink>
            <Link to="/chat" className={ICON_BTN} aria-label={chatBadge > 0 ? `Chats, ${chatBadge} unread` : "Chats"} title="Chats">
              <LuMessageSquare className="size-[22px]" aria-hidden="true" />
              {chatBadge > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2E4BFF] px-1 text-[10px] font-bold text-white">
                  {chatBadge > 99 ? "99+" : chatBadge}
                </span>
              )}
            </Link>
            <Link to="/" className={ICON_BTN} aria-label="Leave Night Mart, back to Unideals" title="Back to Unideals">
              <LogOut className="size-[20px]" aria-hidden="true" />
            </Link>
            <span aria-hidden="true" className={cn(DIVIDER, "ml-1 hidden md:block")} />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {canPost && pathname !== "/night/new" ? (
              <button
                type="button"
                onClick={() => openComposer("offer")}
                className="flex shrink-0 items-center gap-2 rounded-lg bg-[#3838EC] px-3 py-2 text-sm font-medium text-[#FCFCFC] transition-all duration-200 hover:scale-[1.02] md:px-4 md:text-base lg:px-5"
              >
                <span>Post</span>
                <FaPlus className="size-3" aria-hidden="true" />
              </button>
            ) : needsBlock ? (
              <button
                type="button"
                onClick={openPicker}
                className="flex shrink-0 items-center gap-2 rounded-lg bg-[#3838EC] px-3 py-2 text-sm font-medium text-[#FCFCFC] transition-all duration-200 hover:scale-[1.02] md:px-4 md:text-base lg:px-5"
              >
                Pick your block
              </button>
            ) : null}
            <Link to="/profile" aria-label="Your profile" className="flex items-center rounded-full p-0.5 transition-colors duration-200 hover:bg-[#1A1F38]">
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
            </Link>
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
