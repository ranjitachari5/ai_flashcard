import { Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import DeckDetail from "./pages/DeckDetail";
import Study from "./pages/Study";
import { ProtectedRoute } from "./components/ProtectedRoute";
import ThemeToggle from "./components/ThemeToggle";

export default function App() {
  return (
    <>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        
        {/* Protected Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/decks/:id"
          element={
            <ProtectedRoute>
              <DeckDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/decks/:id/study"
          element={
            <ProtectedRoute>
              <Study />
            </ProtectedRoute>
          }
        />
      </Routes>
      <ThemeToggle />
    </>
  );
}
