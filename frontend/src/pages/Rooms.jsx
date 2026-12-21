import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Radio,
  Copy,
  Check,
  Trash2,
  ArrowRight,
  Upload,
  FileText,
  X,
  Plus,
  Shield,
} from "lucide-react";
import { api } from "../api/client";
import { extractTextFromPdf } from "../utils/pdf";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/ui/Button";
import { Input, Textarea, FieldLabel } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "../components/ui/Table";
import { Tabs } from "../components/ui/Tabs";
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";

const MAX_SOURCE_CHARS = 24000;

const STATUS_TONES = {
  waiting: "neutral",
  active: "accent",
  finished: "success",
};

export default function Rooms() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState(null);
  const [joinCode, setJoinCode] = useState("");
  const [roomToDelete, setRoomToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Create room form state
  const [title, setTitle] = useState("");
  const [inputMode, setInputMode] = useState("pdf");
  const [sourceText, setSourceText] = useState("");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [timeLimit, setTimeLimit] = useState(600);
  const [pdfMeta, setPdfMeta] = useState(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showSecurity, setShowSecurity] = useState(false);
  const [settings, setSettings] = useState({
    fullscreen_required: false,
    tab_monitoring_enabled: true,
    focus_monitoring_enabled: true,
    copy_restrictions_enabled: true,
    warning_threshold: 3,
    notify_host_on_warning: true,
    answer_reveal_mode: "end_of_quiz",
    randomize_questions: true,
    randomize_options: true,
    enable_question_variants: false,
  });

  useEffect(() => {
    async function fetchRooms() {
      try {
        const data = await api.get("/rooms");
        setRooms(data);
      } catch (err) {
        setError(err.message || "Failed to load quiz rooms");
      } finally {
        setLoading(false);
      }
    }
    fetchRooms();
  }, []);

  const handlePdfFile = async (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a valid PDF file.");
      return;
    }

    setExtractingPdf(true);
    setError("");

    try {
      const { text, pageCount } = await extractTextFromPdf(file);
      const truncated = text.length > MAX_SOURCE_CHARS;
      setSourceText(truncated ? text.slice(0, MAX_SOURCE_CHARS) : text);
      setPdfMeta({ name: file.name, pageCount, truncated });
      if (!title.trim()) {
        setTitle(file.name.replace(/\.pdf$/i, ""));
      }
    } catch (err) {
      setError(err.message || "Failed to read PDF file.");
      setPdfMeta(null);
    } finally {
      setExtractingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clearPdf = () => {
    setPdfMeta(null);
    setSourceText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Enter a room title.");
      return;
    }
    if (!sourceText.trim() || sourceText.trim().length < 10) {
      setError("Upload a PDF or paste at least 10 characters of source text.");
      return;
    }
    if (sourceText.length > MAX_SOURCE_CHARS) {
      setError(`Room source text must be ${MAX_SOURCE_CHARS.toLocaleString()} characters or fewer.`);
      return;
    }

    setCreating(true);
    setError("");

    try {
      const created = await api.post("/rooms", {
        title: title.trim(),
        text: sourceText.trim(),
        count: parseInt(count, 10),
        difficulty,
        time_limit_seconds: parseInt(timeLimit, 10),
        settings,
      });
      setRooms((prev) => [created, ...prev]);
      navigate(`/rooms/${created.code}/host`);
    } catch (err) {
      setError(err.message || "Failed to create quiz room.");
    } finally {
      setCreating(false);
    }
  };

  const copyShareLink = async (code) => {
    const url = `${window.location.origin}/room/${code}`;
    await navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const confirmDeleteRoom = async () => {
    if (!roomToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/rooms/${roomToDelete.code}`);
      setRooms((prev) => prev.filter((r) => r.code !== roomToDelete.code));
      setRoomToDelete(null);
    } catch (err) {
      setError(err.message || "Failed to delete room");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-muted transition-colors duration-150 hover:text-text"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Decks</span>
            </Link>
            <span className="h-3.5 w-px bg-border" />
            <h1 className="truncate text-[13px] font-semibold text-text">
              Quiz rooms
            </h1>
          </>
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Create Room */}
          <div className="lg:col-span-5">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-text">Host a new room</h2>
                <Tabs
                  activeTab={inputMode}
                  onChange={setInputMode}
                  tabs={[
                    { id: "pdf", label: "PDF", icon: Upload },
                    { id: "text", label: "Text", icon: FileText },
                  ]}
                />
              </div>

              <form onSubmit={handleCreateRoom} className="mt-4 space-y-3.5">
                <div>
                  <FieldLabel htmlFor="room-title">Room title</FieldLabel>
                  <Input
                    id="room-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Week 4 Algorithms Quiz"
                    disabled={creating}
                    className="mt-1.5"
                  />
                </div>

                {inputMode === "pdf" && (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => handlePdfFile(e.target.files?.[0])}
                      className="hidden"
                      disabled={creating || extractingPdf}
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        !creating && !extractingPdf && fileInputRef.current?.click()
                      }
                      onKeyDown={(e) => {
                        if (
                          (e.key === "Enter" || e.key === " ") &&
                          !creating &&
                          !extractingPdf
                        ) {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        handlePdfFile(e.dataTransfer.files?.[0]);
                      }}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius)] border border-dashed px-4 py-4 text-center transition-colors duration-150 ${
                        isDragging
                          ? "border-accent bg-accent-subtle"
                          : "border-border-strong bg-bg hover:border-accent"
                      }`}
                    >
                      <Upload className="mb-1.5 h-4 w-4 text-accent" strokeWidth={1.5} />
                      <span className="text-[12px] font-medium text-text">
                        {extractingPdf ? "Extracting PDF..." : "Choose or drop a PDF"}
                      </span>
                    </div>

                    {pdfMeta && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-surface-subtle px-2.5 py-1.5 text-[12px]">
                        <span className="truncate font-medium text-text">
                          {pdfMeta.name} ({pdfMeta.pageCount}p)
                        </span>
                        <button
                          type="button"
                          onClick={clearPdf}
                          className="cursor-pointer text-text-muted hover:text-text"
                          aria-label="Clear PDF"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <FieldLabel htmlFor="room-source">
                    {inputMode === "pdf" ? "Extracted text" : "Source text"}
                  </FieldLabel>
                  <Textarea
                    id="room-source"
                    required
                    rows={4}
                    maxLength={MAX_SOURCE_CHARS}
                    value={sourceText}
                    onChange={(e) =>
                      setSourceText(e.target.value.slice(0, MAX_SOURCE_CHARS))
                    }
                    disabled={creating || extractingPdf}
                    placeholder="Paste notes or upload a PDF above..."
                    className="mt-1.5"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <FieldLabel htmlFor="room-count">Questions</FieldLabel>
                    <Select
                      id="room-count"
                      value={count}
                      onChange={(e) => setCount(e.target.value)}
                      disabled={creating}
                      className="mt-1.5"
                    >
                      {[5, 10, 15, 20].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="room-difficulty">Difficulty</FieldLabel>
                    <Select
                      id="room-difficulty"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      disabled={creating}
                      className="mt-1.5"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="room-timer">Duration</FieldLabel>
                    <Select
                      id="room-timer"
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(e.target.value)}
                      disabled={creating}
                      className="mt-1.5"
                    >
                      {[
                        { sec: 300, label: "5 min" },
                        { sec: 600, label: "10 min" },
                        { sec: 900, label: "15 min" },
                        { sec: 1200, label: "20 min" },
                        { sec: 1800, label: "30 min" },
                        { sec: 3600, label: "60 min" },
                      ].map((opt) => (
                        <option key={opt.sec} value={opt.sec}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setShowSecurity((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between text-[12px] font-medium text-text-muted hover:text-text"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
                      Anti-cheat & fair-play settings
                    </span>
                    <span className="font-mono text-[11px]">{showSecurity ? "Hide" : "Configure"}</span>
                  </button>

                  {showSecurity && (
                    <div className="mt-3 space-y-2.5 rounded-[var(--radius)] border border-border bg-bg p-3 text-[12px]">
                      {[
                        { key: "fullscreen_required", label: "Mandatory fullscreen mode" },
                        { key: "tab_monitoring_enabled", label: "Tab-switch monitoring" },
                        { key: "focus_monitoring_enabled", label: "Window-focus monitoring" },
                        { key: "copy_restrictions_enabled", label: "Copy/paste restrictions" },
                        { key: "randomize_questions", label: "Randomize question order" },
                        { key: "randomize_options", label: "Randomize answer options" },
                        { key: "enable_question_variants", label: "AI equivalent question variants per player" },
                      ].map((item) => (
                        <label key={item.key} className="flex cursor-pointer items-center justify-between gap-2">
                          <span className="text-text-muted">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={settings[item.key]}
                            onChange={(e) =>
                              setSettings((prev) => ({ ...prev, [item.key]: e.target.checked }))
                            }
                            className="h-3.5 w-3.5 cursor-pointer accent-[var(--accent)]"
                          />
                        </label>
                      ))}

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <FieldLabel htmlFor="room-reveal">Answer reveal</FieldLabel>
                          <Select
                            id="room-reveal"
                            value={settings.answer_reveal_mode}
                            onChange={(e) =>
                              setSettings((prev) => ({ ...prev, answer_reveal_mode: e.target.value }))
                            }
                            className="mt-1"
                          >
                            <option value="end_of_quiz">At end of quiz</option>
                            <option value="after_confirm">After answer lock</option>
                          </Select>
                        </div>
                        <div>
                          <FieldLabel htmlFor="room-warn-limit">Warning threshold</FieldLabel>
                          <Select
                            id="room-warn-limit"
                            value={settings.warning_threshold}
                            onChange={(e) =>
                              setSettings((prev) => ({
                                ...prev,
                                warning_threshold: parseInt(e.target.value, 10),
                              }))
                            }
                            className="mt-1"
                          >
                            {[1, 2, 3, 5, 10].map((n) => (
                              <option key={n} value={n}>
                                {n} warnings
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  loading={creating}
                  disabled={extractingPdf}
                  className="w-full"
                >
                  {!creating && <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  {creating ? "Generating room..." : "Create quiz room"}
                </Button>
              </form>
            </Card>
          </div>

          {/* RIGHT: Join with code + Host's Rooms Table */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = joinCode.trim().toUpperCase();
                  if (clean) navigate(`/room/${clean}`);
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <div className="flex-1">
                  <label htmlFor="quick-join-code" className="sr-only">
                    Join with room code
                  </label>
                  <Input
                    id="quick-join-code"
                    type="text"
                    maxLength={12}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter room code to join (e.g. A7K9M2)"
                    className="font-mono uppercase tracking-wider"
                  />
                </div>
                <Button type="submit" variant="secondary" className="shrink-0">
                  Join room
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </form>
            </Card>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">Your rooms</h2>
                <Badge>{rooms.length}</Badge>
              </div>

            {loading ? (
              <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-10 w-full" />
                ))}
              </div>
            ) : rooms.length === 0 ? (
              <EmptyState
                icon={Radio}
                title="No quiz rooms yet"
                description="Create a room on the left to get a shareable link and live leaderboard."
              />
            ) : (
              <Table>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Room</TableHeaderCell>
                    <TableHeaderCell className="w-24">Status</TableHeaderCell>
                    <TableHeaderCell className="hidden w-20 text-right sm:table-cell">Players</TableHeaderCell>
                    <TableHeaderCell className="w-36 text-right">Actions</TableHeaderCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {rooms.map((room) => (
                    <TableRow key={room.id}>
                      <TableCell>
                        <Link
                          to={`/rooms/${room.code}/host`}
                          className="font-medium text-text hover:text-accent"
                        >
                          {room.title}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-text-subtle tabular-nums">
                          <span>{room.code}</span>
                          <span>·</span>
                          <span>{room.total_questions}q</span>
                          <span>·</span>
                          <span>{Math.round(room.time_limit_seconds / 60)}m</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge tone={STATUS_TONES[room.status] || "neutral"}>
                          {room.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden text-right font-mono text-[12px] text-text-muted tabular-nums sm:table-cell">
                        {room.participant_count}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => copyShareLink(room.code)}
                            title="Copy player invite link"
                            aria-label={`Copy link for ${room.title}`}
                          >
                            {copiedCode === room.code ? (
                              <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                            ) : (
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                          </Button>
                          <Link
                            to={`/rooms/${room.code}/host`}
                            className="inline-flex h-8 items-center gap-1 rounded-[var(--radius)] px-2 text-[12px] font-medium text-accent hover:bg-accent-subtle"
                          >
                            Host
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setRoomToDelete(room)}
                            aria-label={`Delete ${room.title}`}
                            className="hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            </div>
          </div>
        </div>
      </main>

      <Modal
        open={Boolean(roomToDelete)}
        onClose={() => !deleting && setRoomToDelete(null)}
        title="Delete room"
        description={
          roomToDelete
            ? `Delete "${roomToDelete.title}" (${roomToDelete.code}) and all participant scores?`
            : ""
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRoomToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={confirmDeleteRoom}
            >
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}
