import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Copy,
  Check,
  Play,
  Flag,
  Clock,
  Users,
  Pause,
  Lock,
  Unlock,
  UserX,
  History,
  Bell,
  Wifi,
  WifiOff,
} from "lucide-react";
import { api } from "../api/client";
import { useRoomSocket } from "../hooks/useRoomSocket";
import { AppHeader } from "../components/AppHeader";
import { Leaderboard } from "../components/Leaderboard";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { Skeleton } from "../components/ui/Skeleton";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "../components/ui/Table";

function formatMMSS(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const STATUS_BADGE_TONE = {
  Active: "accent",
  Answered: "success",
  Waiting: "neutral",
  Disconnected: "warning",
  "Warning issued": "warning",
  "Requires host review": "danger",
  Removed: "danger",
};

export default function RoomHost() {
  const { code } = useParams();
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [liveAlerts, setLiveAlerts] = useState([]);

  // Participant removal modal
  const [participantToRemove, setParticipantToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  // Participant activity history modal
  const [historyParticipant, setHistoryParticipant] = useState(null);
  const [historyEvents, setHistoryEvents] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchHostState = useCallback(async () => {
    try {
      const data = await api.get(`/rooms/${code}/host`);
      setRoom(data);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load room");
    } finally {
      setLoading(false);
    }
  }, [code]);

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
    const interval = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [code]);

  const { connected: wsConnected } = useRoomSocket({
    code,
    role: "host",
    enabled: Boolean(code),
    onEvent: (msg) => {
      if (msg.type === "host_alert") {
        setLiveAlerts((prev) => [msg, ...prev].slice(0, 15));
      }
      fetchHostState();
    },
  });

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

  const openHistory = async (participant) => {
    setHistoryParticipant(participant);
    setHistoryLoading(true);
    try {
      const events = await api.get(
        `/rooms/${code}/participants/${participant.participant_id}/activity`
      );
      setHistoryEvents(events);
    } catch (err) {
      setError(err.message || "Failed to load activity history");
    } finally {
      setHistoryLoading(false);
    }
  };

  const confirmRemoveParticipant = async () => {
    if (!participantToRemove) return;
    setRemoving(true);
    try {
      const updated = await api.post(
        `/rooms/${code}/participants/${participantToRemove.participant_id}/remove`
      );
      setRoom(updated);
      setParticipantToRemove(null);
    } catch (err) {
      setError(err.message || "Failed to remove participant");
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader left={<Skeleton className="h-4 w-40" />} />
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 sm:px-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    );
  }

  const alertsToShow =
    liveAlerts.length > 0
      ? liveAlerts
      : (room?.recent_alerts || []).map((a) => ({
          participant_id: a.participant_id,
          participant_name: a.participant_name,
          event_type: a.event_type,
          warning_count: a.warning_count,
          timestamp: a.event_timestamp,
        }));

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
            <div className="flex items-center gap-2">
              <span
                title={wsConnected ? "WebSocket connected" : "Reconnecting"}
                className="inline-flex items-center"
              >
                {wsConnected ? (
                  <Wifi className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                )}
              </span>
              {room.is_locked && <Badge tone="warning">Locked</Badge>}
              <Badge
                tone={
                  room.is_paused
                    ? "warning"
                    : room.status === "active"
                    ? "accent"
                    : room.status === "finished"
                    ? "success"
                    : "neutral"
                }
              >
                {room.is_paused ? "paused" : room.status}
              </Badge>
            </div>
          )
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {room && (
          <>
            {/* Host Control Bar */}
            <Card className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">CODE {room.code}</Badge>
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-text-muted tabular-nums">
                    <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {room.participant_count} joined
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-text-muted tabular-nums">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {room.status === "active"
                      ? `${formatMMSS(room.remaining_seconds)} left`
                      : `${Math.round(room.time_limit_seconds / 60)} min total`}
                  </span>
                  {room.status === "active" && (
                    <span className="font-mono text-[12px] text-text-subtle tabular-nums">
                      · {room.total_answers_locked} locked
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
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

              <div className="flex flex-wrap shrink-0 items-center gap-2">
                {room.status !== "finished" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={actionLoading}
                    onClick={() => handleAction(room.is_locked ? "unlock" : "lock")}
                  >
                    {room.is_locked ? (
                      <>
                        <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Unlock room
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Lock room
                      </>
                    )}
                  </Button>
                )}

                {room.status === "waiting" && (
                  <Button size="sm" loading={actionLoading} onClick={() => handleAction("start")}>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Start quiz
                  </Button>
                )}

                {room.status === "active" && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={actionLoading}
                      onClick={() => handleAction(room.is_paused ? "resume" : "pause")}
                    >
                      {room.is_paused ? (
                        <>
                          <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Pause
                        </>
                      )}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={actionLoading}
                      onClick={() => handleAction("finish")}
                    >
                      <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Finish & score
                    </Button>
                  </>
                )}
              </div>
            </Card>

            {/* Live Activity Monitoring Table */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-text">
                  Live Participant Monitoring
                </h2>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                  <Badge tone="neutral">
                    Fullscreen: {room.settings?.fullscreen_required ? "Required" : "Optional"}
                  </Badge>
                  <Badge tone="neutral">
                    Warn limit: {room.settings?.warning_threshold ?? 3}
                  </Badge>
                </div>
              </div>

              {room.participants?.length > 0 ? (
                <Table>
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Participant</TableHeaderCell>
                      <TableHeaderCell>Status</TableHeaderCell>
                      <TableHeaderCell className="text-right">Locked</TableHeaderCell>
                      <TableHeaderCell className="text-right">FS Exits</TableHeaderCell>
                      <TableHeaderCell className="text-right">Tabs</TableHeaderCell>
                      <TableHeaderCell className="hidden text-right sm:table-cell">Focus</TableHeaderCell>
                      <TableHeaderCell className="hidden text-right md:table-cell">Outside</TableHeaderCell>
                      <TableHeaderCell className="hidden text-right md:table-cell">DC/RC</TableHeaderCell>
                      <TableHeaderCell className="text-right">Warnings</TableHeaderCell>
                      <TableHeaderCell className="w-24 text-right">Actions</TableHeaderCell>
                    </tr>
                  </TableHead>
                  <TableBody>
                    {room.participants.map((p) => (
                      <TableRow key={p.participant_id}>
                        <TableCell className="font-medium text-text">
                          {p.name}
                        </TableCell>
                        <TableCell>
                          <Badge tone={STATUS_BADGE_TONE[p.status_label] || "neutral"}>
                            {p.status_label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-[12px] text-text-muted tabular-nums">
                          {p.locked_count}/{p.total_questions}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[12px] text-text-muted tabular-nums">
                          {p.fullscreen_exit_count}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[12px] text-text-muted tabular-nums">
                          {p.tab_switch_count}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-[12px] text-text-muted tabular-nums sm:table-cell">
                          {p.focus_loss_count}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-[12px] text-text-muted tabular-nums md:table-cell">
                          {(p.outside_time_ms / 1000).toFixed(1)}s
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-[12px] text-text-muted tabular-nums md:table-cell">
                          {p.disconnection_count}/{p.reconnection_count}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            tone={
                              p.warning_count >= (room.settings?.warning_threshold ?? 3)
                                ? "danger"
                                : p.warning_count > 0
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {p.warning_count}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openHistory(p)}
                              title="View activity history"
                              aria-label={`Activity history for ${p.name}`}
                            >
                              <History className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </Button>
                            {!p.is_removed && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setParticipantToRemove(p)}
                                title="Remove participant"
                                aria-label={`Remove ${p.name}`}
                                className="hover:text-danger"
                              >
                                <UserX className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Card className="p-5 text-[13px] text-text-muted">
                  No participants have joined yet. Share the room link above.
                </Card>
              )}
            </section>

            {/* Recent Host Alerts */}
            {alertsToShow.length > 0 && (
              <Card className="p-4">
                <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-text">
                  <Bell className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                  Recent Integrity Alerts
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto text-[12px]">
                  {alertsToShow.map((alert, i) => (
                    <div
                      key={`${alert.participant_id}-${alert.timestamp}-${i}`}
                      className="flex items-center justify-between gap-3 rounded-[4px] border border-border bg-bg px-2.5 py-1.5"
                    >
                      <span className="text-text">
                        <span className="font-medium">{alert.participant_name}</span>{" "}
                        <span className="text-text-muted">triggered</span>{" "}
                        <span className="font-mono text-warning">{alert.event_type}</span>
                      </span>
                      <span className="font-mono text-[11px] text-text-subtle tabular-nums">
                        {new Date(alert.timestamp).toLocaleTimeString()} · W:{alert.warning_count}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Leaderboard */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">
                  {room.status === "finished"
                    ? "Final Leaderboard"
                    : "Leaderboard (scores revealed when finished)"}
                </h2>
              </div>
              <Leaderboard entries={room.leaderboard} />
            </section>
          </>
        )}
      </main>

      {/* Remove Participant Modal */}
      <Modal
        open={Boolean(participantToRemove)}
        onClose={() => !removing && setParticipantToRemove(null)}
        title="Remove participant?"
        description={
          participantToRemove
            ? `Remove "${participantToRemove.name}" from room ${code}? They will be disconnected immediately.`
            : ""
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setParticipantToRemove(null)}
              disabled={removing}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={removing}
              onClick={confirmRemoveParticipant}
            >
              Remove participant
            </Button>
          </>
        }
      />

      {/* Activity History Modal */}
      <Modal
        open={Boolean(historyParticipant)}
        onClose={() => setHistoryParticipant(null)}
        title={historyParticipant ? `Activity History · ${historyParticipant.name}` : "Activity History"}
        description="Chronological server-recorded events for this participant."
        footer={
          <Button variant="secondary" size="sm" onClick={() => setHistoryParticipant(null)}>
            Close
          </Button>
        }
      >
        {historyLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : historyEvents.length === 0 ? (
          <p className="text-[13px] text-text-muted">No recorded events yet.</p>
        ) : (
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-[12px]">
            {historyEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-bg px-2.5 py-1.5"
              >
                <span className="font-mono text-text">{ev.event_type}</span>
                <span className="font-mono text-[11px] text-text-subtle tabular-nums">
                  {ev.event_duration_ms ? `${(ev.event_duration_ms / 1000).toFixed(1)}s · ` : ""}
                  {new Date(ev.event_timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
