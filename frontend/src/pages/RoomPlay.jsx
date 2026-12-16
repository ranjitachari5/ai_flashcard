import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { Clock, Check, X, Users, ArrowRight } from "lucide-react";
import { api } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { Leaderboard } from "../components/Leaderboard";
import { Button } from "../components/ui/Button";
import { Input, FieldLabel } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";

const OPTION_LABELS = ["A", "B", "C", "D"];

export default function RoomPlay() {
  const { code } = useParams();
  const storageKey = `room_player_${code?.toUpperCase()}`;

  const [player, setPlayer] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [nameInput, setNameInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localAnswer, setLocalAnswer] = useState(null);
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
        if (data.my_answer) {
          setLocalAnswer(data.my_answer);
        } else {
          setLocalAnswer((prev) =>
            prev && prev._questionIndex === data.current_question_index ? prev : null
          );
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
  }, [room?.status, room?.current_question_index]);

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

  const handleSelectOption = useCallback(
    async (optionIndex) => {
      if (!player || !room?.current_question || localAnswer || submitting || displaySeconds <= 0) {
        return;
      }
      setSubmitting(true);
      setError("");

      try {
        const res = await api.post(`/rooms/${code}/answer`, {
          player_token: player.player_token,
          question_index: room.current_question.index,
          selected_index: optionIndex,
        });
        setLocalAnswer({
          ...res,
          selected_index: optionIndex,
          _questionIndex: room.current_question.index,
        });
      } catch (err) {
        setError(err.message || "Could not submit answer");
      } finally {
        setSubmitting(false);
      }
    },
    [code, displaySeconds, localAnswer, player, room, submitting]
  );

  useEffect(() => {
    if (room?.status !== "active" || !player || localAnswer) return;
    const onKeyDown = (e) => {
      if (["1", "2", "3", "4"].includes(e.key)) {
        handleSelectOption(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [room?.status, player, localAnswer, handleSelectOption]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader left={<Skeleton className="h-4 w-36" />} />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="AI Flashcards"
              className="h-6 w-6 rounded-[4px] object-cover"
            />
            <span className="truncate text-[13px] font-semibold text-text">
              {room?.title || `Room ${code}`}
            </span>
          </div>
        }
        right={
          room && (
            <div className="flex items-center gap-2">
              {player && room.my_score !== null && (
                <Badge tone="accent">{room.my_score.toLocaleString()} pts</Badge>
              )}
              <Badge tone="neutral">{room.code}</Badge>
            </div>
          )
        }
      />

      {room?.status === "active" && (
        <div className="h-0.5 w-full bg-border">
          <div
            className="h-0.5 bg-accent transition-all duration-300"
            style={{
              width: `${
                room.total_questions > 0
                  ? ((room.current_question_index + 1) / room.total_questions) * 100
                  : 0
              }%`,
            }}
          />
        </div>
      )}

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {!room ? null : !player ? (
          <Card className="mx-auto max-w-sm p-6">
            <h1 className="text-[18px] font-semibold text-text">{room.title}</h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Enter your name to join room <span className="font-mono">{room.code}</span>.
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
                  {room.total_questions} questions · {room.time_limit_seconds}s per question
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
        ) : room.status === "active" && room.current_question ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between font-mono text-[12px] tabular-nums">
              <span className="text-text-muted">
                Question {room.current_question_index + 1} / {room.total_questions}
              </span>
              <Badge tone={displaySeconds <= 5 ? "danger" : "accent"}>
                <Clock className="h-3 w-3" strokeWidth={1.5} />
                {displaySeconds}s
              </Badge>
            </div>

            <Card className="p-5 sm:p-6">
              <h2 className="text-[16px] font-medium leading-6 text-text">
                {room.current_question.question}
              </h2>

              <div className="mt-4 space-y-2">
                {room.current_question.options.map((opt, idx) => {
                  const answered = Boolean(localAnswer);
                  const isCorrect = answered && idx === localAnswer.correct_index;
                  const isSelected = answered && idx === localAnswer.selected_index;
                  const timeUp = !answered && displaySeconds <= 0;

                  let style =
                    "border-border bg-bg text-text hover:border-border-strong hover:bg-surface-subtle";
                  if (answered) {
                    if (isCorrect) {
                      style = "border-success/50 bg-success-subtle text-text";
                    } else if (isSelected) {
                      style = "border-danger/50 bg-danger-subtle text-text";
                    } else {
                      style = "border-border bg-bg text-text-muted opacity-60";
                    }
                  } else if (timeUp) {
                    style = "border-border bg-bg text-text-muted opacity-50";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered || submitting || timeUp}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left text-[13px] transition-colors duration-150 disabled:cursor-default ${style}`}
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border border-border bg-surface font-mono text-[11px] font-medium text-text-muted">
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="flex-1 leading-5">{opt}</span>
                      {answered && isCorrect && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={1.5} />
                      )}
                      {answered && isSelected && !isCorrect && (
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.5} />
                      )}
                    </button>
                  );
                })}
              </div>

              {localAnswer ? (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <Badge tone={localAnswer.is_correct ? "success" : "danger"}>
                      {localAnswer.is_correct
                        ? `Correct · +${localAnswer.points_awarded} pts`
                        : "Incorrect · 0 pts"}
                    </Badge>
                    <span className="font-mono text-[11px] text-text-subtle">
                      Waiting for host to advance...
                    </span>
                  </div>
                  <div className="rounded-[var(--radius)] border border-border bg-surface-subtle p-3 text-[12px] leading-5 text-text-muted">
                    {localAnswer.explanation}
                  </div>
                </div>
              ) : displaySeconds <= 0 ? (
                <p className="mt-4 font-mono text-[12px] text-warning">
                  Time&apos;s up — waiting for host to advance...
                </p>
              ) : null}
            </Card>
          </div>
        ) : (
          <div className="space-y-5">
            <Card className="flex items-center justify-between gap-4 p-5">
              <div>
                <h1 className="text-[16px] font-semibold text-text">Quiz finished</h1>
                <p className="mt-0.5 text-[13px] text-text-muted">
                  Final standings for {room.title}
                </p>
              </div>
              {room.my_score !== null && (
                <Badge tone="accent">{room.my_score.toLocaleString()} pts</Badge>
              )}
            </Card>
            <Leaderboard
              entries={room.leaderboard}
              highlightParticipantId={player.participant_id}
            />
          </div>
        )}
      </main>
    </div>
  );
}
