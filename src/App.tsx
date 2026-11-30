import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import {
  AppErrorBoundary,
  installChunkErrorHandler,
} from "@/components/AppErrorBoundary";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import { AppLayout } from "./components/AppLayout";
import Workouts from "./pages/Workouts";
import Exercises from "./pages/Exercises";
import Progress from "./pages/Progress";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import Admin from "./pages/Admin";
import FoodsAdmin from "./pages/FoodsAdmin";
import Messages from "./pages/Messages";
import Education from "./pages/Education";
import Nutrition from "./pages/Nutrition";
import TVDisplay from "./pages/TVDisplay";
import ExerciseInfo from "./pages/ExerciseInfo";
import MachinePage from "./pages/MachinePage";
import MyTrial from "./pages/MyTrial";
import CheckInKiosk from "./pages/CheckInKiosk";
import Accountability from "./pages/Accountability";
import ResetPassword from "./pages/ResetPassword";
import Schedule from "./pages/Schedule";
import Leaderboards from "./pages/Leaderboards";
import Community from "./pages/Community";
import CommunityWall from "./pages/CommunityWall";
import NewsletterView from "./pages/NewsletterView";
import NewsletterAdmin from "./pages/NewsletterAdmin";
import ErgChallengePage from "./pages/ErgChallengePage";
import Feed from "./pages/Feed";
import { ParqGate } from "./components/ParqGate";
import { BrandingProvider } from "./components/BrandingProvider";
import Platform from "./pages/Platform";

import { useEffect, useState } from "react";
import { syncFromSupabase, syncProfile } from "./lib/store";
import { supabase } from "./lib/supabase";
import { logAuthEvent } from "./lib/errorLog";
import { onUserSignIn, onUserSignOut } from "./lib/userCache";
import { initErgSync } from "./lib/ergSyncInit";
import { markOnboarded } from "./lib/onboarding";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigationType } from "react-router-dom";
import { logFeatureView, streamToFeature } from "@/lib/usageEvents";

const queryClient = new QueryClient();

const TAB_ROUTES = ["/", "/workouts", "/progress", "/nutrition", "/profile"];

const USE_PAGE_TRANSITION = false; // disabled — fixes PWA white-screen on tab switch

