"use client";

import { useEffect, useRef } from "react";
import type { JournalChange, PracticeSession } from "@/lib/journal/types";

/** Shorter than this is trying something out, not practice worth a journal line. */
const MIN_SECONDS = 15;

/**
 * Log practice on a score to the journal without the player doing anything:
 * time counts while `active` (playing back or listening), and the session is saved
 * whenever activity stops and when the page is left. One session per visit to a score.
 */
export function usePracticeLog({
  scoreId,
  title,
  active,
  bpm,
  accuracy,
}: {
  scoreId: string;
  title: string;
  active: boolean;
  bpm: number;
  accuracy: { inTune: number; total: number } | null;
}) {
  const session = useRef<{ id: string; startedAt: string; seconds: number } | null>(null);
  const latest = useRef({ scoreId, title, bpm, accuracy });
  useEffect(() => {
    latest.current = { scoreId, title, bpm, accuracy };
  });

  // A different score starts a new session.
  useEffect(() => {
    session.current = null;
  }, [scoreId]);

  useEffect(() => {
    if (!active) return;
    let since = performance.now();

    const flush = () => {
      const now = performance.now();
      const current = (session.current ??= { id: crypto.randomUUID(), startedAt: new Date().toISOString(), seconds: 0 });
      current.seconds += (now - since) / 1000;
      since = now;
      if (current.seconds < MIN_SECONDS) return;
      const { scoreId: id, title: name, bpm: tempo, accuracy: tuning } = latest.current;
      const entry: PracticeSession = {
        id: current.id,
        startedAt: current.startedAt,
        scoreId: id,
        title: name,
        seconds: Math.round(current.seconds),
        bpm: tempo,
        ...(tuning && tuning.total > 0 ? { judged: tuning.total, inTune: tuning.inTune } : {}),
      };
      const change: JournalChange = { type: "session", session: entry };
      // keepalive lets the request finish when it is sent while the page is closing.
      void fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
        keepalive: true,
      }).catch(() => {});
    };

    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [active]);
}
