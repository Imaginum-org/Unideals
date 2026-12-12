import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "../components/layout/Header.jsx";
import Footer from "../components/layout/Footer";
import MobileTabBar, { shouldShowTabBar } from "../components/layout/MobileTabBar.jsx";
import CampusGate from "../features/campus/components/CampusGate.jsx";
import GenderGate from "../features/user/components/GenderGate.jsx";
import FloatingAssistant from "../features/chat/components/FloatingAssistant.jsx";
import BlockGate from "../features/nightMart/components/BlockGate.jsx";
import { useStartBlockGate } from "../features/nightMart/hooks/useNightMart.js";
import { useCampus } from "../context/CampusContext.jsx";
import { useUser } from "../context/useUserContext.jsx";

const MainLayout = () => {
  const location = useLocation();
  const { loading: userLoading, isLoggedIn, userDetails } = useUser();
  const { needsGate, directoryLoading } = useCampus();
  const gateReady = !userLoading && !directoryLoading;
  const hasGender = Boolean(userDetails?.gender);
  // Third start-up step (after campus and gender): the hostel block, once.
  const blockGate = useStartBlockGate({ enabled: gateReady && isLoggedIn && !needsGate && hasGender, userId: userDetails?._id });

  const hideFooterRoutes = [
    "/chat",
    "/profile",
    "/notification",
    "/myorders",
    "/productlisted",
    "/settings",
    "/contact",
    "/faq",
    "/wishlist",
    "/termscondition",
    "/subscription",
    "/achievements",
    "/guides",
    "/rentals",
  ];

  const shouldShowFooter = !hideFooterRoutes.some((route) =>
    location.pathname.startsWith(route),
  );

  // Location (campus) gate first, then gender gate, then the hostel block
  // (skippable). Same blocking takeover language so everything stays in
  // sync. Guests never gated.
  if (gateReady && needsGate) {
    return <CampusGate />;
  }
  const needsGenderGate = gateReady && isLoggedIn && userDetails && (userDetails.gender === null || userDetails.gender === undefined || userDetails.gender === "");
  if (needsGenderGate) {
    return <GenderGate />;
  }
  if (blockGate.show) {
    return <BlockGate onDone={() => blockGate.finish("picked")} onSkip={blockGate.finish} />;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />

      <main className="flex-1">
        <Outlet />
      </main>

      {shouldShowFooter && <Footer />}
      <FloatingAssistant />


      {/* Phones: app-style bottom tabs. The spacer keeps the last content
          (and the footer) clear of the fixed bar + home-indicator inset. */}
      {shouldShowTabBar(location.pathname) && !location.pathname.startsWith("/chat") && (
        <div aria-hidden="true" className="tabbar-spacer h-[var(--tabbar-h)] shrink-0 sm:hidden" />
      )}
      <MobileTabBar />
    </div>
  );
};

export default React.memo(MainLayout);
