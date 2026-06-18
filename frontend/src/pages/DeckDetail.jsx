import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";

export default function DeckDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deck, setDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Manual card state
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [addingCard, setAddingCard] = useState(false);

  // AI Generation state
  const [sourceText, setSourceText] = useState("");
  const [cardCount, setCardCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [genSuccess, setGenSuccess] = useState("");

  useEffect(() => {
    async function fetchDeckAndCards() {
      try {
        const deckData = await api.get(`/decks/${id}`);
        setDeck(deckData);
        
        const cardsData = await api.get(`/decks/${id}/flashcards`);
        setCards(cardsData);
      } catch (err) {
        // If not authorized or not found, redirect home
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

  const handleGenerateCards = async (e) => {
    e.preventDefault();
    if (!sourceText.trim() || sourceText.trim().length < 10) {
      setError("Please paste a longer text paragraph (min 10 characters)");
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
      setGenSuccess(`Successfully generated ${generatedCards.length} AI flashcards!`);
    } catch (err) {
      setError(err.message || "AI generation failed. Please check your API key or try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteCard = async (cardId) => {
    try {
      await api.delete(`/flashcards/${cardId}`);
      setCards((prev) => prev.filter((c) => c.id !== cardId));
    } catch (err) {
      setError(err.message || "Failed to delete card");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-600 border-t-transparent"></div>
      </div>
    );
  }

  if (error && !deck) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center dark:bg-zinc-950">
        <span className="text-4xl mb-2">⚠️</span>
        <h2 className="text-xl font-bold">Error Accessing Deck</h2>
        <p className="text-sm text-zinc-500 mt-1">{error}</p>
        <p className="text-xs text-zinc-400 mt-4">Redirecting you to Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200/80 bg-white/80 px-6 py-4 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/80">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-sm font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-white transition-all">
            ← Back to Decks
          </Link>
          <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700"></div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-white">
            {deck?.title}
          </h1>
        </div>
        <div>
          {cards.length > 0 ? (
            <Link
              to={`/decks/${id}/study`}
              className="cursor-pointer rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              🚀 Start Study Session ({cards.length})
            </Link>
          ) : (
            <button
              disabled
              className="rounded-lg bg-zinc-300 dark:bg-zinc-800 px-5 py-2.5 text-sm font-bold text-zinc-400 dark:text-zinc-600 cursor-not-allowed"
            >
              🚀 Start Study (0 Cards)
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 p-6 md:p-8">
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
            {error}
          </div>
        )}

        {genSuccess && (
          <div className="mb-6 rounded-lg bg-green-50 p-3 text-sm text-green-600 dark:bg-green-950/30 dark:text-green-400">
            {genSuccess}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          
          {/* LEFT AREA: Add card manually & flashcard grid */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Manual Card Creation */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-lg font-bold tracking-tight">Add a Flashcard Manually</h2>
              <form onSubmit={handleAddCard} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
                      Question
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="e.g. What is the capital of Spain?"
                      className="mt-1 block w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 transition-all focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
                      Answer
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="e.g. Madrid"
                      className="mt-1 block w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 transition-all focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={addingCard}
                    className="cursor-pointer rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-md transition-all hover:bg-violet-700 disabled:bg-violet-400"
                  >
                    {addingCard ? "Adding..." : "Add Flashcard"}
                  </button>
                </div>
              </form>
            </section>

            {/* Flashcard List */}
            <section>
              <h2 className="text-xl font-bold tracking-tight mb-4">Deck Cards ({cards.length})</h2>
              {cards.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white py-12 px-4 text-center dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="text-4xl mb-2">🃏</span>
                  <p className="text-zinc-800 font-semibold dark:text-zinc-200">No cards in this deck yet</p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    Add cards manually above or use the AI Generator panel to auto-generate them!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {cards.map((card) => (
                    <div
                      key={card.id}
                      className="group relative flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="space-y-3">
                        <div>
                          <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                            Question
                          </span>
                          <p className="mt-0.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                            {card.question}
                          </p>
                        </div>
                        <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                          <span className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-400 uppercase tracking-wider">
                            Answer
                          </span>
                          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                            {card.answer}
                          </p>
                        </div>
                      </div>
                      <div className="absolute top-4 right-4 opacity-60 hover:opacity-100 transition-opacity z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            if (confirm("Are you sure you want to delete this flashcard?")) {
                              handleDeleteCard(card.id);
                            }
                          }}
                          className="cursor-pointer rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 transition-all dark:hover:bg-zinc-800"
                          title="Delete Flashcard"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

          </div>

          {/* RIGHT COLUMN: AI Generator Panel */}
          <div className="space-y-6">
            <section className="rounded-2xl border-2 border-violet-500/20 bg-violet-50/20 p-6 shadow-sm dark:border-violet-500/10 dark:bg-violet-950/5">
              <div className="flex items-center gap-2">
                <span className="text-xl">✨</span>
                <h2 className="text-lg font-bold tracking-tight text-violet-900 dark:text-violet-300">
                  Generate with AI
                </h2>
              </div>
              <p className="mt-1.5 text-xs text-violet-750 dark:text-zinc-400 leading-relaxed">
                Paste textbook sections, book definitions, or summaries, and our AI will automatically create structured flashcard sets.
              </p>
              
              <form onSubmit={handleGenerateCards} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
                    Source text
                  </label>
                  <textarea
                    required
                    rows={8}
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                    disabled={generating}
                    placeholder="Paste your notes, definitions, or study text here..."
                    className="mt-1 block w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 transition-all focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
                    Flashcard Count
                  </label>
                  <select
                    value={cardCount}
                    onChange={(e) => setCardCount(e.target.value)}
                    disabled={generating}
                    className="mt-1 block w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 transition-all focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
                  >
                    {[3, 5, 8, 10, 12, 15].map((count) => (
                      <option key={count} value={count}>
                        {count} Flashcards
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full cursor-pointer flex justify-center items-center gap-2 rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-violet-400"
                >
                  {generating ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                      Generating AI Cards...
                    </>
                  ) : (
                    "🪄 Generate Flashcards"
                  )}
                </button>
              </form>
            </section>
          </div>

        </div>
      </main>
    </div>
  );
}
