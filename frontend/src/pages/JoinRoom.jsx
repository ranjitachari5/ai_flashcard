import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Hash, User } from "lucide-react";
import { api } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { Card } from "../components/ui/Card";
import { Input, FieldLabel } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

export default function JoinRoom() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleJoin = async (e) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();

    if (cleanCode.length < 4) {
      setError("Enter a valid room code.");
      return;
    }
    if (!cleanName) {
      setError("Enter your display name.");
      return;
    }

    setJoining(true);
    setError("");

    try {
      const joined = await api.post(`/rooms/${cleanCode}/join`, {
        name: cleanName,
      });
      sessionStorage.setItem(`room_player_${cleanCode}`, JSON.stringify(joined));
      navigate(`/room/${cleanCode}`);
    } catch (err) {
      setError(err.message || "Could not join room. Check the code and try again.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/logo.jpg"
              alt="AI Flashcards"
              className="h-6 w-6 rounded-[4px] object-cover"
            />
            <span className="text-[13px] font-semibold tracking-tight text-text">
              AI Flashcards
            </span>
          </Link>
        }
        right={
          <Link
            to="/login"
            className="inline-flex h-8 items-center rounded-[var(--radius)] px-2.5 text-[12px] font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text"
          >
            Host login
          </Link>
        }
      />

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-sm p-6">
          <div className="mb-5">
            <h1 className="text-[18px] font-semibold tracking-tight text-text">
              Join a quiz room
            </h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Enter the room code shared by your host.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <FieldLabel htmlFor="join-code">Room code</FieldLabel>
              <div className="relative mt-1.5">
                <Hash
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
                  strokeWidth={1.5}
                />
                <Input
                  id="join-code"
                  type="text"
                  required
                  maxLength={12}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="A7K9M2"
                  className="pl-9 font-mono uppercase tracking-wider"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="join-name">Display name</FieldLabel>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-subtle"
                  strokeWidth={1.5}
                />
                <Input
                  id="join-name"
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="pl-9"
                />
              </div>
            </div>

            <Button type="submit" loading={joining} className="w-full">
              {joining ? "Joining..." : "Join room"}
              {!joining && <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
            </Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
