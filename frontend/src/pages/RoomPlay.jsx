import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Clock,
  Users,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { AppHeader } from "../components/AppHeader";
import { Leaderboard } from "../components/Leaderboard";
import { Button } from "../components/ui/Button";
import { Input, FieldLabel } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";

const OPTION_LABELS = ["A", "B", "C", "D"];

function formatMMSS(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function RoomPlay() {
  const { code } = useParams();
  const { user } = useAuth();
  const storageKey = `room_player_${code?.toUpperCase()}`;

  const [player, setPlayer] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [nameInput, setNameInput] = useState(() =>
    user?.email ? user.email.split("@")[0] : ""
  );
  const [joining, setJoining] = useState(false);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [localAnswers, setLocalAnswers] = useState({});
  const [savingIndex, setSavingIndex] = useState(null);
  const [displaySeconds, setDisplaySeconds] = useState(0);

  const playerToken = player?.player_token || null;

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const query = playerToken
          ? `?player_token=${encodeURIComponent(playerToken)}`
          : "";
        const data = await api.get(`/rooms/${code}/state${query}`);
        if (!active) return;
        setRoom(data);
        setDisplaySeconds(data.remaining_seconds);
        if (data.my_answers) {
          setLocalAnswers((prev) => ({ ...data.my_answers, ...prev }));
        }
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message || "Room not found");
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
  }, [code, playerToken]);

  useEffect(() => {
    if (room?.status !== "active") return;
    const ticker = setInterval(() => {
      setDisplaySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(ticker);
  }, [room?.status]);

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setJoining(true);
    setError("");

    try {
      const joined = await api.post(`/rooms/${code}/join`, {
        name: nameInput.trim(),
      });
      sessionStorage.setItem(storageKey, JSON.stringify(joined));
      setPlayer(joined);
    } catch (err) {
      setError(err.message || "Failed to join room");
    } finally {
      setJoining(false);
    }
  };

  const handleSelectOption = async (questionIndex, optionIndex) => {
    if (!player || room?.status !== "active" || displaySeconds <= 0) return;

    setLocalAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }));
    setSavingIndex(questionIndex);
    setError("");

    try {
      await api.post(`/rooms/${code}/answer`, {
        player_token: player.player_token,
        question_index: questionIndex,
        selected_index: optionIndex,
      });
    } catch (err) {
      setError(err.message || "Could not save answer");
    } finally {
      setSavingIndex(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader left={<Skeleton className="h-4 w-36" />} />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    );
  }

  const questions = room?.questions || [];
  const currentQuestion = questions[currentIndex];
  const answeredTotal = Object.keys(localAnswers).length;

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <div className="flex items-center gap-2.5">
            <Link to="/" className="shrink-0">
              <img
                src="/logo.jpg"
                alt="AI Flashcards"
                className="h-6 w-6 rounded-[4px] object-cover"
              />
            </Link>
            <span className="truncate text-[13px] font-semibold text-text">
              {room?.title || `Room ${code}`}
            </span>
          </div>
        }
        right={
          room && (
            <div className="flex items-center gap-2">
              {room.status === "active" && (
                <Badge tone={displaySeconds <= 30 ? "danger" : "accent"}>
                  <Clock className="h-3 w-3" strokeWidth={1.5} />
                  {formatMMSS(displaySeconds)}
                </Badge>
              )}
              {room.status === "finished" && room.my_score !== null && (
                <Badge tone="accent">{room.my_score.toLocaleString()} pts</Badge>
              )}
              <Badge tone="neutral">{room.code}</Badge>
            </div>
          )
        }
      />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {!room ? null : !player ? (
          <Card className="mx-auto max-w-sm p-6">
            <h1 className="text-[18px] font-semibold text-text">{room.title}</h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Confirm your display name to join room{" "}
              <span className="font-mono">{room.code}</span>.
            </p>
            <form onSubmit={handleJoin} className="mt-5 space-y-4">
              <div>
                <FieldLabel htmlFor="player-name">Display name</FieldLabel>
                <Input
                  id="player-name"
                  required
                  maxLength={60}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your name"
                  className="mt-1.5"
                />
              </div>
              <Button type="submit" loading={joining} className="w-full">
                {joining ? "Joining..." : "Join room"}
                {!joining && <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
              </Button>
            </form>
          </Card>
        ) : room.status === "waiting" ? (
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[16px] font-semibold text-text">
                  Waiting for host to start
                </h1>
                <p className="mt-1 text-[13px] text-text-muted">
                  Joined as <span className="font-medium text-text">{player.name}</span> ·{" "}
                  {room.total_questions} questions ·{" "}
                  {Math.round(room.time_limit_seconds / 60)} min total
                </p>
              </div>
              <Badge tone="neutral">
                <Users className="h-3 w-3" strokeWidth={1.5} />
                {room.participant_count}
              </Badge>
            </div>

            {room.leaderboard.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                {room.leaderboard.map((p) => (
                  <Badge
                    key={p.participant_id}
                    tone={p.participant_id === player.participant_id ? "accent" : "neutral"}
                  >
                    {p.name}
                  </Badge>
                ))}
              </div>
            )}
          </Card>
        ) : room.status === "active" && currentQuestion ? (
          <div className="space-y-4">
            {/* Question Navigator */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = localAnswers[idx] !== undefined;
                  return (
                    <button
                      key={q.index}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-8 w-8 cursor-pointer rounded-[var(--radius)] border font-mono text-[12px] font-medium tabular-nums transition-colors duration-150 ${
                        isCurrent
                          ? "border-accent bg-accent text-accent-fg"
                          : isAnswered
                          ? "border-accent/50 bg-accent-subtle text-accent"
                          : "border-border bg-surface text-text-muted hover:border-border-strong hover:text-text"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-[12px] text-text-muted tabular-nums">
                {answeredTotal} / {questions.length} answered
              </span>
            </div>

            <Card className="p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between font-mono text-[12px] text-text-subtle tabular-nums">
                <span>
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <span>
                  {savingIndex === currentIndex
                    ? "Saving..."
                    : localAnswers[currentIndex] !== undefined
                    ? "Saved · click another option to change"
                    : "Select an answer"}
                </span>
              </div>

              <h2 className="text-[16px] font-medium leading-6 text-text">
                {currentQuestion.question}
              </h2>

              <div className="mt-4 space-y-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = localAnswers[currentIndex] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={displaySeconds <= 0}
                      onClick={() => handleSelectOption(currentIndex, idx)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left text-[13px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? "border-accent bg-accent-subtle text-text"
                          : "border-border bg-bg text-text hover:border-border-strong hover:bg-surface-subtle"
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border font-mono text-[11px] font-medium ${
                          isSelected
                            ? "border-accent bg-accent text-accent-fg"
                            : "border-border bg-surface text-text-muted"
                        }`}
                      >
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="flex-1 leading-5">{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIndex >= questions.length - 1}
                  onClick={() =>
                    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
                  }
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </div>
            </Card>
          </div>
        ) : (
          <div className="space-y-6">
            <Card className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-[16px] font-semibold text-text">Quiz finished</h1>
                <p className="mt-0.5 text-[13px] text-text-muted">
                  Final standings and answer review for {room.title}
                </p>
              </div>
              {room.my_score !== null && (
                <Badge tone="accent">{room.my_score.toLocaleString()} pts</Badge>
              )}
            </Card>

            <section>
              <h2 className="mb-3 text-[14px] font-semibold text-text">Leaderboard</h2>
              <Leaderboard
                entries={room.leaderboard}
                highlightParticipantId={player.participant_id}
              />
            </section>

            {room.review?.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-[14px] font-semibold text-text">Answer review</h2>
                {room.review.map((item) => (
                  <Card key={item.index} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[13px] font-medium text-text">
                        <span className="mr-2 font-mono text-text-subtle tabular-nums">
                          {item.index + 1}.
                        </span>
                        {item.question}
                      </p>
                      <Badge tone={item.is_correct ? "success" : "danger"}>
                        {item.is_correct ? (
                          <>
                            <Check className="h-3 w-3" strokeWidth={1.5} />
                            Correct
                          </>
                        ) : (
                          <>
                            <X className="h-3 w-3" strokeWidth={1.5} />
                            {item.selected_index === null ? "Unanswered" : "Incorrect"}
                          </>
                        )}
                      </Badge>
                    </div>
                    <div className="mt-2 space-y-1 text-[12px]">
                      {!item.is_correct && item.selected_index !== null && (
                        <p className="text-danger">
                          Your answer: {item.options[item.selected_index]}
                        </p>
                      )}
                      <p className="text-success">
                        Correct answer: {item.options[item.correct_index]}
                      </p>
                      <p className="pt-1 text-text-muted">{item.explanation}</p>
                    </div>
                  </Card>
                ))}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
