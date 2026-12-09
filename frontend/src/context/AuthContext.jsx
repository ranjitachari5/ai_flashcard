import { createContext, useContext, useState, useEffect } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage on boot
  useEffect(() => {
    async function restoreSession() {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");
      if (token) {
        try {
          const profile = await api.get("/auth/me");
          setUser(profile);
        } catch (err) {
          console.error("Failed to restore session", err);
          localStorage.removeItem("token");
          sessionStorage.removeItem("token");
        }
      }
      setLoading(false);
    }
    restoreSession();
  }, []);

  // Listen for global auth expired events from the API client
  useEffect(() => {
    const handleAuthExpired = () => {
      setUser(null);
    };
    window.addEventListener("auth_expired", handleAuthExpired);
    return () => {
      window.removeEventListener("auth_expired", handleAuthExpired);
    };
  }, []);

  const login = async (email, password, rememberMe = true) => {
    // Note: login route expects form url encoded inputs
    const response = await api.post("/auth/login", { username: email, password }, true);
    if (rememberMe) {
      localStorage.setItem("token", response.access_token);
      sessionStorage.removeItem("token");
    } else {
      sessionStorage.setItem("token", response.access_token);
      localStorage.removeItem("token");
    }
    
    // Fetch profile details
    const profile = await api.get("/auth/me");
    setUser(profile);
    return profile;
  };

  const signup = async (email, password) => {
    return await api.post("/auth/signup", { email, password });
  };

  const logout = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    setUser(null);
  };

  const value = {
    user,
    loading,
    login,
    signup,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
