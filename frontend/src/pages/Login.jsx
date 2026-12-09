import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/Card";
import { Input, FieldLabel } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import ThemeToggle from "../components/ThemeToggle";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message || "Invalid email or password");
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
              Sign in
            </h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Enter your credentials to access your decks.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <FieldLabel htmlFor="login-email">Email</FieldLabel>
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5"
              />
            </div>

            <div>
              <FieldLabel htmlFor="login-password">Password</FieldLabel>
              <Input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1.5"
              />
            </div>

            <Button type="submit" loading={loading} className="w-full">
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="mt-5 border-t border-border pt-4 text-center text-[12px] text-text-muted">
            No account?{" "}
            <Link
              to="/signup"
              className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Create one
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
