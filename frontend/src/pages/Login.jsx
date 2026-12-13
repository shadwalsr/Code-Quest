import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import {
  completeNewPassword,
  getIdToken,
  isAuthConfigured,
  login,
} from "../lib/auth.js";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const expired = searchParams.get("expired") === "1";
  const redirectTo = location.state?.from || "/issuer";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState(
    expired ? "Your session expired. Please sign in again." : "",
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getIdToken().then((token) => {
      if (active && token) {
        navigate("/issuer", { replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    if (!isAuthConfigured()) {
      setError(
        "Cognito is not configured (VITE_USER_POOL_ID / VITE_CLIENT_ID).",
      );
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (res.status === "NEW_PASSWORD_REQUIRED") {
        setNeedsNewPassword(true);
      } else {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err.message || "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNewPasswordSubmit(e) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      await completeNewPassword(newPassword);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || "Could not update password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-[#A1A1AA] lg:flex-row">
      <aside className="flex flex-col justify-between gap-8 border-b border-[#27272A] bg-[#111113] px-6 py-8 md:px-12 md:py-12 lg:w-[48%] lg:border-b-0 lg:border-r">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded bg-[#60A5FA] text-[#09090B]">
              <Icon name="verified_user" className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              REAL PAPER
            </span>
          </Link>
        </div>

        <div className="flex max-w-md flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-xs tracking-wider text-[#A1A1AA]">
              ISSUER WORKSPACE
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-[#FAFAFA] md:text-4xl">
              Welcome back.
            </h1>
            <p className="text-base text-[#A1A1AA]">
              Manage, issue, and verify certificates from one secure workspace.
            </p>
          </div>

          <div className="flex items-center gap-3 border-t border-[#27272A] pt-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#27272A] bg-[#18181B] text-[#FAFAFA]">
              <Icon name="lock" className="h-4 w-4" />
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-[#FAFAFA]">
                KMS-Backed Signing
              </span>
              <span className="text-xs text-[#A1A1AA]">
                Server-side cryptographic signing · Publicly verifiable
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#27272A] pt-4">
          <span className="text-xs text-[#A1A1AA]">
            Protected by Amazon Cognito
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#FAFAFA] transition-colors hover:text-[#60A5FA]"
          >
            <span>Public Verification</span>
            <Icon name="arrow_forward" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center bg-[#09090B] px-6 py-10 md:px-12 lg:w-[52%]">
        <div className="w-full max-w-md rounded-xl border border-[#27272A] bg-[#18181B] p-6 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-bold text-[#FAFAFA]">
              {needsNewPassword
                ? "Set your permanent password"
                : "Sign in to Issuer Workspace"}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {needsNewPassword
                ? "Your temporary password was accepted. Choose a new password (8+ chars, uppercase, lowercase, number)."
                : "Enter your approved issuer email and password to continue."}
            </p>
          </div>

          {!needsNewPassword ? (
            <form
              onSubmit={handleSubmit}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-[#FAFAFA]">
                  Email address
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="issuer@organization.org"
                  autoComplete="email"
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-[#FAFAFA]">
                  Password
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] py-2.5 pr-11 pl-3.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 flex h-8 w-8 items-center justify-center rounded text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
                  >
                    <Icon
                      name={showPassword ? "visibility_off" : "visibility"}
                      className="h-4 w-4"
                    />
                  </button>
                </div>
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                loading={submitting}
                className="mt-1 w-full min-h-[44px]"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={handleNewPasswordSubmit}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-[#FAFAFA]">
                  New password
                </span>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-[#FAFAFA]">
                  Confirm new password
                </span>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                loading={submitting}
                className="mt-1 w-full min-h-[44px]"
              >
                {submitting ? "Updating..." : "Save Password & Continue"}
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-[#27272A] pt-4">
            <p className="text-xs text-[#A1A1AA]">
              REAL PAPER issuer accounts are created and approved by
              administrators.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
