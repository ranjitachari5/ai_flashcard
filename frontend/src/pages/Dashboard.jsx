import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [decks, setDecks] = useState([]);
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchDecks() {
      try {
        const data = await api.get("/decks");
        setDecks(data);
      } catch (err) {
        setError("Failed to load decks");
      } finally {
        setLoading(false);
      }
    }
    fetchDecks();
  }, []);

  const handleCreateDeck = async (e) => {
    e.preventDefault();
    if (!newDeckTitle.trim()) return;

    try {
      const createdDeck = await api.post("/decks", { title: newDeckTitle.trim() });
      setDecks((prev) => [...prev, createdDeck]);
      setNewDeckTitle("");
    } catch (err) {
      setError(err.message || "Failed to create deck");
    }
  };

  const handleDeleteDeck = async (deckId, e) => {
    e.stopPropagation(); // Prevent navigating to deck details when clicking delete
    e.preventDefault();

    if (!confirm("Are you sure you want to delete this deck? All associated flashcards will be permanently lost.")) {
      return;
    }

    try {
      await api.delete(`/decks/${deckId}`);
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
    } catch (err) {
      setError(err.message || "Failed to delete deck");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 transition-colors duration-300 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Background ambient glow */}
      <div className="absolute top-0 right-1/4 -z-10 h-96 w-96 rounded-full bg-violet-500/5 blur-3xl"></div>

      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200/80 bg-white/80 px-6 py-4 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/80">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚡</span>
          <h1 className="bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-xl font-bold text-transparent dark:from-violet-400 dark:to-fuchsia-400">
            AI Flashcards
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {user?.email}
          </span>
          <button
            onClick={handleLogout}
            className="cursor-pointer rounded-lg bg-zinc-200 px-3.5 py-1.5 text-sm font-semibold transition-all hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700"
          >
            Log Out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-8">
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Deck Creation Section */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-bold tracking-tight">Create a New Deck</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Start a new collection of flashcards. You can add cards manually or generate them using AI.
          </p>
          <form onSubmit={handleCreateDeck} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              required
              value={newDeckTitle}
              onChange={(e) => setNewDeckTitle(e.target.value)}
              placeholder="e.g. Spanish Vocabulary, Modern History, Chemistry"
              className="flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 transition-all focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-violet-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
            >
              Create Deck
            </button>
          </form>
        </section>

        {/* Decks Grid */}
        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-tight mb-4">Your Decks</h2>
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-32 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-200/50 dark:border-zinc-800 dark:bg-zinc-800/50"></div>
              ))}
            </div>
          ) : decks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white py-12 px-4 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <span className="text-4xl mb-2">🗂️</span>
              <p className="text-zinc-800 font-semibold dark:text-zinc-200">No decks created yet</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs">
                Create your first deck above to start learning.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {decks.map((deck) => (
                <div
                  key={deck.id}
                  className="group relative flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition-all hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <Link to={`/decks/${deck.id}`} className="block">
                    <h3 className="font-bold text-zinc-900 hover:text-violet-600 dark:text-white dark:hover:text-violet-400">
                      {deck.title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      Created on {new Date(deck.created_at).toLocaleDateString()}
                    </p>
                  </Link>
                  <div className="mt-6 flex items-center justify-between">
                    <Link
                      to={`/decks/${deck.id}`}
                      className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
                    >
                      View Deck →
                    </Link>
                    <button
                      onClick={(e) => handleDeleteDeck(deck.id, e)}
                      className="cursor-pointer rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 transition-all dark:hover:bg-zinc-800"
                      title="Delete Deck"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
