import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Copy,
  Check,
  Play,
  ChevronRight,
  Flag,
  Clock,
  Users,
} from "lucide-react";
import { api } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { Leaderboard } from "../components/Leaderboard";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";

const OPTION_LABELS = ["A", "B", "C", "D"];

export default function RoomHost() {
  const { code } = useParams();
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const data = await api.get(`/rooms/${code}/host`);
        if (!active) return;
        setRoom(data);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message || "Failed to load room");
      } finally {
        if (active) setLoading(false);
      }
    }
    poll();
    const interval = setInterval(poll, 1500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [code]);

  const shareUrl = `${window.location.origin}/room/${code}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleAction = async (endpoint) => {
    setActionLoading(true);
    setError("");
    try {
      const updated = await api.post(`/rooms/${code}/${endpoint}`);
      setRoom(updated);
    } catch (err) {
      setError(err.message || "Action failed");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader left={<Skeleton className="h-4 w-40" />} />
        <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-6 sm:px-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <>
            <Link
              to="/rooms"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-muted transition-colors hover:text-text"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Rooms</span>
            </Link>
            <span className="h-3.5 w-px bg-border" />
            <h1 className="truncate text-[13px] font-semibold text-text">
              {room?.title || code}
            </h1>
          </>
        }
        right={
          room && (
            <Badge tone={room.status === "active" ? "accent" : room.status === "finished" ? "success" : "neutral"}>
              {room.status}
            </Badge>
          )
        }
      />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {room && (
          <>
            {/* Share & Host Control Bar */}
            <Card className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">CODE {room.code}</Badge>
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-text-muted tabular-nums">
                    <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {room.participant_count} joined
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-text-muted tabular-nums">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {room.time_limit_seconds}s / question
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <code className="truncate rounded-[4px] border border-border bg-bg px-2 py-1 font-mono text-[12px] text-text-muted">
                    {shareUrl}
                  </code>
                  <Button variant="secondary" size="sm" onClick={handleCopyLink}>
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Copy link
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {room.status === "waiting" && (
                  <Button
                    loading={actionLoading}
                    onClick={() => handleAction("start")}
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Start quiz
                  </Button>
                )}
                {room.status === "active" && (
                  <>
                    <Button
                      variant="secondary"
                      loading={actionLoading}
                      onClick={() => handleAction("finish")}
                    >
                      <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Finish
                    </Button>
                    <Button
                      loading={actionLoading}
                      onClick={() => handleAction("next")}
                    >
                      {room.current_question_index + 1 >= room.total_questions
                        ? "Finish quiz"
                        : "Next question"}
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                  </>
                )}
              </div>
            </Card>

            {/* Active Question Monitor */}
            {room.status === "active" && room.current_question && (
              <Card className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] tabular-nums">
                  <span className="text-text-muted">
                    Question {room.current_question_index + 1} / {room.total_questions}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-text-muted">
                      {room.answered_count} / {room.participant_count} answered
                    </span>
                    <Badge tone={room.remaining_seconds <= 5 ? "danger" : "accent"}>
                      {room.remaining_seconds}s left
                    </Badge>
                  </div>
                </div>

                <h2 className="text-[15px] font-medium text-text">
                  {room.current_question.question}
                </h2>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {room.current_question.options.map((opt, idx) => {
                    const isAnswer = idx === room.correct_index;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center gap-2.5 rounded-[var(--radius)] border px-3 py-2 text-[12px] ${
                          isAnswer
                            ? "border-success/50 bg-success-subtle text-text"
                            : "border-border bg-bg text-text-muted"
                        }`}
                      >
                        <span className="font-mono text-[11px] font-semibold">
                          {OPTION_LABELS[idx]}
                        </span>
                        <span className="flex-1">{opt}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Live Leaderboard */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">
                  {room.status === "finished" ? "Final Leaderboard" : "Live Leaderboard"}
                </h2>
                <span className="font-mono text-[11px] text-text-subtle">
                  Auto-updates every 1.5s
                </span>
              </div>
              <Leaderboard entries={room.leaderboard} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
