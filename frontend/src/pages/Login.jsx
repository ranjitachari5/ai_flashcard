import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { AuthLayout } from "../components/AuthLayout";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get("redirect");
  const safeRedirect =
    redirectTarget && redirectTarget.startsWith("/") ? redirectTarget : "/";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password, rememberMe);
      navigate(safeRedirect, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="text-center">
        <h2 className="text-[22px] font-bold tracking-tight text-text">
          Welcome Back
        </h2>
        <p className="mt-1 text-[13px] text-text-muted">
          Sign in to continue your learning journey
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      <form className="mt-6 space-y-3.5" onSubmit={handleSubmit}>
        <div className="relative">
          <label htmlFor="login-email" className="sr-only">
            Email Address
          </label>
          <Mail
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
            strokeWidth={1.5}
          />
          <Input
            id="login-email"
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
          <label htmlFor="login-password" className="sr-only">
            Password
          </label>
          <Lock
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
            strokeWidth={1.5}
          />
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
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

        <div className="flex items-center justify-between pt-0.5">
          <label
            htmlFor="remember-me"
            className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-text-muted select-none hover:text-text"
          >
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer rounded-[4px] border border-border accent-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            <span>Remember me</span>
          </label>
        </div>

        <Button type="submit" loading={loading} className="mt-1 h-10 w-full">
          {loading ? "Signing in..." : "Login"}
          {!loading && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
        </Button>
      </form>

      <p className="mt-6 text-center text-[12px] text-text-muted">
        Don&apos;t have an account?{" "}
        <Link
          to={
            redirectTarget
              ? `/signup?redirect=${encodeURIComponent(safeRedirect)}`
              : "/signup"
          }
          className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Sign Up
        </Link>
      </p>
    </AuthLayout>
  );
}
