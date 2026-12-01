import {
  Dumbbell,
  LayoutDashboard,
  LineChart,
  User,
  Bell,
  LogIn,
  Download,
  Loader2,
  HeartHandshake,
  CloudOff,
  Cloud,
  CheckCircle2,
  Lock,
  Calendar,
  MessageCircle,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { logAuthEvent } from "@/lib/errorLog";
import {
  getNotifications,
  markNotificationRead,
  subscribeSyncStatus,
  getSyncStatus,
  flushRetryQueue,
  getMembershipAccess,
  type SyncStatus,
} from "@/lib/store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { downloadSourceCode } from "@/lib/download";
import { FirstRunFlow } from "@/components/FirstRunFlow";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isStaff, setIsStaff] = useState(
    () => localStorage.getItem("fittrack_is_staff") === "true",
  );
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isZipping, setIsZipping] = useState(false);
  const [syncStatus, setSyncStatusLocal] =
    useState<SyncStatus>(getSyncStatus());
  const [membershipAllowed, setMembershipAllowed] = useState<boolean | null>(
    null,
  );

  const handleDownloadSource = () => {
    downloadSourceCode(setIsZipping);
  };

  const checkMembership = async () => {
    const result = await getMembershipAccess();
    setMembershipAllowed(result.allowed);
    return result;
  };

  const loadNotifications = async () => {
    const data = await getNotifications();
    if (Array.isArray(data)) {
      setNotifications(data);
    }
  };

  useEffect(() => {
    // Is there a saved login in storage? If so, a momentarily-null session is a
    // transient blip (cold start, bad signal, phone waking) — NOT a real logout,
    // so we keep the user signed in and refresh rather than bouncing to login.
    const hasStoredSession = () => {
      try {
        return !!localStorage.getItem("fittrack-auth");
      } catch {
        return false;
      }
    };

    // Never let one auth call hang the UI (PWA LockManager can stall refresh).
    const withTimeout = <T,>(p: PromiseLike<T>, ms = 8000): Promise<T> =>
      Promise.race([
        Promise.resolve(p),
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error("auth-timeout")), ms),
        ),
      ]);

    // Return a LIVE session, refreshing when the stored access token is expired
    // or about to expire. This is the fix for the "JWT expired → every request
    // 401s" lockout: getSession() alone hands back the stale token, so on resume
    // we proactively refresh. Return value:
    //   session  → usable (possibly just-refreshed)
    //   null     → refresh explicitly rejected the token; caller should log out
    //   undefined→ couldn't tell (timeout/offline); leave the user as-is, retry later
    const ensureFreshSession = async (): Promise<any | null | undefined> => {
      try {
        const { data } = await withTimeout(supabase.auth.getSession(), 6000);
        const session = data?.session;
        if (!session) return undefined;
        const expMs = (session.expires_at ?? 0) * 1000;
        if (!expMs || expMs - Date.now() > 60_000) return session; // still valid
        // Expired / within 60s of expiry → force a refresh.
        const r = await withTimeout(supabase.auth.refreshSession(), 8000);
        if (r.data?.session) return r.data.session;
        // A genuine refresh-token failure (not a timeout) means the session is
        // dead — surface a clean login instead of an endless wall of 401s.
        if (r.error) {
          logAuthEvent("refresh_failed", {
            email: localStorage.getItem("fittrack_last_email"),
            message: r.error.message,
            code: (r.error as any).code ?? (r.error as any).status ?? null,
          });
          return null;
        }
        return session;
      } catch {
        return undefined; // timed out — don't log out, just retry next resume
      }
    };

    // Safety timeout — the ring always clears within 4s even if auth hangs.
    const authTimeout = setTimeout(() => setIsAuthLoading(false), 4000);

    (async () => {
      let { data } = await supabase.auth.getSession();
      let session = data.session;
      // Stored session but expired → refresh it (the JWT-expired lockout case).
      if (session) {
        const fresh = await ensureFreshSession();
        if (fresh === null) session = null; // refresh token dead → clean login
        else if (fresh) session = fresh;
      }
      // If no session but a token is stored, try one explicit refresh before
      // giving up — handles the race on cold start / resume.
      if (!session && hasStoredSession()) {
        const r = await supabase.auth.refreshSession();
        session = r.data.session ?? null;
        // A stored token that can't be refreshed is the actual logout cause —
        // log exactly why (e.g. "Invalid Refresh Token: Already Used").
        if (!session && r.error) {
          logAuthEvent("refresh_failed", {
            email: localStorage.getItem("fittrack_last_email"),
            message: r.error.message,
            code: (r.error as any).code ?? (r.error as any).status ?? null,
          });
        }
      }
      clearTimeout(authTimeout);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadNotifications();
        checkMembership();
      } else {
        setMembershipAllowed(null);
      }
      setIsAuthLoading(false);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Don't drop the user to the login screen on a transient null while a
      // stored token still exists — keep them in and let auto-refresh recover.
      if (!session && hasStoredSession()) return;
      setUser(session?.user ?? null);
      if (session?.user) {
        loadNotifications();
        checkMembership();
      } else {
        setMembershipAllowed(null);
      }
      setIsAuthLoading(false);
    });

    // When the app comes back to the foreground or regains connectivity, make
    // sure the session is live (mobile pauses the refresh timer in the
    // background, so the token can be stale on resume — this re-establishes it
    // before the member taps anything, preventing a surprise logout).
    const revalidate = () => {
      ensureFreshSession().then((session) => {
        if (session === null) {
          // Session is genuinely dead — show login rather than a 401 wall.
          setUser(null);
          setMembershipAllowed(null);
        } else if (session?.user) {
          setUser(session.user);
        }
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") revalidate();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", revalidate);
    window.addEventListener("focus", revalidate);

    const handleStorage = () =>
      setIsStaff(localStorage.getItem("fittrack_is_staff") === "true");
    window.addEventListener("storage", handleStorage);

    // Subscribe to sync status updates
    const unsubSync = subscribeSyncStatus(setSyncStatusLocal);

    // Flush any queued writes on mount
    flushRetryQueue();

    return () => {
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", revalidate);
      window.removeEventListener("focus", revalidate);
      subscription.unsubscribe();
      unsubSync();
    };
  }, []);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    loadNotifications();
  };

  const requestNotificationPermission = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          toast.success("Desktop notifications enabled!");
        }
      });
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const isAuthPage = location.pathname === "/auth";
  const isTVMode = location.pathname.startsWith("/tv/");
  const isKiosk = location.pathname.startsWith("/checkin");
  // Public newsletter pages (/n/<slug>) are readable without login — the GHL
  // email links straight here, so they must never bounce to /auth.
  const isNewsletterPublic = location.pathname.startsWith("/n/");

  useEffect(() => {
    if (
      !isAuthLoading &&
      !user &&
      !isAuthPage &&
      !isTVMode &&
      !isKiosk &&
      !isNewsletterPublic
    ) {
      navigate("/auth");
    }
  }, [
    user,
    isAuthLoading,
    isAuthPage,
    isTVMode,
    isKiosk,
    isNewsletterPublic,
    navigate,
  ]);

  // Critical/public routes render BEFORE the loading ring — TV, kiosk, auth and
  // public newsletter pages must never wait on the session check.
  if (isAuthPage || isTVMode || isKiosk || isNewsletterPublic) {
    return (
      <div className="min-h-screen bg-background font-sans">{children}</div>
    );
  }

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Membership gate — show lock screen if access is denied (not while pending)
  if (user && membershipAllowed === false) {
    const handleSignOut = async () => {
      await supabase.auth.signOut();
      navigate("/auth");
    };
    return (
      <div className="flex h-screen w-full bg-background font-sans flex-col items-center justify-center px-6 text-center">
        <div className="max-w-sm space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <Lock className="h-8 w-8 text-destructive" />
            </div>
            <h1 className="font-heading text-3xl tracking-wider uppercase text-foreground">
              Membership Inactive
            </h1>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed">
            We can't see an active membership for your account. If you've just
            renewed, give it a few minutes. Otherwise, get in touch and we'll
            sort it.
          </p>
          <div className="flex flex-col gap-2">
            <a href="mailto:michael@eattrainlivesmart.co.uk">
              <Button className="w-full gap-2">Contact Us</Button>
            </a>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => checkMembership()}
            >
              Re-check
            </Button>
            <Button
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={handleSignOut}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-background font-sans flex-col overflow-hidden">
      <header className="h-16 border-b border-border flex items-center justify-between px-4 bg-background sticky top-0 z-30 shrink-0 select-none">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-6 w-6 text-primary" />
          <span className="font-heading text-xl text-foreground uppercase tracking-wider mt-1">
            FitTrack
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Sync status indicator */}
          {user && syncStatus !== "idle" && (
            <div
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full transition-all ${
                syncStatus === "saving"
                  ? "text-muted-foreground"
                  : syncStatus === "saved"
                    ? "text-primary"
                    : "text-destructive"
              }`}
            >
              {syncStatus === "saving" && (
                <Loader2 className="h-3 w-3 animate-spin" />
              )}
              {syncStatus === "saved" && <CheckCircle2 className="h-3 w-3" />}
              {syncStatus === "error" && (
                <button
                  onClick={() => flushRetryQueue()}
                  className="flex items-center gap-1 hover:underline"
                  title="Click to retry"
                >
                  <CloudOff className="h-3 w-3" />
                  <span className="hidden sm:inline">Save failed — retry</span>
                </button>
              )}
              <span className="hidden sm:inline">
                {syncStatus === "saving" && "Saving…"}
                {syncStatus === "saved" && "Saved"}
              </span>
            </div>
          )}

          {isStaff && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/messages")}
              aria-label="Messages"
              title="Messages"
            >
              <MessageCircle className="h-5 w-5" />
            </Button>
          )}
          {isStaff && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadSource}
              disabled={isZipping}
              className="gap-2 hidden sm:flex border-primary text-primary hover:bg-primary/10"
            >
              {isZipping ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download Source
            </Button>
          )}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-destructive text-destructive-foreground">
                      {unreadCount}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel className="flex justify-between items-center">
                  Notifications
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[10px] h-6 px-2"
                    onClick={requestNotificationPermission}
                  >
                    Enable Desktop
                  </Button>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="max-h-[300px] overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map((n: any) => (
                      <DropdownMenuItem
                        key={n.id}
                        className={`flex flex-col items-start p-3 gap-1 cursor-pointer ${!n.is_read ? "bg-primary/5" : ""}`}
                        onClick={() => handleMarkRead(n.id)}
                      >
                        <div className="flex justify-between w-full items-start">
                          <span className="font-bold text-sm">{n.title}</span>
                          {!n.is_read && (
                            <div className="h-2 w-2 rounded-full bg-primary mt-1" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-muted-foreground/60">
                          {new Date(n.created_at).toLocaleDateString()}
                        </span>
                      </DropdownMenuItem>
                    ))
                  ) : (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                      No notifications yet
                    </div>
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!user && location.pathname !== "/auth" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/auth")}
              className="gap-2"
            >
              <LogIn className="h-4 w-4" /> Login
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden">
        {children}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border flex items-center justify-around h-16 select-none">
        <NavItem
          to="/"
          icon={<LayoutDashboard className="h-6 w-6" />}
          label="Home"
          active={location.pathname === "/"}
        />
        <NavItem
          to="/workouts"
          icon={<Dumbbell className="h-6 w-6" />}
          label="Workouts"
          active={location.pathname === "/workouts"}
          dataTour="log-workout"
        />
        <NavItem
          to="/progress"
          icon={<LineChart className="h-6 w-6" />}
          label="Progress"
          active={location.pathname === "/progress"}
        />
        <NavItem
          to="/nutrition"
          icon={<HeartHandshake className="h-6 w-6" />}
          label="Coaching"
          active={location.pathname === "/nutrition"}
        />
        <NavItem
          to="/schedule"
          icon={<Calendar className="h-6 w-6" />}
          label="Schedule"
          active={location.pathname === "/schedule"}
        />
        <NavItem
          to="/profile"
          icon={<User className="h-6 w-6" />}
          label="Profile"
          active={location.pathname === "/profile"}
        />
      </nav>

      {user && <FirstRunFlow />}
    </div>
  );
}

function NavItem({
  to,
  icon,
  label,
  active,
  dataTour,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  dataTour?: string;
}) {
  return (
    <Link
      to={to}
      data-tour={dataTour}
      className={`flex flex-col items-center justify-center w-full py-1 gap-1 ${active ? "text-primary" : "text-muted-foreground"}`}
    >
      {icon}
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}
