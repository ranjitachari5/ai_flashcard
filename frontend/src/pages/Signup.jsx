import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import { Input, FieldLabel } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import ThemeToggle from "../components/ThemeToggle";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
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
      setSuccess("Account created. Redirecting to sign in...");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      setError(err.message || "Failed to create account. Email may be taken.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <div className="flex h-12 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" strokeWidth={1.5} />
          <span className="text-[13px] font-semibold tracking-tight">AI Flashcards</span>
        </div>
        <ThemeToggle />
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-sm p-6">
          <div className="mb-5">
            <h1 className="text-[18px] font-semibold tracking-tight text-text">
              Create account
            </h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Register to create decks and generate flashcards.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 rounded-[var(--radius)] border border-success/30 bg-success-subtle px-3 py-2 text-[12px] text-success">
              {success}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <FieldLabel htmlFor="signup-email">Email</FieldLabel>
              <Input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5"
              />
            </div>

            <div>
              <FieldLabel htmlFor="signup-password">Password</FieldLabel>
              <Input
                id="signup-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1.5"
              />
            </div>

            <div>
              <FieldLabel htmlFor="signup-confirm">Confirm password</FieldLabel>
              <Input
                id="signup-confirm"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1.5"
              />
            </div>

            <Button type="submit" loading={loading} className="w-full">
              {loading ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <p className="mt-5 border-t border-border pt-4 text-center text-[12px] text-text-muted">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
