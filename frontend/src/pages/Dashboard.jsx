import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers, Plus, Trash2, ArrowRight, LogOut, ClipboardCheck, Radio } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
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
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [decks, setDecks] = useState([]);
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deckToDelete, setDeckToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchDecks() {
      try {
        const data = await api.get("/decks");
        setDecks(data);
      } catch {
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
    setCreating(true);
    setError("");

    try {
      const createdDeck = await api.post("/decks", { title: newDeckTitle.trim() });
      setDecks((prev) => [...prev, createdDeck]);
      setNewDeckTitle("");
    } catch (err) {
      setError(err.message || "Failed to create deck");
    } finally {
      setCreating(false);
    }
  };

  const confirmDeleteDeck = async () => {
    if (!deckToDelete) return;
    setDeleting(true);

    try {
      await api.delete(`/decks/${deckToDelete.id}`);
      setDecks((prev) => prev.filter((d) => d.id !== deckToDelete.id));
      setDeckToDelete(null);
    } catch (err) {
      setError(err.message || "Failed to delete deck");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <AppHeader
        left={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <img
                src="/logo.jpg"
                alt="AI Flashcards"
                className="h-6 w-6 rounded-[4px] object-cover"
              />
              <span className="text-[13px] font-semibold tracking-tight">AI Flashcards</span>
            </div>
            <span className="h-3.5 w-px bg-border" />
            <Link
              to="/quiz"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius)] px-2 py-1 text-[12px] font-medium text-text-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Quiz</span>
            </Link>
            <Link
              to="/rooms"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius)] px-2 py-1 text-[12px] font-medium text-text-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Radio className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Rooms</span>
            </Link>
          </div>
        }
        right={
          <>
            <span className="hidden font-mono text-[12px] text-text-muted sm:inline">
              {user?.email}
            </span>
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </>
        }
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-[var(--radius)] border border-danger/30 bg-danger-subtle px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        <Card className="p-4">
          <form onSubmit={handleCreateDeck} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <label htmlFor="new-deck-title" className="sr-only">
                New deck title
              </label>
              <Input
                id="new-deck-title"
                type="text"
                required
                value={newDeckTitle}
                onChange={(e) => setNewDeckTitle(e.target.value)}
                placeholder="New deck title (e.g. Operating Systems)"
                disabled={creating}
              />
            </div>
            <Button type="submit" loading={creating} className="shrink-0">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              Create deck
            </Button>
          </form>
        </Card>

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="text-[14px] font-semibold tracking-tight text-text">
              Decks
            </h1>
            <Badge>{decks.length}</Badge>
          </div>

          {loading ? (
            <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="flex items-center justify-between gap-4 py-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          ) : decks.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No decks yet"
              description="Enter a title above to create your first flashcard deck."
            />
          ) : (
            <Table>
              <TableHead>
                <tr>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell className="hidden w-36 sm:table-cell">Created</TableHeaderCell>
                  <TableHeaderCell className="w-28 text-right">Actions</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {decks.map((deck) => (
                  <TableRow key={deck.id}>
                    <TableCell>
                      <Link
                        to={`/decks/${deck.id}`}
                        className="font-medium text-text transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {deck.title}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden font-mono text-[12px] text-text-muted tabular-nums sm:table-cell">
                      {new Date(deck.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/decks/${deck.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-[var(--radius)] px-2 text-[12px] font-medium text-accent transition-colors duration-150 hover:bg-accent-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeckToDelete(deck)}
                          aria-label={`Delete ${deck.title}`}
                          title="Delete deck"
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
        </section>
      </main>

      <Modal
        open={Boolean(deckToDelete)}
        onClose={() => !deleting && setDeckToDelete(null)}
        title="Delete deck"
        description={
          deckToDelete
            ? `Delete "${deckToDelete.title}" and all of its flashcards? This action cannot be undone.`
            : ""
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeckToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={confirmDeleteDeck}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </>
        }
      />
    </div>
  );
}
