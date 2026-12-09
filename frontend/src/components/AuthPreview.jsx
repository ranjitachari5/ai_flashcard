import { useState } from "react";
import { RotateCw, ChevronLeft, ChevronRight, Check, X, Layers, ClipboardCheck } from "lucide-react";
import { Card } from "./ui/Card";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Tabs } from "./ui/Tabs";

const SAMPLE_CARDS = [
  {
    deck: "Operating Systems",
    question: "What is the purpose of a Translation Lookaside Buffer (TLB)?",
    answer: "A hardware cache that stores recent virtual-to-physical page translations to speed up memory access.",
  },
  {
    deck: "Distributed Systems",
    question: "What does the CAP theorem state?",
    answer: "During a network partition, a distributed data store can guarantee either consistency or availability, but not both.",
  },
  {
    deck: "Algorithms",
    question: "What is the average-case time complexity of quicksort?",
    answer: "O(n log n), achieved when pivot selection splits the array into balanced partitions.",
  },
];

const SAMPLE_QUIZ = {
  question: "Which HTTP status code indicates a resource was created?",
  options: ["200 OK", "201 Created", "204 No Content", "304 Not Modified"],
  correctIndex: 1,
};

export function AuthPreview() {
  const [mode, setMode] = useState("cards");
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);

  const card = SAMPLE_CARDS[cardIndex];

  const handlePrev = () => {
    setFlipped(false);
    setCardIndex((prev) => (prev === 0 ? SAMPLE_CARDS.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setFlipped(false);
    setCardIndex((prev) => (prev === SAMPLE_CARDS.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-wider text-text-subtle">
          Interactive preview
        </span>
        <Tabs
          activeTab={mode}
          onChange={(next) => {
            setMode(next);
            setFlipped(false);
          }}
          tabs={[
            { id: "cards", label: "Cards", icon: Layers },
            { id: "quiz", label: "Quiz", icon: ClipboardCheck },
          ]}
        />
      </div>

      {mode === "cards" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between font-mono text-[11px] text-text-muted tabular-nums">
            <span>{card.deck}</span>
            <span>
              {cardIndex + 1} / {SAMPLE_CARDS.length}
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setFlipped((prev) => !prev);
              }
            }}
            aria-label={flipped ? "Show question" : "Reveal answer"}
            className="h-56 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            style={{ perspective: "1000px" }}
          >
            <div
              className="relative h-full w-full transition-transform duration-200 ease-out"
              style={{
                transformStyle: "preserve-3d",
                transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
              }}
            >
              <div
                className="absolute inset-0 flex flex-col items-center justify-between rounded-[var(--radius)] border border-border bg-surface p-6 text-center"
                style={{ backfaceVisibility: "hidden" }}
              >
                <Badge tone="accent">QUESTION</Badge>
                <p className="text-[15px] font-medium leading-6 text-text">
                  {card.question}
                </p>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-text-subtle">
                  <RotateCw className="h-3 w-3" strokeWidth={1.5} />
                  Click card to flip
                </span>
              </div>

              <div
                className="absolute inset-0 flex flex-col items-center justify-between rounded-[var(--radius)] border border-accent/40 bg-surface-subtle p-6 text-center"
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
              >
                <Badge tone="neutral">ANSWER</Badge>
                <p className="text-[13px] leading-6 text-text">{card.answer}</p>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-text-subtle">
                  <RotateCw className="h-3 w-3" strokeWidth={1.5} />
                  Click card to flip back
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button variant="secondary" size="sm" onClick={handlePrev}>
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              Prev
            </Button>
            <Button variant="secondary" size="sm" onClick={handleNext}>
              Next
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      ) : (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <Badge tone="neutral">MULTIPLE CHOICE</Badge>
            {selectedOption !== null && (
              <button
                type="button"
                onClick={() => setSelectedOption(null)}
                className="cursor-pointer font-mono text-[11px] text-accent hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          <p className="text-[14px] font-medium leading-5 text-text">
            {SAMPLE_QUIZ.question}
          </p>
          <div className="mt-3 space-y-2">
            {SAMPLE_QUIZ.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === SAMPLE_QUIZ.correctIndex;
              const answered = selectedOption !== null;

              let cls =
                "border-border bg-bg text-text hover:border-border-strong hover:bg-surface-subtle";
              if (answered) {
                if (isCorrect) {
                  cls = "border-success/50 bg-success-subtle text-text";
                } else if (isSelected) {
                  cls = "border-danger/50 bg-danger-subtle text-text";
                } else {
                  cls = "border-border bg-bg text-text-muted opacity-60";
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedOption(idx)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius)] border px-3 py-2 text-left text-[12px] transition-colors duration-150 ${cls}`}
                >
                  <span>{opt}</span>
                  {answered && isCorrect && (
                    <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                  )}
                  {answered && isSelected && !isCorrect && (
                    <X className="h-3.5 w-3.5 text-danger" strokeWidth={1.5} />
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
