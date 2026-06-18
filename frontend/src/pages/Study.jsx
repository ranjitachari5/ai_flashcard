import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";

export default function Study() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deck, setDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Study states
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

  // Handle Keyboard shortcuts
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
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [cards, currentIndex]);

  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      setIsFlipped(false);
      // Wait for flip back animation to complete before changing index (looks smoother!)
      setTimeout(() => {
        setCurrentIndex((prev) => prev + 1);
      }, 150);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev - 1);
      }, 150);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center dark:bg-zinc-950">
        <span className="text-4xl mb-2">⚠️</span>
        <h2 className="text-xl font-bold">Error loading study session</h2>
        <p className="text-sm text-zinc-500 mt-1">{error}</p>
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const progressPercent = cards.length > 0 ? ((currentIndex + 1) / cards.length) * 100 : 0;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-white/85 px-6 py-4 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/85">
        <div className="flex items-center gap-4">
          <Link to={`/decks/${id}`} className="text-sm font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-white transition-all">
            ← Back to Deck
          </Link>
          <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700"></div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-white">
            Studying: {deck?.title}
          </h1>
        </div>
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Press [Space] to flip • [←/→] to navigate
        </div>
      </header>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-zinc-200 dark:bg-zinc-850">
        <div
          className="h-1 bg-gradient-to-r from-violet-600 to-fuchsia-600 transition-all duration-300 dark:from-violet-500 dark:to-fuchsia-500"
          style={{ width: `${progressPercent}%` }}
        ></div>
      </div>

      {/* Main Console */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center p-6 md:p-8">
        {cards.length === 0 ? (
          <div className="text-center rounded-2xl border border-zinc-200 bg-white p-8 shadow-md dark:border-zinc-800 dark:bg-zinc-900">
            <span className="text-4xl">📭</span>
            <h2 className="text-xl font-bold mt-3">No cards to study</h2>
            <p className="text-sm text-zinc-500 mt-1 mb-4">
              Add some cards or generate them using AI before starting a session.
            </p>
            <Link
              to={`/decks/${id}`}
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-violet-700 transition-all"
            >
              Go Add Cards
            </Link>
          </div>
        ) : (
          <div className="w-full space-y-8 flex flex-col items-center">
            
            {/* Progress Count */}
            <div className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              Card {currentIndex + 1} of {cards.length} ({Math.round(progressPercent)}% complete)
            </div>

            {/* 3D Flip Card Container */}
            <div
              onClick={() => setIsFlipped((prev) => !prev)}
              className="group h-80 w-full max-w-lg cursor-pointer rounded-2xl"
              style={{ perspective: "1000px" }}
            >
              {/* Inner Card wrapper */}
              <div
                className="relative h-full w-full rounded-2xl transition-transform duration-500 shadow-lg border border-zinc-200/60 dark:border-zinc-800/80"
                style={{
                  transformStyle: "preserve-3d",
                  transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                }}
              >
                {/* FRONT FACE (Question) */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white p-8 text-center dark:bg-zinc-900"
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider mb-4">
                    Question
                  </span>
                  <p className="text-xl md:text-2xl font-bold tracking-tight text-zinc-800 dark:text-white leading-snug">
                    {currentCard.question}
                  </p>
                  <span className="mt-8 text-xs text-zinc-400 dark:text-zinc-600 select-none">
                    Click card or press Space to reveal answer
                  </span>
                </div>

                {/* BACK FACE (Answer) */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-zinc-55 p-8 text-center dark:bg-zinc-900"
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                >
                  <span className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400 uppercase tracking-wider mb-4">
                    Answer
                  </span>
                  <p className="text-lg md:text-xl font-medium text-zinc-700 dark:text-zinc-200 leading-relaxed max-h-56 overflow-y-auto pr-1">
                    {currentCard.answer}
                  </p>
                  <span className="mt-8 text-xs text-zinc-400 dark:text-zinc-600 select-none">
                    Click card or press Space to flip back
                  </span>
                </div>

              </div>
            </div>

            {/* Navigation Actions */}
            <div className="flex gap-4 w-full max-w-xs">
              <button
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="flex-1 cursor-pointer flex justify-center items-center rounded-lg bg-white border border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 py-2.5 text-sm font-semibold shadow-sm transition-all hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              <button
                onClick={handleNext}
                disabled={currentIndex === cards.length - 1}
                className="flex-1 cursor-pointer flex justify-center items-center rounded-lg bg-white border border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 py-2.5 text-sm font-semibold shadow-sm transition-all hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
