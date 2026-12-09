import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Play,
  Plus,
  Trash2,
  FileText,
  Upload,
  Sparkles,
  X,
  BookOpen,
} from "lucide-react";
import { api } from "../api/client";
import { extractTextFromPdf } from "../utils/pdf";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/ui/Button";
import { Textarea, FieldLabel } from "../components/ui/Input";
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

export default function DeckDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [deck, setDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Manual card state
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [addingCard, setAddingCard] = useState(false);

  // Delete modal state
  const [cardToDelete, setCardToDelete] = useState(null);
  const [deletingCard, setDeletingCard] = useState(false);

  // AI Generation + PDF state
  const [inputMode, setInputMode] = useState("text");
  const [sourceText, setSourceText] = useState("");
  const [cardCount, setCardCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [genSuccess, setGenSuccess] = useState("");
  const [pdfMeta, setPdfMeta] = useState(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    async function fetchDeckAndCards() {
      try {
        const deckData = await api.get(`/decks/${id}`);
        setDeck(deckData);

        const cardsData = await api.get(`/decks/${id}/flashcards`);
        setCards(cardsData);
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to load deck data");
        setTimeout(() => navigate("/"), 3000);
      } finally {
        setLoading(false);
      }
    }
    fetchDeckAndCards();
  }, [id, navigate]);

  const handleAddCard = async (e) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setAddingCard(true);
    setError("");

    try {
      const createdCard = await api.post(`/decks/${id}/flashcards`, {
        question: question.trim(),
        answer: answer.trim(),
      });
      setCards((prev) => [...prev, createdCard]);
      setQuestion("");
      setAnswer("");
    } catch (err) {
      setError(err.message || "Failed to add flashcard");
    } finally {
      setAddingCard(false);
    }
  };

  const handlePdfFile = async (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a valid PDF file.");
      return;
    }

    setExtractingPdf(true);
    setError("");
    setGenSuccess("");

    try {
      const { text, pageCount } = await extractTextFromPdf(file);
      const truncated = text.length > MAX_SOURCE_CHARS;
      const finalText = truncated ? text.slice(0, MAX_SOURCE_CHARS) : text;

      setSourceText(finalText);
      setPdfMeta({
        name: file.name,
        pageCount,
        truncated,
      });
    } catch (err) {
      setError(err.message || "Failed to read PDF file.");
      setPdfMeta(null);
    } finally {
      setExtractingPdf(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const clearPdf = () => {
    setPdfMeta(null);
    setSourceText("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleGenerateCards = async (e) => {
    e.preventDefault();
    if (!sourceText.trim() || sourceText.trim().length < 10) {
      setError("Provide at least 10 characters of source text or upload a PDF.");
      return;
    }
    setGenerating(true);
    setGenSuccess("");
    setError("");

    try {
      const generatedCards = await api.post(`/decks/${id}/generate`, {
        text: sourceText.trim(),
        count: parseInt(cardCount, 10),
      });
      setCards((prev) => [...prev, ...generatedCards]);
      setSourceText("");
      setPdfMeta(null);
      setGenSuccess(`Generated ${generatedCards.length} flashcards.`);
    } catch (err) {
      setError(err.message || "AI generation failed. Please check your API key or try again.");
    } finally {
      setGenerating(false);
    }
  };

  const confirmDeleteCard = async () => {
    if (!cardToDelete) return;
    setDeletingCard(true);

    try {
      await api.delete(`/flashcards/${cardToDelete.id}`);
      setCards((prev) => prev.filter((c) => c.id !== cardToDelete.id));
      setCardToDelete(null);
    } catch (err) {
      setError(err.message || "Failed to delete card");
    } finally {
      setDeletingCard(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader
          left={<Skeleton className="h-4 w-40" />}
          right={<Skeleton className="h-8 w-24" />}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
            <Skeleton className="h-80 w-full" />
          </div>
        </main>
      </div>
    );
  }

  if (error && !deck) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center text-text">
        <Card className="w-full max-w-sm p-6">
          <h2 className="text-[14px] font-semibold">Unable to load deck</h2>
          <p className="mt-1 text-[13px] text-danger">{error}</p>
          <p className="mt-3 text-[12px] text-text-muted">Redirecting to decks...</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-muted transition-colors duration-150 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Decks</span>
            </Link>
            <span className="h-3.5 w-px bg-border" />
            <h1 className="truncate text-[13px] font-semibold text-text">
              {deck?.title}
            </h1>
          </>
        }
        right={
          cards.length > 0 ? (
            <Link
              to={`/decks/${id}/study`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius)] bg-accent px-3 text-[12px] font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="tabular-nums">Study ({cards.length})</span>
            </Link>
          ) : (
            <Button variant="secondary" size="sm" disabled>
              <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="tabular-nums">Study (0)</span>
            </Button>
          )
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {genSuccess && (
          <div className="mb-4 rounded-[var(--radius)] border border-success/30 bg-success-subtle px-3 py-2 text-[12px] text-success">
            {genSuccess}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* LEFT: Manual card creation & cards table */}
          <div className="space-y-6 lg:col-span-2">
            <Card className="p-5">
              <h2 className="text-[14px] font-semibold text-text">Add card</h2>
              <form onSubmit={handleAddCard} className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="card-question">Question</FieldLabel>
                    <Textarea
                      id="card-question"
                      required
                      rows={2}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="What is virtual memory?"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="card-answer">Answer</FieldLabel>
                    <Textarea
                      id="card-answer"
                      required
                      rows={2}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Memory management technique..."
                      className="mt-1.5"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={addingCard}>
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {addingCard ? "Adding..." : "Add card"}
                  </Button>
                </div>
              </form>
            </Card>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text">Cards</h2>
                <Badge>{cards.length}</Badge>
              </div>

              {cards.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No cards in this deck"
                  description="Add a card above or generate a set from text or a PDF."
                />
              ) : (
                <Table>
                  <TableHead>
                    <tr>
                      <TableHeaderCell className="w-10">#</TableHeaderCell>
                      <TableHeaderCell>Question</TableHeaderCell>
                      <TableHeaderCell className="hidden sm:table-cell">Answer</TableHeaderCell>
                      <TableHeaderCell className="w-12 text-right">
                        <span className="sr-only">Delete</span>
                      </TableHeaderCell>
                    </tr>
                  </TableHead>
                  <TableBody>
                    {cards.map((card, idx) => (
                      <TableRow key={card.id}>
                        <TableCell className="font-mono text-[12px] text-text-subtle tabular-nums">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <p className="font-medium text-text">{card.question}</p>
                          <p className="mt-1 text-[12px] text-text-muted sm:hidden">
                            {card.answer}
                          </p>
                        </TableCell>
                        <TableCell className="hidden max-w-sm text-text-muted sm:table-cell">
                          {card.answer}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setCardToDelete(card)}
                            aria-label="Delete card"
                            title="Delete card"
                            className="hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          </div>

          {/* RIGHT: AI Generator with Text / PDF tabs */}
          <div>
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-text">Generate cards</h2>
                <Tabs
                  activeTab={inputMode}
                  onChange={setInputMode}
                  tabs={[
                    { id: "text", label: "Text", icon: FileText },
                    { id: "pdf", label: "PDF", icon: Upload },
                  ]}
                />
              </div>

              <form onSubmit={handleGenerateCards} className="mt-4 space-y-4">
                {inputMode === "pdf" && (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => handlePdfFile(e.target.files?.[0])}
                      className="hidden"
                      disabled={generating || extractingPdf}
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        !generating && !extractingPdf && fileInputRef.current?.click()
                      }
                      onKeyDown={(e) => {
                        if (
                          (e.key === "Enter" || e.key === " ") &&
                          !generating &&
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
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius)] border border-dashed px-4 py-4 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        isDragging
                          ? "border-accent bg-accent-subtle"
                          : "border-border-strong bg-bg hover:border-accent"
                      }`}
                    >
                      <Upload className="mb-1.5 h-4 w-4 text-accent" strokeWidth={1.5} />
                      <span className="text-[12px] font-medium text-text">
                        {extractingPdf ? "Extracting PDF text..." : "Choose or drop a PDF"}
                      </span>
                      <span className="mt-0.5 text-[11px] text-text-subtle">
                        Extracted locally in browser
                      </span>
                    </div>

                    {pdfMeta && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-surface-subtle px-2.5 py-1.5 text-[12px]">
                        <div className="min-w-0 truncate">
                          <span className="font-medium text-text">{pdfMeta.name}</span>{" "}
                          <span className="font-mono text-[11px] text-text-muted tabular-nums">
                            ({pdfMeta.pageCount}p{pdfMeta.truncated ? ", truncated" : ""})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={clearPdf}
                          className="inline-flex cursor-pointer items-center text-text-muted hover:text-text"
                          aria-label="Clear PDF"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="source-text">
                      {inputMode === "pdf" ? "Extracted text" : "Source text"}
                    </FieldLabel>
                    {sourceText.length > 0 && (
                      <span className="font-mono text-[11px] text-text-subtle tabular-nums">
                        {sourceText.length.toLocaleString()} chars
                      </span>
                    )}
                  </div>
                  <Textarea
                    id="source-text"
                    required
                    rows={7}
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                    disabled={generating || extractingPdf}
                    placeholder={
                      inputMode === "pdf"
                        ? "Upload a PDF above to populate text..."
                        : "Paste study notes, definitions, or excerpts..."
                    }
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="card-count">Card count</FieldLabel>
                  <Select
                    id="card-count"
                    value={cardCount}
                    onChange={(e) => setCardCount(e.target.value)}
                    disabled={generating}
                    className="mt-1.5"
                  >
                    {[3, 5, 8, 10, 12, 15].map((count) => (
                      <option key={count} value={count}>
                        {count} cards
                      </option>
                    ))}
                  </Select>
                </div>

                <Button
                  type="submit"
                  loading={generating}
                  disabled={extractingPdf}
                  className="w-full"
                >
                  {!generating && <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  {generating ? "Generating..." : "Generate flashcards"}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </main>

      <Modal
        open={Boolean(cardToDelete)}
        onClose={() => !deletingCard && setCardToDelete(null)}
        title="Delete card"
        description="Remove this flashcard from the deck? This action cannot be undone."
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCardToDelete(null)}
              disabled={deletingCard}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deletingCard}
              onClick={confirmDeleteCard}
            >
              {deletingCard ? "Deleting..." : "Delete"}
            </Button>
          </>
        }
      />
    </div>
  );
}
