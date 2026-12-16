import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, ArrowRight, Check, Circle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { AuthLayout } from "../components/AuthLayout";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");
  const safeRedirect =
    redirectTarget && redirectTarget.startsWith("/") ? redirectTarget : "";

  const hasMinLength = password.length >= 6;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!hasMinLength) {
      setError("Password must be at least 6 characters long");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      await signup(email, password);
      setSuccess("Account created. Redirecting to login...");
      setTimeout(() => {
        navigate(
          safeRedirect
            ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
            : "/login"
        );
      }, 1500);
    } catch (err) {
      setError(err.message || "Failed to create account. Email may be taken.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <h2 className="text-[22px] font-bold tracking-tight text-text">
          Create Account
        </h2>
        <p className="mt-1 text-[13px] text-text-muted">
          Start generating flashcards and quizzes from any PDF
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-4 rounded-[var(--radius)] border border-success/30 bg-success-subtle px-3 py-2 text-[12px] text-success">
          {success}
        </div>
      )}

      <form className="mt-6 space-y-3.5" onSubmit={handleSubmit}>
        <div className="relative">
          <label htmlFor="signup-email" className="sr-only">
            Email Address
          </label>
          <Mail
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
            strokeWidth={1.5}
          />
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="h-10 pl-9"
          />
        </div>

        <div className="relative">
          <label htmlFor="signup-password" className="sr-only">
            Password
          </label>
          <Lock
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
            strokeWidth={1.5}
          />
          <Input
            id="signup-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="h-10 pr-9 pl-9"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-text-subtle transition-colors hover:text-text"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="relative">
          <label htmlFor="signup-confirm" className="sr-only">
            Confirm Password
          </label>
          <Lock
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
            strokeWidth={1.5}
          />
          <Input
            id="signup-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm Password"
            className="h-10 pl-9"
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            {hasMinLength ? (
              <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
            ) : (
              <Circle className="h-3.5 w-3.5 text-text-subtle" strokeWidth={1.5} />
            )}
            <span className={hasMinLength ? "text-text" : "text-text-muted"}>
              6+ chars
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            {passwordsMatch ? (
              <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
            ) : (
              <Circle className="h-3.5 w-3.5 text-text-subtle" strokeWidth={1.5} />
            )}
            <span className={passwordsMatch ? "text-text" : "text-text-muted"}>
              Passwords match
            </span>
          </span>
        </div>

        <Button type="submit" loading={loading} className="mt-1 h-10 w-full">
          {loading ? "Creating account..." : "Sign Up"}
          {!loading && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
        </Button>
      </form>

      <p className="mt-6 text-center text-[12px] text-text-muted">
        Already have an account?{" "}
        <Link
          to={
            safeRedirect
              ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
              : "/login"
          }
          className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Login
        </Link>
      </p>
    </AuthLayout>
  );
}
