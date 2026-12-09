import { useState, useRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  Upload,
  Sparkles,
  X,
  Check,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { api } from "../api/client";
import { extractTextFromPdf } from "../utils/pdf";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/ui/Button";
import { Textarea, FieldLabel } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Tabs } from "../components/ui/Tabs";

const MAX_SOURCE_CHARS = 24000;
const OPTION_LABELS = ["A", "B", "C", "D"];

export default function Quiz() {
  const fileInputRef = useRef(null);

  // Input / generator state
  const [inputMode, setInputMode] = useState("pdf");
  const [sourceText, setSourceText] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [pdfMeta, setPdfMeta] = useState(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  // Quiz runner state
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [phase, setPhase] = useState("setup"); // "setup" | "active" | "summary"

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

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    if (!sourceText.trim() || sourceText.trim().length < 10) {
      setError("Upload a PDF or paste at least 10 characters of source text.");
      return;
    }

    setGenerating(true);
    setError("");

    try {
      const data = await api.post("/quiz/generate", {
        text: sourceText.trim(),
        count: parseInt(questionCount, 10),
        difficulty,
      });
      setQuestions(data.questions || []);
      setCurrentIndex(0);
      setAnswers({});
      setPhase("active");
    } catch (err) {
      setError(err.message || "Quiz generation failed. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const currentQuestion = questions[currentIndex];
  const selectedOption = answers[currentIndex];
  const hasAnsweredCurrent = selectedOption !== undefined;

  const handleSelectOption = useCallback(
    (optionIndex) => {
      if (answers[currentIndex] !== undefined) return;
      setAnswers((prev) => ({ ...prev, [currentIndex]: optionIndex }));
    },
    [answers, currentIndex]
  );

  const handleNextQuestion = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setPhase("summary");
    }
  }, [currentIndex, questions.length]);

  const handleRetake = () => {
    setCurrentIndex(0);
    setAnswers({});
    setPhase("active");
  };

  const handleResetToSetup = () => {
    setPhase("setup");
    setQuestions([]);
    setAnswers({});
    setCurrentIndex(0);
  };

  useEffect(() => {
    if (phase !== "active") return;
    const onKeyDown = (e) => {
      if (["1", "2", "3", "4"].includes(e.key)) {
        handleSelectOption(Number(e.key) - 1);
      } else if ((e.key === "Enter" || e.key === "ArrowRight") && hasAnsweredCurrent) {
        e.preventDefault();
        handleNextQuestion();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, hasAnsweredCurrent, handleSelectOption, handleNextQuestion]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correct_index ? acc + 1 : acc),
    0
  );
  const progressPercent =
    questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0;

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
              Quiz generator
            </h1>
          </>
        }
        right={
          phase === "active" ? (
            <div className="hidden items-center gap-2 font-mono text-[11px] text-text-subtle sm:flex">
              <kbd className="rounded-[4px] border border-border bg-surface-subtle px-1.5 py-0.5">
                1-4
              </kbd>
              <span>answer</span>
              <kbd className="rounded-[4px] border border-border bg-surface-subtle px-1.5 py-0.5">
                Enter
              </kbd>
              <span>next</span>
            </div>
          ) : null
        }
      />

      {phase === "active" && (
        <div className="h-0.5 w-full bg-border">
          <div
            className="h-0.5 bg-accent transition-all duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        {phase === "setup" && (
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold tracking-tight text-text">
                  Create a quiz
                </h2>
                <p className="mt-0.5 text-[13px] text-text-muted">
                  Send a PDF or paste study notes to generate multiple-choice questions.
                </p>
              </div>
              <Tabs
                activeTab={inputMode}
                onChange={setInputMode}
                tabs={[
                  { id: "pdf", label: "PDF", icon: Upload },
                  { id: "text", label: "Text", icon: FileText },
                ]}
              />
            </div>

            <form onSubmit={handleGenerateQuiz} className="mt-5 space-y-4">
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
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius)] border border-dashed px-4 py-5 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
                      Text is extracted locally before quiz generation
                    </span>
                  </div>

                  {pdfMeta && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-surface-subtle px-3 py-1.5 text-[12px]">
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
                  <FieldLabel htmlFor="quiz-source-text">
                    {inputMode === "pdf" ? "Extracted text" : "Source text"}
                  </FieldLabel>
                  {sourceText.length > 0 && (
                    <span className="font-mono text-[11px] text-text-subtle tabular-nums">
                      {sourceText.length.toLocaleString()} chars
                    </span>
                  )}
                </div>
                <Textarea
                  id="quiz-source-text"
                  required
                  rows={7}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  disabled={generating || extractingPdf}
                  placeholder={
                    inputMode === "pdf"
                      ? "Upload a PDF above to populate text..."
                      : "Paste notes, chapters, or study material..."
                  }
                  className="mt-1.5"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="quiz-count">Questions</FieldLabel>
                  <Select
                    id="quiz-count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(e.target.value)}
                    disabled={generating}
                    className="mt-1.5"
                  >
                    {[5, 10, 15, 20].map((count) => (
                      <option key={count} value={count}>
                        {count} questions
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="quiz-difficulty">Difficulty</FieldLabel>
                  <Select
                    id="quiz-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    disabled={generating}
                    className="mt-1.5"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  loading={generating}
                  disabled={extractingPdf}
                  className="w-full sm:w-auto"
                >
                  {!generating && <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  {generating ? "Generating quiz..." : "Generate quiz"}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {phase === "active" && currentQuestion && (
          <div className="space-y-4">
            <div className="flex items-center justify-between font-mono text-[12px] text-text-muted tabular-nums">
              <span>
                Question {currentIndex + 1} / {questions.length}
              </span>
              <Badge tone="neutral">
                Score {correctCount}/{answeredCount}
              </Badge>
            </div>

            <Card className="p-5 sm:p-6">
              <h2 className="text-[16px] font-medium leading-6 text-text">
                {currentQuestion.question}
              </h2>

              <div className="mt-4 space-y-2">
                {currentQuestion.options.map((option, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrect = idx === currentQuestion.correct_index;

                  let stateStyle =
                    "border-border bg-bg text-text hover:border-border-strong hover:bg-surface-subtle";
                  if (hasAnsweredCurrent) {
                    if (isCorrect) {
                      stateStyle = "border-success/50 bg-success-subtle text-text";
                    } else if (isSelected) {
                      stateStyle = "border-danger/50 bg-danger-subtle text-text";
                    } else {
                      stateStyle = "border-border bg-bg text-text-muted opacity-60";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasAnsweredCurrent}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex w-full cursor-pointer items-start gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-left text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default ${stateStyle}`}
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border border-border bg-surface font-mono text-[11px] font-medium text-text-muted">
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="flex-1 leading-5">{option}</span>
                      {hasAnsweredCurrent && isCorrect && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={1.5} />
                      )}
                      {hasAnsweredCurrent && isSelected && !isCorrect && (
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.5} />
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnsweredCurrent && (
                <div className="mt-4 rounded-[var(--radius)] border border-border bg-surface-subtle p-3 text-[12px] leading-5 text-text-muted">
                  <span className="font-medium text-text">Explanation: </span>
                  {currentQuestion.explanation}
                </div>
              )}

              <div className="mt-5 flex items-center justify-between gap-3">
                <Button variant="ghost" size="sm" onClick={handleResetToSetup}>
                  New source
                </Button>
                <Button
                  size="sm"
                  disabled={!hasAnsweredCurrent}
                  onClick={handleNextQuestion}
                >
                  {currentIndex < questions.length - 1 ? "Next question" : "View results"}
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </div>
            </Card>
          </div>
        )}

        {phase === "summary" && (
          <div className="space-y-6">
            <Card className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-[16px] font-semibold text-text">Quiz complete</h2>
                <p className="mt-1 font-mono text-[13px] text-text-muted tabular-nums">
                  {correctCount} / {questions.length} correct (
                  {questions.length > 0
                    ? Math.round((correctCount / questions.length) * 100)
                    : 0}
                  %)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handleRetake}>
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Retake
                </Button>
                <Button size="sm" onClick={handleResetToSetup}>
                  New quiz
                </Button>
              </div>
            </Card>

            <div className="space-y-3">
              {questions.map((q, idx) => {
                const chosen = answers[idx];
                const isCorrect = chosen === q.correct_index;

                return (
                  <Card key={idx} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[13px] font-medium text-text">
                        <span className="mr-2 font-mono text-text-subtle tabular-nums">
                          {idx + 1}.
                        </span>
                        {q.question}
                      </p>
                      <Badge tone={isCorrect ? "success" : "danger"}>
                        {isCorrect ? "Correct" : "Incorrect"}
                      </Badge>
                    </div>
                    <div className="mt-2 space-y-1 text-[12px] text-text-muted">
                      {!isCorrect && chosen !== undefined && (
                        <p className="text-danger">
                          Your answer: {q.options[chosen]}
                        </p>
                      )}
                      <p className="text-success">
                        Correct answer: {q.options[q.correct_index]}
                      </p>
                      <p className="pt-1 text-text-muted">{q.explanation}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
