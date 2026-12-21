import { useEffect, useRef, useState, useCallback } from "react";
import { api } from "../api/client";

export function useExamMonitor({
  code,
  playerToken,
  active,
  settings,
  sendWsMessage,
  onServerCounts,
}) {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [warningBanner, setWarningBanner] = useState("");
  const outsideStartRef = useRef(null);
  const lastBlurAtRef = useRef(0);

  const reportEvent = useCallback(
    async (eventType, eventDurationMs = null, metadata = null) => {
      if (!code || !playerToken) return;
      const sentViaWs = sendWsMessage?.({
        type: "activity_event",
        event_type: eventType,
        event_duration_ms: eventDurationMs,
        metadata,
      });

      if (!sentViaWs) {
        try {
          const res = await api.post(`/rooms/${code}/activity`, {
            player_token: playerToken,
            event_type: eventType,
            event_duration_ms: eventDurationMs,
            metadata,
          });
          onServerCounts?.(res);
        } catch {
          // ignore network errors during background reporting
        }
      }
    },
    [code, playerToken, sendWsMessage, onServerCounts]
  );

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        setWarningBanner("");
        await reportEvent("fullscreen_enter");
      }
    } catch {
      setWarningBanner("Browser blocked fullscreen. Click Enter Fullscreen to continue.");
    }
  }, [reportEvent]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      const nowFull = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFull);
      if (active && settings?.fullscreen_required && !nowFull) {
        setWarningBanner("Warning: You exited fullscreen mode. This activity has been recorded.");
        reportEvent("fullscreen_exit");
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [active, settings?.fullscreen_required, reportEvent]);

  // Tab visibility & window focus monitoring
  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (!settings?.tab_monitoring_enabled) return;
      if (document.hidden) {
        outsideStartRef.current = Date.now();
        setWarningBanner("Warning: You have left the quiz window. This activity has been recorded.");
        reportEvent("tab_hidden");
      } else {
        const duration = outsideStartRef.current ? Date.now() - outsideStartRef.current : 0;
        outsideStartRef.current = null;
        reportEvent("tab_visible", duration);
      }
    };

    const handleBlur = () => {
      if (!settings?.focus_monitoring_enabled) return;
      if (document.hidden) return; // avoid duplicate counting when tab switch triggers blur
      const now = Date.now();
      if (now - lastBlurAtRef.current < 800) return;
      lastBlurAtRef.current = now;
      outsideStartRef.current = outsideStartRef.current || now;
      setWarningBanner("Warning: Quiz window lost focus. This activity has been recorded.");
      reportEvent("focus_lost");
    };

    const handleFocus = () => {
      if (!settings?.focus_monitoring_enabled) return;
      if (outsideStartRef.current && !document.hidden) {
        const duration = Date.now() - outsideStartRef.current;
        outsideStartRef.current = null;
        reportEvent("focus_restored", duration);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [active, settings?.tab_monitoring_enabled, settings?.focus_monitoring_enabled, reportEvent]);

  return {
    isFullscreen,
    enterFullscreen,
    warningBanner,
    dismissWarning: () => setWarningBanner(""),
    reportCopyAttempt: (action) => reportEvent("copy_attempt", null, { action }),
  };
}
