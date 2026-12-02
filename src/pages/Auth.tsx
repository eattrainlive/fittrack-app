import { useState } from "react";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dumbbell,
  Loader2,
  CheckCircle2,
  ChevronLeft,
  Mail,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { InstallAuthTip } from "@/components/InstallPromptBanner";
import { ETL_LOGO_ON_LIGHT } from "@/lib/branding";
import { PoweredByETL } from "@/components/PoweredByETL";
import { markOnboarded } from "@/lib/onboarding";

const MIN_PASSWORD = 8;

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [tabValue, setTabValue] = useState("login");
  const [justSignedUp, setJustSignedUp] = useState(false);

  // Forgot-password mode
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Confirm-password error
  const [pwError, setPwError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Guard against a hung auth call so the Sign In button can never spin
    // forever — if it stalls, surface an error and let the member retry.
    let error: any = null;
    try {
      const res = await Promise.race([
        supabase.auth.signInWithPassword({ email, password }),
        new Promise<{ error: any }>((_, reject) =>
          setTimeout(() => reject(new Error("Sign in timed out. Please try again.")), 15000),
        ),
      ]);
      error = (res as any).error;
    } catch (e: any) {
      error = { message: e?.message || "Sign in failed. Please try again." };
    }

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      // Self-heal: a successful password sign-in means the member has truly
      // completed setup — stamp onboarded_at so the Staff Hub shows "On app".
      markOnboarded();
      // No "logged in" toast — it overlapped the scan-in button on the home screen.
      navigate(searchParams.get("redirect") || "/");
    }
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate password match + length before anything
    if (password.length < MIN_PASSWORD) {
      setPwError(`Password must be at least ${MIN_PASSWORD} characters`);
      return;
    }
    if (password !== confirmPassword) {
      setPwError("Passwords don't match");
      return;
    }
    setPwError(null);

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } },
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    if (data.session) {
      // Email confirmation is off → account is live and signed in (password
      // was set on signup). Stamp onboarded_at so they count as "On app".
      markOnboarded();
      toast({
        title: "You're all set!",
        description: `Welcome, ${name || "let's train"} 💪`,
      });
      navigate(searchParams.get("redirect") || "/");
    } else {
      // Fallback (only happens if "Confirm email" is still ON): show a clear, persistent panel.
      setJustSignedUp(true);
    }
    setLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // Don't reveal whether the email exists — always show the same message.
      if (error) {
        console.error("Password reset error:", error.message);
      }
      setResetSent(true);
    } catch (err) {
      console.error("Password reset error:", err);
      setResetSent(true);
    } finally {
      setResetting(false);
    }
  };

  // ── Forgot password mode ──────────────────────────────────────────────
  if (forgotMode) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <div className="w-full max-w-md px-6 space-y-6">
          <div className="flex flex-col items-center space-y-2 text-center pt-8 pb-4">
            <Dumbbell className="h-12 w-12 text-primary" />
            <h1 className="text-4xl font-heading tracking-wider uppercase">
              FitTrack
            </h1>
          </div>

          {resetSent ? (
            <div className="space-y-6 text-center py-8">
              <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                <Mail className="h-7 w-7 text-primary" />
              </div>
              <div className="space-y-3">
                <h2 className="text-xl font-heading uppercase tracking-wide">
                  Check your email
                </h2>
                <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                  If that email's registered, we've sent a link to reset your
                  password.
                </p>
              </div>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => {
                  setForgotMode(false);
                  setResetSent(false);
                  setResetEmail("");
                }}
              >
                <ChevronLeft className="w-4 h-4" /> Back to login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-6">
              <div className="text-center space-y-2 pb-2">
                <h2 className="text-2xl font-heading uppercase tracking-wide">
                  Reset password
                </h2>
                <p className="text-muted-foreground text-sm">
                  Enter your email and we'll send you a link to set a new
                  password.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="m@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                  disabled={resetting}
                />
              </div>

              <Button
                type="submit"
                className="w-full text-primary-foreground font-bold h-12 rounded-xl"
                disabled={resetting}
              >
                {resetting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Send reset link
              </Button>

              <Button
                variant="ghost"
                className="w-full gap-2"
                onClick={() => setForgotMode(false)}
              >
                <ChevronLeft className="w-4 h-4" /> Back to login
              </Button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background py-8">
      <div className="w-full max-w-md px-6 space-y-6">
        <div className="flex flex-col items-center space-y-3 text-center pt-4 pb-2">
          <img
            src={ETL_LOGO_ON_LIGHT}
            alt="Eat Train Live"
            className="w-32 sm:w-36 max-w-[150px] h-auto object-contain"
          />
          <div>
            <h1 className="text-3xl sm:text-4xl font-heading tracking-wider uppercase leading-none">
              FitTrack
            </h1>
            <p className="text-muted-foreground text-xs uppercase tracking-widest mt-1 font-semibold text-primary">
              Eat Train Live
            </p>
          </div>
          <p className="text-muted-foreground text-sm max-w-xs">
            Sign in to track your progress, workouts and coaching.
          </p>
        </div>

        <InstallAuthTip />

        <Tabs value={tabValue} onValueChange={setTabValue} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="m@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      onClick={() => setForgotMode(true)}
                      className="text-xs text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full text-primary-foreground font-bold h-12 rounded-xl"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Sign In
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            {justSignedUp ? (
              <div className="space-y-4 text-center py-6">
                <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-xl font-heading uppercase tracking-wide">
                  Account created
                </h2>
                <p className="text-muted-foreground text-sm">
                  You're all set. Log in with the email and password you just
                  created.
                </p>
                <Button
                  className="w-full h-12 rounded-xl font-bold"
                  onClick={() => {
                    setJustSignedUp(false);
                    setTabValue("login");
                  }}
                >
                  Go to login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSignUp} className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      placeholder="John Doe"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="m@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (pwError) setPwError(null);
                      }}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm">Confirm password</Label>
                    <Input
                      id="signup-confirm"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (pwError) setPwError(null);
                      }}
                      required
                      disabled={loading}
                    />
                  </div>
                  {pwError && (
                    <p className="text-sm text-destructive font-medium">
                      {pwError}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="w-full text-primary-foreground font-bold h-12 rounded-xl"
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Create Account
                </Button>
              </form>
            )}
          </TabsContent>
        </Tabs>

        <PoweredByETL className="pt-2" theme="light" />
      </div>
    </div>
  );
};

export default Auth;
