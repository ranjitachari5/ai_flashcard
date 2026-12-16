import { useState } from "react";
import { Link } from "react-router-dom";
import { Brain, Zap, Layers, FileText, RotateCw, Hash } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const HIGHLIGHTS = [
  { icon: Zap, label: "AI-Powered Questions" },
  { icon: Layers, label: "Smart Flashcards" },
  { icon: FileText, label: "PDF & Text to Quiz" },
];

export function AuthLayout({ children }) {
  const [cardFlipped, setCardFlipped] = useState(false);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-bg text-text">
      {/* Subtle decorative corner shapes matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-accent/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-accent/8"
      />

      {/* Top bar: Brand + ThemeToggle */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="AI Flashcard Generator"
            className="h-9 w-9 rounded-[var(--radius)] object-cover"
          />
          <div className="leading-tight">
            <div className="text-[14px] font-semibold tracking-tight text-text">
              AI Flashcard
            </div>
            <div className="text-[11px] text-text-muted">Generator</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/join"
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius)] border border-border bg-surface px-3 text-[12px] font-medium text-text transition-colors duration-150 hover:border-border-strong hover:bg-surface-subtle"
          >
            <Hash className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />
            Join room
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* Main 2-column layout */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 pb-12 pt-4 lg:grid-cols-12">
        {/* Left column: Headline, feature list & interactive card */}
        <section className="hidden flex-col justify-center lg:col-span-6 lg:flex">
          <h1 className="text-4xl font-bold tracking-tight text-text xl:text-[42px] xl:leading-[1.12]">
            Learn Smarter
            <br />
            with <span className="text-accent">AI</span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-6 text-text-muted">
            Generate quizzes and flashcards instantly from any topic or PDF.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <ul className="space-y-3">
              {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius)] bg-accent-subtle text-accent">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="text-[13px] font-medium text-text">{label}</span>
                </li>
              ))}
            </ul>

            {/* Interactive tilted preview card */}
            <button
              type="button"
              onClick={() => setCardFlipped((prev) => !prev)}
              aria-label="Flip sample flashcard"
              className="group relative mr-4 mt-4 flex h-40 w-36 shrink-0 -rotate-6 cursor-pointer flex-col items-center justify-between rounded-xl border border-border bg-surface p-4 text-center shadow-[var(--shadow-overlay)] transition-transform duration-200 hover:-translate-y-1 hover:rotate-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Brain className="h-7 w-7 text-accent" strokeWidth={1.5} />
              {!cardFlipped ? (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-accent">
                    Sample Card
                  </div>
                  <p className="text-[11px] font-medium leading-4 text-text">
                    What is spaced repetition?
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-text-subtle">
                    Answer
                  </div>
                  <p className="text-[11px] leading-4 text-text-muted">
                    Reviewing at increasing intervals for long-term recall.
                  </p>
                </div>
              )}
              <span className="inline-flex items-center gap-1 text-[10px] text-text-subtle">
                <RotateCw className="h-2.5 w-2.5" strokeWidth={1.5} />
                Click to flip
              </span>
            </button>
          </div>
        </section>

        {/* Right column: Elevated auth card */}
        <section className="flex items-center justify-center lg:col-span-6">
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-7 shadow-[var(--shadow-overlay)] sm:p-9">
            <div className="mb-6 flex justify-center">
              <img
                src="/logo.jpg"
                alt="AI Flashcard Generator"
                className="h-12 w-12 rounded-xl object-cover"
              />
            </div>
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}
