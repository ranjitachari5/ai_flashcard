import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Clock,
  Users,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Lock,
  Maximize2,
  AlertTriangle,
  PauseCircle,
  Wifi,
  WifiOff,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useRoomSocket } from "../hooks/useRoomSocket";
import { useExamMonitor } from "../hooks/useExamMonitor";
import { AppHeader } from "../components/AppHeader";
import { Leaderboard } from "../components/Leaderboard";
import { Button } from "../components/ui/Button";
import { Input, FieldLabel } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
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
  const [lockedAnswers, setLockedAnswers] = useState({});
  const [savingIndex, setSavingIndex] = useState(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [locking, setLocking] = useState(false);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const [warningCount, setWarningCount] = useState(0);

  const playerToken = player?.player_token || null;

  const fetchState = useCallback(async () => {
    try {
      const query = playerToken
        ? `?player_token=${encodeURIComponent(playerToken)}`
        : "";
      const data = await api.get(`/rooms/${code}/state${query}`);
      setRoom(data);
      setDisplaySeconds(data.remaining_seconds);
      setWarningCount(data.warning_count || 0);
      if (data.my_answers) {
        setLocalAnswers((prev) => ({ ...prev, ...data.my_answers }));
      }
      if (data.locked_answers) {
        setLockedAnswers(data.locked_answers);
      }
      setError("");
    } catch (err) {
      setError(err.message || "Room not found");
    } finally {
      setLoading(false);
    }
  }, [code, playerToken]);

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
        setWarningCount(data.warning_count || 0);
        if (data.my_answers) {
          setLocalAnswers((prev) => ({ ...prev, ...data.my_answers }));
        }
        if (data.locked_answers) {
          setLockedAnswers(data.locked_answers);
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
    const interval = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [code, playerToken]);

  const { connected: wsConnected, sendMessage: sendWsMessage } = useRoomSocket({
    code,
    role: "player",
    playerToken,
    enabled: Boolean(playerToken && !room?.is_removed),
    onEvent: (msg) => {
      if (msg.type === "removed_by_host") {
        setRoom((prev) => (prev ? { ...prev, is_removed: true } : prev));
      } else {
        fetchState();
      }
    },
  });

  const isQuizActive = Boolean(
    player && room?.status === "active" && !room?.is_paused && !room?.is_removed
  );

  const {
    isFullscreen,
    enterFullscreen,
    warningBanner,
    dismissWarning,
    reportCopyAttempt,
  } = useExamMonitor({
    code,
    playerToken,
    active: isQuizActive,
    settings: room?.settings,
    sendWsMessage,
    onServerCounts: (counts) => {
      if (typeof counts?.warning_count === "number") {
        setWarningCount(counts.warning_count);
      }
    },
  });

  useEffect(() => {
    if (room?.status !== "active" || room?.is_paused) return;
    const ticker = setInterval(() => {
      setDisplaySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(ticker);
  }, [room?.status, room?.is_paused]);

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
    if (
      !player ||
      room?.status !== "active" ||
      room?.is_paused ||
      displaySeconds <= 0 ||
      lockedAnswers[questionIndex]
    ) {
      return;
    }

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

  const handleConfirmLockAnswer = async () => {
    const selected = localAnswers[currentIndex];
    if (selected === undefined || !player) return;

    setLocking(true);
    setError("");

    try {
      const res = await api.post(`/rooms/${code}/answer/confirm`, {
        player_token: player.player_token,
        question_index: currentIndex,
        selected_index: selected,
      });
      setLockedAnswers((prev) => ({
        ...prev,
        [currentIndex]: {
          selected_index: res.selected_index,
          confirmed_at: res.confirmed_at,
          is_correct: res.is_correct,
          correct_index: res.correct_index,
          explanation: res.explanation,
        },
      }));
      setConfirmModalOpen(false);
      fetchState();
    } catch (err) {
      setError(err.message || "Could not lock answer");
      setConfirmModalOpen(false);
    } finally {
      setLocking(false);
    }
  };

  const copyRestricted = Boolean(room?.settings?.copy_restrictions_enabled);

  const handleCopyGuard = (e, actionName) => {
    if (!copyRestricted) return;
    e.preventDefault();
    reportCopyAttempt(actionName);
  };

  const handleKeyDownGuard = (e) => {
    if (!copyRestricted) return;
    if ((e.ctrlKey || e.metaKey) && ["c", "x", "v"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      reportCopyAttempt(`shortcut_${e.key.toLowerCase()}`);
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
  const currentLock = lockedAnswers[currentIndex];
  const currentSelection = currentLock
    ? currentLock.selected_index
    : localAnswers[currentIndex];
  const lockedTotal = Object.keys(lockedAnswers).length;
  const needsFullscreenGate = Boolean(
    player &&
      room?.status === "active" &&
      room?.settings?.fullscreen_required &&
      !isFullscreen &&
      !room?.is_removed
  );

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
              {player && !room.is_removed && (
                <span
                  title={wsConnected ? "Live connection" : "Reconnecting"}
                  className="inline-flex items-center text-text-muted"
                >
                  {wsConnected ? (
                    <Wifi className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                  )}
                </span>
              )}
              {room.status === "active" && (
                <Badge tone={room.is_paused ? "warning" : displaySeconds <= 30 ? "danger" : "accent"}>
                  <Clock className="h-3 w-3" strokeWidth={1.5} />
                  {room.is_paused ? "PAUSED" : formatMMSS(displaySeconds)}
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

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-8">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {warningBanner && room?.status === "active" && !room?.is_removed && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-warning/40 bg-warning-subtle px-3.5 py-2.5 text-[12px] text-text">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} />
              <span>{warningBanner}</span>
              <Badge tone="warning">Warnings: {warningCount}</Badge>
            </div>
            <div className="flex items-center gap-2">
              {room?.settings?.fullscreen_required && !isFullscreen && (
                <Button size="sm" onClick={enterFullscreen}>
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Re-enter Fullscreen
                </Button>
              )}
              <button
                type="button"
                onClick={dismissWarning}
                className="cursor-pointer text-text-muted hover:text-text"
                aria-label="Dismiss warning"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}

        {room?.is_removed ? (
          <Card className="mx-auto max-w-md p-6 text-center">
            <h1 className="text-[16px] font-semibold text-danger">
              Removed from quiz room
            </h1>
            <p className="mt-1.5 text-[13px] text-text-muted">
              The host has removed you from room <span className="font-mono">{room.code}</span>.
            </p>
            <div className="mt-5">
              <Link
                to="/"
                className="inline-flex h-9 items-center rounded-[var(--radius)] bg-accent px-4 text-[13px] font-medium text-accent-fg hover:bg-accent-hover"
              >
                Return to Dashboard
              </Link>
            </div>
          </Card>
        ) : !room ? null : !player ? (
          <Card className="mx-auto max-w-sm p-6">
            <h1 className="text-[18px] font-semibold text-text">{room.title}</h1>
            <p className="mt-1 text-[13px] text-text-muted">
              Confirm your display name to join room{" "}
              <span className="font-mono">{room.code}</span>.
            </p>
            {room.settings?.fullscreen_required && (
              <div className="mt-3 rounded-[var(--radius)] border border-border bg-surface-subtle px-3 py-2 text-[12px] text-text-muted">
                Fullscreen mode is required for this quiz.
              </div>
            )}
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
            <div className="flex flex-wrap items-center justify-between gap-3">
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

            {room.settings?.fullscreen_required && !isFullscreen && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-accent/30 bg-accent-subtle px-3.5 py-2.5 text-[12px]">
                <span className="text-text">
                  This room requires fullscreen mode when the quiz starts.
                </span>
                <Button size="sm" onClick={enterFullscreen}>
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Enter Fullscreen
                </Button>
              </div>
            )}

            {room.participant_statuses?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                {room.participant_statuses.map((p) => (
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
        ) : needsFullscreenGate ? (
          <Card className="mx-auto max-w-md p-6 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-[var(--radius)] bg-accent-subtle text-accent">
              <Maximize2 className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <h1 className="text-[16px] font-semibold text-text">
              Fullscreen Required
            </h1>
            <p className="mt-1.5 text-[13px] text-text-muted">
              The host requires fullscreen mode to view and answer questions in this room.
            </p>
            <Button onClick={enterFullscreen} className="mt-5 w-full">
              <Maximize2 className="h-4 w-4" strokeWidth={1.5} />
              Enter Fullscreen & Start Quiz
            </Button>
          </Card>
        ) : room.status === "active" && currentQuestion ? (
          <div className="space-y-4">
            {room.is_paused && (
              <div className="flex items-center gap-2 rounded-[var(--radius)] border border-warning/40 bg-warning-subtle px-3.5 py-2.5 text-[12px] text-text">
                <PauseCircle className="h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} />
                <span>Quiz is paused by the host. Timer and answer submissions are frozen.</span>
              </div>
            )}

            {/* Question Navigator */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isLocked = Boolean(lockedAnswers[idx]);
                  const isDraft = !isLocked && localAnswers[idx] !== undefined;
                  return (
                    <button
                      key={q.index}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center gap-0.5 rounded-[var(--radius)] border font-mono text-[12px] font-medium tabular-nums transition-colors duration-150 ${
                        isCurrent
                          ? "border-accent bg-accent text-accent-fg"
                          : isLocked
                          ? "border-success/50 bg-success-subtle text-success"
                          : isDraft
                          ? "border-accent/50 bg-accent-subtle text-accent"
                          : "border-border bg-surface text-text-muted hover:border-border-strong hover:text-text"
                      }`}
                      title={isLocked ? "Answer Locked" : isDraft ? "Draft saved" : "Unanswered"}
                    >
                      {isLocked ? <Lock className="h-3 w-3" strokeWidth={1.5} /> : idx + 1}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-[12px] text-text-muted tabular-nums">
                {lockedTotal} / {questions.length} locked
              </span>
            </div>

            <Card
              className={`p-5 sm:p-6 ${copyRestricted ? "select-none" : ""}`}
              onCopy={(e) => handleCopyGuard(e, "copy")}
              onCut={(e) => handleCopyGuard(e, "cut")}
              onPaste={(e) => handleCopyGuard(e, "paste")}
              onContextMenu={(e) => handleCopyGuard(e, "context_menu")}
              onKeyDown={handleKeyDownGuard}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] text-text-subtle tabular-nums">
                <span>
                  Question {currentIndex + 1} of {questions.length}
                </span>
                {currentLock ? (
                  <Badge tone="success">
                    <Lock className="h-3 w-3" strokeWidth={1.5} />
                    Answer Locked
                  </Badge>
                ) : (
                  <span>
                    {savingIndex === currentIndex
                      ? "Saving draft..."
                      : "You can change your answer until you confirm."}
                  </span>
                )}
              </div>

              <h2 className="text-[16px] font-medium leading-6 text-text">
                {currentQuestion.question}
              </h2>

              <div className="mt-4 space-y-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = currentSelection === idx;
                  const isDisabled =
                    Boolean(currentLock) || room.is_paused || displaySeconds <= 0;

                  let optStyle =
                    "border-border bg-bg text-text hover:border-border-strong hover:bg-surface-subtle";
                  if (currentLock) {
                    if (
                      currentLock.is_correct !== null &&
                      currentLock.is_correct !== undefined
                    ) {
                      if (idx === currentLock.correct_index) {
                        optStyle = "border-success/50 bg-success-subtle text-text";
                      } else if (isSelected) {
                        optStyle = "border-danger/50 bg-danger-subtle text-text";
                      } else {
                        optStyle = "border-border bg-bg text-text-muted opacity-60";
                      }
                    } else if (isSelected) {
                      optStyle = "border-accent bg-accent-subtle text-text";
                    } else {
                      optStyle = "border-border bg-bg text-text-muted opacity-60";
                    }
                  } else if (isSelected) {
                    optStyle = "border-accent bg-accent-subtle text-text";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleSelectOption(currentIndex, idx)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left text-[13px] transition-colors duration-150 disabled:cursor-not-allowed ${optStyle}`}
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

              {currentLock ? (
                <div className="mt-4 space-y-2 rounded-[var(--radius)] border border-border bg-surface-subtle p-3 text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-text">
                      <Lock className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                      Your answer has been confirmed and cannot be changed.
                    </span>
                    {currentLock.confirmed_at && (
                      <span className="font-mono text-[11px] text-text-subtle">
                        {new Date(currentLock.confirmed_at).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  {currentLock.explanation && (
                    <p className="text-text-muted">{currentLock.explanation}</p>
                  )}
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-surface-subtle px-3.5 py-2.5">
                  <span className="text-[12px] text-text-muted">
                    {currentSelection !== undefined
                      ? "Selection ready. Confirm to lock permanently."
                      : "Select an option to enable confirmation."}
                  </span>
                  <Button
                    size="sm"
                    disabled={
                      currentSelection === undefined ||
                      room.is_paused ||
                      displaySeconds <= 0
                    }
                    onClick={() => setConfirmModalOpen(true)}
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Confirm Answer
                  </Button>
                </div>
              )}

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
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

            {/* Public participation status (no selected answers shown) */}
            {room.participant_statuses?.length > 0 && (
              <Card className="p-4">
                <div className="mb-2 text-[12px] font-medium text-text-muted">
                  Participants ({room.participant_statuses.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {room.participant_statuses.map((p) => (
                    <Badge
                      key={p.participant_id}
                      tone={p.is_connected ? "neutral" : "warning"}
                    >
                      {p.name} · {p.locked_count}/{room.total_questions}
                      {!p.is_connected ? " (Disconnected)" : ""}
                    </Badge>
                  ))}
                </div>
              </Card>
            )}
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
                            {item.selected_index === null ? "Unconfirmed" : "Incorrect"}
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

      <Modal
        open={confirmModalOpen}
        onClose={() => !locking && setConfirmModalOpen(false)}
        title="Confirm Your Answer?"
        description="Are you sure you want to lock this answer? Once confirmed, you cannot change your answer for this question."
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmModalOpen(false)}
              disabled={locking}
            >
              Go Back
            </Button>
            <Button
              size="sm"
              loading={locking}
              onClick={handleConfirmLockAnswer}
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
              Confirm & Lock Answer
            </Button>
          </>
        }
      />
    </div>
  );
}