const AppRoutes = () => {
  const location = useLocation();
  const navType = useNavigationType();
  const [prevLocation, setPrevLocation] = useState(location.pathname);

  useEffect(() => {
    setPrevLocation(location.pathname);
  }, [location.pathname]);

  // Feature-view tracking for the Staff Hub Usage dashboard.
  // Logs one event per feature per session when a member opens a key screen.
  useEffect(() => {
    const path = location.pathname;
    const map: Record<string, Parameters<typeof logFeatureView>[0]> = {
      "/workouts": "workouts",
      "/progress": "progress",
      "/community": "community",
      "/community/wall": "community",
      "/nutrition": "nutrition",
      "/leaderboards": "leaderboard",
    };
    const feature = map[path];
    if (feature) logFeatureView(feature);
    // Per-programme view: when on /workouts, log the active programme's stream.
    if (path === "/workouts") {
      try {
        const ap = localStorage.getItem("fittrack_active_program");
        if (ap) {
          const parsed = JSON.parse(ap);
          const pf = streamToFeature(parsed?.stream);
          if (pf) logFeatureView(pf);
        }
      } catch {
        /* ignore */
      }
    }
  }, [location.pathname]);

  const isTabSwitch =
    TAB_ROUTES.includes(prevLocation) && TAB_ROUTES.includes(location.pathname);
  const isBack = navType === "POP";

  const variants: any = {
    initial: (custom: any) => {
      if (custom.isTabSwitch) return { opacity: 0, x: 0, zIndex: 1 };
      if (custom.isBack) return { x: "-20%", opacity: 0.5, zIndex: 1 };
      return { x: "100%", opacity: 1, zIndex: 3 };
    },
    animate: (custom: any) => ({
      x: 0,
      opacity: 1,
      zIndex: custom.isBack ? 1 : custom.isTabSwitch ? 2 : 3,
      transition: { duration: 0.25, ease: "easeOut" },
    }),
    exit: (custom: any) => {
      if (custom.isTabSwitch)
        return { opacity: 0, x: 0, zIndex: 1, transition: { duration: 0.2 } };
      if (custom.isBack)
        return {
          x: "100%",
          opacity: 1,
          zIndex: 3,
          transition: { duration: 0.25, ease: "easeIn" },
        };
      return {
        x: "-20%",
        opacity: 0.5,
        zIndex: 1,
        transition: { duration: 0.25, ease: "easeIn" },
      };
    },
  };

  return (
    <AppLayout>
      <AppErrorBoundary>
        {USE_PAGE_TRANSITION ? (
          <AnimatePresence mode="wait" custom={{ isBack, isTabSwitch }}>
            <motion.div
              key={location.pathname}
              custom={{ isBack, isTabSwitch }}
              variants={variants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="flex-1 overflow-y-auto overflow-x-hidden pb-16 bg-background"
            >
              <ParqGate>
                <Routes location={location}>
                  <Route path="/" element={<Index />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/feed" element={<Feed />} />
                  <Route path="/community" element={<Community />} />
                  <Route path="/community/wall" element={<CommunityWall />} />
                  <Route path="/challenge" element={<ErgChallengePage />} />
                  <Route path="/workouts" element={<Workouts />} />
                  <Route path="/exercises" element={<Exercises />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/nutrition" element={<Nutrition />} />
                  <Route path="/education" element={<Education />} />
                  <Route
                    path="/tv/:programId/:workoutIndex"
                    element={<TVDisplay />}
                  />
                  <Route path="/x/:id" element={<ExerciseInfo />} />
                  <Route path="/machine/:slug" element={<MachinePage />} />
                  <Route path="/my-trial" element={<MyTrial />} />
                  <Route path="/checkin" element={<CheckInKiosk />} />
                  <Route path="/accountability" element={<Accountability />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/leaderboards" element={<Leaderboards />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="/platform" element={<Platform />} />
                  <Route path="/admin/foods" element={<FoodsAdmin />} />
                  <Route
                    path="/admin/newsletters"
                    element={<NewsletterAdmin />}
                  />
                  <Route path="/n/:slug" element={<NewsletterView />} />
                  <Route path="/messages" element={<Messages />} />
                  <Route path="/auth/callback" element={<Index />} />
                  <Route path="/auth/confirm" element={<Index />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </ParqGate>
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex-1 overflow-y-auto overflow-x-hidden pb-16 bg-background">
            <ParqGate>
              <Routes location={location}>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/feed" element={<Feed />} />
                <Route path="/community" element={<Community />} />
                <Route path="/community/wall" element={<CommunityWall />} />
                <Route path="/challenge" element={<ErgChallengePage />} />
                <Route path="/workouts" element={<Workouts />} />
                <Route path="/exercises" element={<Exercises />} />
                <Route path="/progress" element={<Progress />} />
                <Route path="/nutrition" element={<Nutrition />} />
                <Route path="/education" element={<Education />} />
                <Route
                  path="/tv/:programId/:workoutIndex"
                  element={<TVDisplay />}
                />
                <Route path="/x/:id" element={<ExerciseInfo />} />
                <Route path="/machine/:slug" element={<MachinePage />} />
                <Route path="/my-trial" element={<MyTrial />} />
                <Route path="/checkin" element={<CheckInKiosk />} />
                <Route path="/accountability" element={<Accountability />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/leaderboards" element={<Leaderboards />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/platform" element={<Platform />} />
                <Route path="/admin/foods" element={<FoodsAdmin />} />
                <Route
                  path="/admin/newsletters"
                  element={<NewsletterAdmin />}
                />
                <Route path="/n/:slug" element={<NewsletterView />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/auth/callback" element={<Index />} />
                <Route path="/auth/confirm" element={<Index />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ParqGate>
          </div>
        )}
      </AppErrorBoundary>
    </AppLayout>
  );
};

const AppContent = () => {
  useEffect(() => {
    installChunkErrorHandler();
    // Remember who was last signed in so a SIGNED_OUT can record who it hit.
    let lastEmail: string | null = localStorage.getItem("fittrack_last_email");
    supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        lastEmail = session.user.email ?? lastEmail;
        if (lastEmail) localStorage.setItem("fittrack_last_email", lastEmail);
        const storedUid = localStorage.getItem("fittrack_current_uid");
        if (storedUid && storedUid !== session.user.id) {
          // User switched accounts on the same device — clear the previous
          // user's local caches so their programme/habits/data never leak.
          onUserSignOut();
        }
        localStorage.setItem("fittrack_current_uid", session.user.id);

        // Always refresh the active programme from the server for THIS
        // user so getActiveProgram() (localStorage) reflects them.
        onUserSignIn(session.user.id);
        syncFromSupabase();
        syncProfile();

        // Self-heal: on any successful sign-in, if the member's onboarded_at
        // is still null, stamp it now. This backfills people who set up before
        // the onboarded_at tracking shipped.
        markOnboarded();
        // Auto-count erg metres from saved workouts into the Million Metre
        // challenge (best-effort; no double count via source_ref upsert).
        initErgSync();
      } else if (event === "SIGNED_OUT") {
        // Log WHY the session ended so we can see the real cause in Staff Hub.
        logAuthEvent("signed_out", {
          email: lastEmail,
          message: `signed out${lastEmail ? ": " + lastEmail : ""}`,
          standalone:
            typeof window !== "undefined" &&
            (window.matchMedia?.("(display-mode: standalone)")?.matches ||
              (navigator as any).standalone === true),
        });
        onUserSignOut();
        localStorage.removeItem("fittrack_current_uid");
      }
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrandingProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AppErrorBoundary>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AppErrorBoundary>
        </TooltipProvider>
      </BrandingProvider>
    </QueryClientProvider>
  );
};

const App = () => <AppContent />;

export default App;
