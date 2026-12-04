import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useTheme } from "../../../context/ThemeContext.jsx";
import { useUser } from "../../../context/useUserContext.jsx";
import { useCampus } from "../../../context/CampusContext.jsx";
import CampusGate from "../../campus/components/CampusGate.jsx";
import GenderGate from "../../user/components/GenderGate.jsx";
import { useNightStatus, useServerNow } from "../hooks/useNightMart.js";
import { NightContext } from "../context/NightContext.js";
import NightSky from "../components/NightSky.jsx";
import NightHeader from "../components/NightHeader.jsx";
import NightTabBar from "../components/NightTabBar.jsx";
import BlockPicker from "../components/BlockPicker.jsx";
import RulesSheet from "../components/RulesSheet.jsx";

const NIGHT_THEME_COLOR = "#060914";

/**
 * Night Mart 🌙 is its own section: its own header, tabs and backdrop, and
 * always dark. Entering it forces dark mode and the night palette
 * (`.night-mode` on <html>) without touching the saved theme, so leaving
 * puts back whatever the student picked.
 */
export default function NightLayout() {
  const { forceDark } = useTheme();
  const navigate = useNavigate();
  const { loading: userLoading, isLoggedIn, userDetails } = useUser();
  const { needsGate, directoryLoading } = useCampus();

  // Before paint, so there's no light flash on the way in.
  useLayoutEffect(() => {
    const release = forceDark();
    const root = document.documentElement;
    root.classList.add("night-mode");
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    const previous = metas.map((m) => m.getAttribute("content"));
    metas.forEach((m) => m.setAttribute("content", NIGHT_THEME_COLOR));
    return () => {
      root.classList.remove("night-mode");
      metas.forEach((m, i) => m.setAttribute("content", previous[i]));
      release();
    };
  }, [forceDark]);

  const { status, loading, error, refresh, skew } = useNightStatus({ enabled: isLoggedIn });
  const now = useServerNow(skew, 15000);
  const [picker, setPicker] = useState(false);
  const [rules, setRules] = useState(false);
  const [feedVersion, setFeedVersion] = useState(0);

  // Posting is a full page (/night/new), not a pop-up.
  const openComposer = useCallback((type = "offer") => navigate(`/night/new?type=${type}`), [navigate]);
  const openPicker = useCallback(() => setPicker(true), []);
  const openRules = useCallback(() => setRules(true), []);
  const bumpFeed = useCallback(() => setFeedVersion((v) => v + 1), []);

  const ready = Boolean(status?.enabled && status?.eligible);
  const value = useMemo(
    () => ({
      status,
      loading,
      error,
      refresh,
      skew,
      now,
      meId: userDetails?._id || null,
      ready,
      canPost: ready && Boolean(status?.isOpen),
      blocker: status?.blockers?.[0] || null,
      blockName: status?.hostel?.short_name || status?.hostel?.code || null,
      feedVersion,
      bumpFeed,
      openComposer,
      openPicker,
      openRules,
    }),
    [status, loading, error, refresh, skew, now, userDetails?._id, ready, feedVersion, bumpFeed, openComposer, openPicker, openRules],
  );

  // Same gates as the rest of the app (campus first, then gender).
  const gateReady = !userLoading && !directoryLoading;
  if (gateReady && needsGate) return <CampusGate />;
  if (gateReady && isLoggedIn && userDetails && !userDetails.gender) return <GenderGate />;

  return (
    <NightContext.Provider value={value}>
      <div className="relative flex min-h-[100dvh] flex-col bg-[#070A16] text-zinc-100">
        <NightSky />
        <NightHeader />
        <main className="relative z-[1] flex-1 pb-28 sm:pb-14">
          <Outlet />
        </main>
        <NightTabBar />
      </div>

      <BlockPicker open={picker} onClose={() => setPicker(false)} current={status?.hostel?.active ? status.hostel : null} onSaved={() => refresh()} />
      <RulesSheet open={rules} onClose={() => setRules(false)} version={status?.rulesVersion} readOnly={Boolean(status?.rulesAccepted)} onAccepted={() => refresh()} />
    </NightContext.Provider>
  );
}
