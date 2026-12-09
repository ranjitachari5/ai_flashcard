import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, BookOpen, RotateCw } from "lucide-react";
import { api } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";

export default function Study() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deck, setDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    async function fetchDeckAndCards() {
      try {
        const deckData = await api.get(`/decks/${id}`);
        setDeck(deckData);

        const cardsData = await api.get(`/decks/${id}/flashcards`);
        setCards(cardsData);
      } catch (err) {
        console.error(err);
        setError("Failed to load cards for study");
        setTimeout(() => navigate(`/decks/${id}`), 3000);
      } finally {
        setLoading(false);
      }
    }
    fetchDeckAndCards();
  }, [id, navigate]);

  const handleNext = useCallback(() => {
    if (currentIndex < cards.length - 1) {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev + 1);
      }, 150);
    }
  }, [currentIndex, cards.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev - 1);
      }, 150);
    }
  }, [currentIndex]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (cards.length === 0) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.code === "ArrowRight") {
        handleNext();
      } else if (e.code === "ArrowLeft") {
        handlePrev();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cards.length, handleNext, handlePrev]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <AppHeader left={<Skeleton className="h-4 w-36" />} />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-8">
          <Skeleton className="h-72 w-full" />
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center text-text">
        <Card className="w-full max-w-sm p-6">
          <h2 className="text-[14px] font-semibold">Error loading study session</h2>
          <p className="mt-1 text-[13px] text-danger">{error}</p>
        </Card>
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const progressPercent = cards.length > 0 ? ((currentIndex + 1) / cards.length) * 100 : 0;

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <>
            <Link
              to={`/decks/${id}`}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-muted transition-colors duration-150 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Deck</span>
            </Link>
            <span className="h-3.5 w-px bg-border" />
            <h1 className="truncate text-[13px] font-semibold text-text">
              {deck?.title}
            </h1>
          </>
        }
        right={
          <div className="hidden items-center gap-2 font-mono text-[11px] text-text-subtle sm:flex">
            <kbd className="rounded-[4px] border border-border bg-surface-subtle px-1.5 py-0.5">
              Space
            </kbd>
            <span>flip</span>
            <kbd className="rounded-[4px] border border-border bg-surface-subtle px-1.5 py-0.5">
              ←/→
            </kbd>
            <span>navigate</span>
          </div>
        }
      />

      <div className="h-0.5 w-full bg-border">
        <div
          className="h-0.5 bg-accent transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-8">
        {cards.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No cards to study"
            description="Add cards manually or generate them from text or a PDF first."
            action={
              <Link
                to={`/decks/${id}`}
                className="inline-flex h-8 items-center rounded-[var(--radius)] bg-accent px-3 text-[12px] font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
              >
                Add cards
              </Link>
            }
          />
        ) : (
          <div className="flex w-full flex-col items-center space-y-5">
            <div className="flex w-full items-center justify-between font-mono text-[12px] text-text-muted tabular-nums">
              <span>
                {currentIndex + 1} / {cards.length}
              </span>
              <span>{Math.round(progressPercent)}%</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsFlipped((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setIsFlipped((prev) => !prev);
                }
              }}
              aria-label={isFlipped ? "Show question" : "Reveal answer"}
              className="h-72 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-80"
              style={{ perspective: "1000px" }}
            >
              <div
                className="relative h-full w-full transition-transform duration-200 ease-out"
                style={{
                  transformStyle: "preserve-3d",
                  transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                }}
              >
                <div
                  className="absolute inset-0 flex flex-col items-center justify-between rounded-[var(--radius)] border border-border bg-surface p-6 text-center sm:p-8"
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <Badge tone="accent">QUESTION</Badge>
                  <p className="text-[16px] font-medium leading-6 text-text sm:text-[18px] sm:leading-7">
                    {currentCard.question}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-text-subtle">
                    <RotateCw className="h-3 w-3" strokeWidth={1.5} />
                    Click or press Space to reveal
                  </span>
                </div>

                <div
                  className="absolute inset-0 flex flex-col items-center justify-between rounded-[var(--radius)] border border-accent/40 bg-surface-subtle p-6 text-center sm:p-8"
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                >
                  <Badge tone="neutral">ANSWER</Badge>
                  <p className="max-h-48 overflow-y-auto pr-1 text-[14px] leading-6 text-text sm:text-[15px]">
                    {currentCard.answer}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-text-subtle">
                    <RotateCw className="h-3 w-3" strokeWidth={1.5} />
                    Click or press Space to flip back
                  </span>
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-between gap-3">
              <Button
                variant="secondary"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="flex-1 sm:flex-none sm:min-w-28"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                Previous
              </Button>
              <Button
                variant="secondary"
                onClick={handleNext}
                disabled={currentIndex === cards.length - 1}
                className="flex-1 sm:flex-none sm:min-w-28"
              >
                Next
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
