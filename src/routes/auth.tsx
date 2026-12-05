import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail, User } from "lucide-react";
import { MobileFrame } from "@/components/MobileFrame";
import { TopBar } from "@/components/TopBar";
import { BottomDock } from "@/components/BottomDock";
import { useAuth } from "@/components/AuthProvider";

function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== "string") return "/profile";
  if (!value.startsWith("/") || value.startsWith("//")) return "/profile";
  return value;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } => ({
    returnTo: typeof search.returnTo === "string" ? sanitizeReturnTo(search.returnTo) : undefined,
  }),
  component: AuthPage,
});

type AuthMode = "login" | "register";

function AuthPage() {
  const { returnTo } = Route.useSearch();
  const targetPath = sanitizeReturnTo(returnTo);
  const navigate = useNavigate();
  const { user, profile, isAuthReady, signIn, signUp, signOut } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setConfirmationMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (mode === "register" && trimmedName.length < 2) {
      setErrorMessage("Please enter your display name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }

    setErrorMessage(null);
    setConfirmationMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === "register") {
        const result = await signUp({
          email: trimmedEmail,
          password,
          displayName: trimmedName,
        });
        if (result.needsEmailConfirmation) {
          setConfirmationMessage(
            `Account created for ${trimmedEmail}. Please check your inbox and verify your email before signing in.`,
          );
          setPassword("");
          return;
        }
      } else {
        await signIn({ email: trimmedEmail, password });
      }

      await navigate({ to: targetPath as "/profile" });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Authentication failed. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignOut() {
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signOut();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign out. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <MobileFrame>
      <TopBar />

      <section className="px-6 pt-2 pb-6 animate-reveal">
        <span className="text-[10px] font-mono text-zinc-soft uppercase tracking-widest">
          Atelier Account
        </span>
        <h1 className="font-serif text-4xl italic leading-tight mt-1">
          {user ? "You're signed in." : mode === "login" ? "Welcome back." : "Join Atelier."}
        </h1>
      </section>

      {!isAuthReady ? (
        <section className="px-6 pb-36">
          <div className="glass-card rounded-3xl p-6 text-center text-xs font-mono text-zinc-soft uppercase tracking-widest">
            Checking session…
          </div>
        </section>
      ) : user ? (
        <section className="px-6 pb-36 space-y-4 animate-reveal">
          <div className="glass-card rounded-3xl p-6">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-soft">
              Signed in as
            </p>
            <p className="font-serif text-2xl mt-1">
              {profile?.display_name || user.email || "Atelier Member"}
            </p>
            {user.email && <p className="text-xs font-mono text-zinc-soft mt-1">{user.email}</p>}

            <div className="mt-6 space-y-2.5">
              <Link
                to={targetPath as "/profile"}
                className="w-full glass-ink text-white py-3.5 rounded-full flex items-center justify-center gap-2 text-sm font-medium active:scale-[0.98] transition"
              >
                <span>Continue</span>
                <ArrowRight className="size-4" />
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isSubmitting}
                className="w-full py-3 rounded-full glass-tint text-ink text-xs font-medium active:scale-[0.98] transition disabled:opacity-60"
              >
                {isSubmitting ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="px-6 pb-36 animate-reveal [animation-delay:120ms]">
          <div className="flex gap-2 mb-6">
            <button
              type="button"
              onClick={() => switchMode("login")}
              aria-pressed={mode === "login"}
              className={`flex-1 py-2.5 rounded-full text-xs font-medium transition ${
                mode === "login" ? "glass-ink text-white" : "glass-tint text-ink"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              aria-pressed={mode === "register"}
              className={`flex-1 py-2.5 rounded-full text-xs font-medium transition ${
                mode === "register" ? "glass-ink text-white" : "glass-tint text-ink"
              }`}
            >
              Create Account
            </button>
          </div>

          {confirmationMessage && (
            <div
              role="status"
              className="mb-4 rounded-2xl border border-ink/15 bg-lime/30 px-4 py-3.5 flex items-start gap-2.5 text-xs text-ink"
            >
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{confirmationMessage}</p>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 flex items-start gap-2.5 text-xs text-ink"
            >
              <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="glass-card rounded-3xl p-5 space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
                >
                  Display Name
                </label>
                <div className="flex items-center gap-2.5 rounded-2xl glass px-4 py-3">
                  <User className="size-4 text-zinc-soft shrink-0" />
                  <input
                    id="auth-display-name"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="e.g. Aarav K."
                    disabled={isSubmitting}
                    className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-zinc-soft/70"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
              >
                Email
              </label>
              <div className="flex items-center gap-2.5 rounded-2xl glass px-4 py-3">
                <Mail className="size-4 text-zinc-soft shrink-0" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  disabled={isSubmitting}
                  className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-zinc-soft/70"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[10px] font-mono uppercase tracking-wider text-zinc-soft mb-1.5"
              >
                Password
              </label>
              <div className="flex items-center gap-2.5 rounded-2xl glass px-4 py-3">
                <Lock className="size-4 text-zinc-soft shrink-0" />
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                  disabled={isSubmitting}
                  className="bg-transparent outline-none text-sm flex-1 min-w-0 placeholder:text-zinc-soft/70"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full glass-ink text-white py-3.5 rounded-full flex items-center justify-center gap-2 text-sm font-medium active:scale-[0.98] transition disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? mode === "login"
                    ? "Signing in…"
                    : "Creating account…"
                  : mode === "login"
                    ? "Sign In"
                    : "Create Customer Account"}
              </span>
              {!isSubmitting && <ArrowRight className="size-4" />}
            </button>
          </form>

          <p className="text-[10px] font-mono text-zinc-soft text-center mt-4 uppercase tracking-widest">
            Guest browsing &amp; local drafts stay intact
          </p>
        </section>
      )}

      <BottomDock />
    </MobileFrame>
  );
}
