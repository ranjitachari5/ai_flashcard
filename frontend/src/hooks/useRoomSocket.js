import { useEffect, useRef, useState } from "react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

function buildWsUrl(code, role, playerToken) {
  const token = localStorage.getItem("token") || sessionStorage.getItem("token") || "";
  const wsBase = BASE_URL.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
  const params = new URLSearchParams({ token, role });
  if (playerToken) params.set("player_token", playerToken);
  return `${wsBase}/rooms/ws/${code}?${params.toString()}`;
}

export function useRoomSocket({ code, role, playerToken = null, enabled = true, onEvent }) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled || !code) return;
    if (role === "player" && !playerToken) return;

    let cancelled = false;
    let reconnectTimer = null;
    let pingTimer = null;

    function connect() {
      if (cancelled) return;
      const ws = new WebSocket(buildWsUrl(code, role, playerToken));
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setConnected(true);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 20000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onEventRef.current?.(data);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [code, role, playerToken, enabled]);

  const sendMessage = (payload) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  };

  return { connected, sendMessage };
}
