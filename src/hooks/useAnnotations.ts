"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { emptyAnnotations, type AnnotationDoc } from "@/lib/annotations/types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface History {
  scoreId: string;
  past: AnnotationDoc[];
  present: AnnotationDoc;
  future: AnnotationDoc[];
  /** Bumped on every user edit; 0 means "as loaded", nothing to save. */
  revision: number;
}

const HISTORY_LIMIT = 200;
const SAVE_DELAY_MS = 800;
/** Browsers cap keepalive request bodies at 64 KB. */
const KEEPALIVE_LIMIT = 60_000;

function put(scoreId: string, doc: AnnotationDoc, keepalive = false) {
  const body = JSON.stringify(doc);
  return fetch(`/api/scores/${scoreId}/annotations`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: keepalive && body.length < KEEPALIVE_LIMIT,
  });
}

/** Loads a score's annotations, keeps an undo/redo history and autosaves edits. */
export function useAnnotations(scoreId: string) {
  const [history, setHistory] = useState<History>(() => ({
    scoreId,
    past: [],
    present: emptyAnnotations(),
    future: [],
    revision: 0,
  }));
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [savedRevision, setSavedRevision] = useState(0);
  const [failed, setFailed] = useState(false);

  // Snapshot for flushing on page hide / unmount without re-subscribing.
  const latest = useRef({ history, savedRevision });
  useEffect(() => {
    latest.current = { history, savedRevision };
  }, [history, savedRevision]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/scores/${scoreId}/annotations`)
      .then((r) => (r.ok ? (r.json() as Promise<AnnotationDoc>) : emptyAnnotations()))
      .catch(() => emptyAnnotations())
      .then((doc) => {
        if (cancelled) return;
        setHistory({ scoreId, past: [], present: doc, future: [], revision: 0 });
        setSavedRevision(0);
        setLoadedFor(scoreId);
      });
    return () => {
      cancelled = true;
    };
  }, [scoreId]);

  const dirty = history.revision !== savedRevision;

  // Autosave a moment after the last edit.
  useEffect(() => {
    if (!dirty) return;
    const { revision, present, scoreId: id } = history;
    const timer = setTimeout(() => {
      put(id, present)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          setFailed(false);
          setSavedRevision((prev) => Math.max(prev, revision));
        })
        .catch(() => setFailed(true));
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [history, dirty]);

  // Don't lose the last edits when the tab is hidden or the user moves to another score.
  useEffect(() => {
    const flush = () => {
      const { history: h, savedRevision: saved } = latest.current;
      if (h.revision !== saved) void put(h.scoreId, h.present, true).catch(() => {});
    };
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [scoreId]);

  const update = useCallback((recipe: (doc: AnnotationDoc) => AnnotationDoc) => {
    setHistory((h) => {
      const next = recipe(h.present);
      if (next === h.present) return h;
      return {
        ...h,
        past: [...h.past, h.present].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
        revision: h.revision + 1,
      };
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) =>
      h.past.length === 0
        ? h
        : {
            ...h,
            past: h.past.slice(0, -1),
            present: h.past[h.past.length - 1],
            future: [h.present, ...h.future],
            revision: h.revision + 1,
          }
    );
  }, []);

  const redo = useCallback(() => {
    setHistory((h) =>
      h.future.length === 0
        ? h
        : {
            ...h,
            past: [...h.past, h.present],
            present: h.future[0],
            future: h.future.slice(1),
            revision: h.revision + 1,
          }
    );
  }, []);

  const ready = loadedFor === scoreId && history.scoreId === scoreId;
  const status: SaveStatus = failed ? "error" : dirty ? "saving" : savedRevision > 0 ? "saved" : "idle";

  return {
    doc: history.present,
    ready,
    status,
    update,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
