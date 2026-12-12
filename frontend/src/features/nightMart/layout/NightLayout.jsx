import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useTheme } from "../../../context/ThemeContext.jsx";
import { useUser } from "../../../context/useUserContext.jsx";
import { useCampus } from "../../../context/CampusContext.jsx";
import CampusGate from "../../campus/components/CampusGate.jsx";
import GenderGate from "../../user/components/GenderGate.jsx";
import { useNightStatus, useServerNow } from "../hooks/useNightMart.js";
import { dayPageColor, sweepTo, useNightTheme } from "../hooks/useNightTheme.js";
import { NightContext } from "../context/NightContext.js";
import NightSky from "../components/NightSky.jsx";
import NightHeader from "../components/NightHeader.jsx";
import NightTabBar from "../components/NightTabBar.jsx";
import BlockPicker from "../components/BlockPicker.jsx";
import RulesSheet from "../components/RulesSheet.jsx";
import BlockGate from "../components/BlockGate.jsx";
import NightLocked from "../components/NightLocked.jsx";

const THEME_COLOR = { dark: "#060914", light: "#F3F4FB" };

/**
 * Night Deals 🌙 is its own section: its own header, tabs and backdrop.
 * It opens dark (the night palette, `.night-mode` on <html>) and has its
 * own sun/moon switch for a light version, without touching the saved
 * site theme, so leaving puts back whatever the student picked.
 *
 * Students can only use it in the night window (9 PM to 9 AM by default);
 * outside it they get the locked page with a countdown. Admins can open it
 * any time (status.adminAccess).
 */
export default function NightLayout() {
  const { forceDark, forceLight } = useTheme();
  const navigate = useNavigate();
  const { loading: userLoading, isLoggedIn, userDetails } = useUser();
  const { needsGate, directoryLoading } = useCampus();
  const [nightTheme, toggleNightTheme] = useNightTheme();

  // Before paint, so there's no flash of the other theme on the way in.
  useLayoutEffect(() => {
    const release = nightTheme === "light" ? forceLight() : forceDark();
    const root = document.documentElement;
    root.classList.add("night-mode");
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    const previous = metas.map((m) => m.getAttribute("content"));
    metas.forEach((m) => m.setAttribute("content", THEME_COLOR[nightTheme]));
    return () => {
      root.classList.remove("night-mode");
      metas.forEach((m, i) => m.setAttribute("content", previous[i]));
      release();
    };
  }, [forceDark, forceLight, nightTheme]);

  const { status, loading, error, refresh, skew } = useNightStatus({ enabled: isLoggedIn });
  const now = useServerNow(skew, 15000);
  const [picker, setPicker] = useState(false);
  const [rules, setRules] = useState(false);
  const [feedVersion, setFeedVersion] = useState(0);

  // Posting is a full page (/night/new). From a click, the blue Post
  // button grows into it.
  const openComposer = useCallback(
    (type = "offer", event) => {
      const go = () => navigate(`/night/new?type=${type}`);
      if (event?.currentTarget) sweepTo(event, "#3838EC", go, { duration: 420 });
      else go();
    },
    [navigate],
  );
  // Back to Unideals: the day colour sweeps in from the button.
  const leaveToDay = useCallback(
    (event) => {
      const go = () => navigate("/");
      if (event?.currentTarget) sweepTo(event, dayPageColor(), go);
      else go();
    },
    [navigate],
  );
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
      adminAccess: Boolean(status?.adminAccess),
      blocker: status?.blockers?.[0] || null,
      blockName: status?.hostel?.short_name || status?.hostel?.code || null,
      feedVersion,
      bumpFeed,
      openComposer,
      openPicker,
      openRules,
      leaveToDay,
      nightTheme,
      toggleNightTheme,
    }),
    [status, loading, error, refresh, skew, now, userDetails?._id, ready, feedVersion, bumpFeed, openComposer, openPicker, openRules, leaveToDay, nightTheme, toggleNightTheme],
  );

  // Same gates as the rest of the app (campus first, then gender), then the
  // block, in the same full-screen format, whenever it's missing or must be
  // picked again.
  const gateReady = !userLoading && !directoryLoading;
  if (gateReady && needsGate) return <CampusGate />;
  if (gateReady && isLoggedIn && userDetails && !userDetails.gender) return <GenderGate />;
  const blockBlocker = status?.enabled ? status.blockers?.find((b) => b.startsWith("HOSTEL")) : null;
  if (blockBlocker) {
    return (
      <div className="relative min-h-[100dvh] bg-nd-page text-nd-ink2">
        <NightSky />
        <BlockGate night blocker={blockBlocker} onDone={() => refresh()} />
      </div>
    );
  }

  // Outside the night window (or paused): the locked page, for students.
  if (status?.enabled && !status.isOpen) {
    return (
      <NightContext.Provider value={value}>
        <NightLocked />
      </NightContext.Provider>
    );
  }

  return (
    <NightContext.Provider value={value}>
      <div className="relative flex min-h-[100dvh] flex-col bg-nd-page text-nd-ink2">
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
