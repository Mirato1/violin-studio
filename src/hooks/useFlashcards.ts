"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import type { ViolinNote, ViolinString } from "@/types/violin";
import type { QualityGrade, FlashcardProgress, SM2State } from "@/types/flashcard";
import { VIOLIN_NOTES } from "@/data/violinNotes";
import { calculateSM2, initialSM2State } from "@/lib/sm2";

interface ProgressMap {
  [noteId: string]: FlashcardProgress;
}

export interface DeckFilter {
  strings: ViolinString[];
  /** Highest hand position included (1, 3 or 5). */
  maxPosition: 1 | 3 | 5;
}

export const DEFAULT_FILTER: DeckFilter = { strings: ["G", "D", "A", "E"], maxPosition: 1 };

export function deckFor(filter: DeckFilter): ViolinNote[] {
  const deck = VIOLIN_NOTES.filter(
    (n) => filter.strings.includes(n.string) && (n.position ?? 1) <= filter.maxPosition
  );
  return deck.length ? deck : VIOLIN_NOTES.filter((n) => (n.position ?? 1) === 1);
}

/** Due cards first (oldest review first), then new cards, then the soonest due. Avoids repeating `skip`. */
function pickNextNote(progressMap: ProgressMap, deck: ViolinNote[], skip?: string): ViolinNote {
  const now = new Date();
  const pool = deck.length > 1 ? deck.filter((n) => n.id !== skip) : deck;

  const due = pool
    .filter((n) => {
      const p = progressMap[n.id];
      return p && p.sm2.nextReviewDate <= now;
    })
    .sort(
      (a, b) =>
        (progressMap[a.id]?.sm2.lastReviewDate?.getTime() ?? 0) -
        (progressMap[b.id]?.sm2.lastReviewDate?.getTime() ?? 0)
    );
  if (due.length > 0) return due[0];

  // New cards in a shuffled order so the deck doesn't always start on the open G.
  const fresh = pool.filter((n) => !progressMap[n.id]);
  if (fresh.length > 0) return fresh[Math.floor(Math.random() * fresh.length)];

  const soonest = pool
    .filter((n) => progressMap[n.id])
    .sort(
      (a, b) =>
        progressMap[a.id]!.sm2.nextReviewDate.getTime() - progressMap[b.id]!.sm2.nextReviewDate.getTime()
    );
  return soonest[0] ?? pool[0];
}

export function useFlashcards() {
  const [progressMap, setProgressMap] = useState<ProgressMap>({});
  const [currentNote, setCurrentNote] = useState<ViolinNote | null>(null);
  const [loading, setLoading] = useState(true);
  /** Saved progress could not be read: the deck works, but starts from scratch. */
  const [offline, setOffline] = useState(false);
  const [filter, setFilterState] = useState<DeckFilter>(DEFAULT_FILTER);
  const deck = useMemo(() => deckFor(filter), [filter]);

  useEffect(() => {
    fetch("/api/flashcards")
      .then((r) => r.json())
      .then((data: Array<Record<string, unknown>>) => {
        const map: ProgressMap = {};
        for (const item of data) {
          const noteId = item.noteId as string;
          map[noteId] = {
            noteId,
            sm2: {
              repetitions: item.repetitions as number,
              easeFactor: item.easeFactor as number,
              interval: item.interval as number,
              nextReviewDate: new Date(item.nextReviewDate as string),
              lastReviewDate: item.lastReviewDate ? new Date(item.lastReviewDate as string) : null,
            },
            totalReviews: item.totalReviews as number,
            correctReviews: item.correctReviews as number,
          };
        }
        setProgressMap(map);
        setCurrentNote(pickNextNote(map, deckFor(DEFAULT_FILTER)));
        setLoading(false);
      })
      .catch(() => {
        setCurrentNote(pickNextNote({}, deckFor(DEFAULT_FILTER)));
        setOffline(true);
        setLoading(false);
      });
  }, []);

  const setFilter = useCallback(
    (next: DeckFilter) => {
      setFilterState(next);
      setCurrentNote(pickNextNote(progressMap, deckFor(next)));
    },
    [progressMap]
  );

  const grade = useCallback(
    (quality: QualityGrade) => {
      if (!currentNote) return;

      const prev = progressMap[currentNote.id];
      const prevSM2: SM2State = prev?.sm2 ?? initialSM2State();
      const newSM2 = calculateSM2(prevSM2, quality);
      const totalReviews = (prev?.totalReviews ?? 0) + 1;
      const correctReviews = (prev?.correctReviews ?? 0) + (quality >= 3 ? 1 : 0);

      const nextMap = {
        ...progressMap,
        [currentNote.id]: { noteId: currentNote.id, sm2: newSM2, totalReviews, correctReviews },
      };
      setProgressMap(nextMap);

      fetch("/api/flashcards", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId: currentNote.id,
          repetitions: newSM2.repetitions,
          easeFactor: newSM2.easeFactor,
          interval: newSM2.interval,
          nextReviewDate: newSM2.nextReviewDate,
          lastReviewDate: newSM2.lastReviewDate,
          totalReviews,
          correctReviews,
        }),
      }).catch(() => {});

      setCurrentNote(pickNextNote(nextMap, deck, currentNote.id));
    },
    [currentNote, progressMap, deck]
  );

  const now = new Date();
  const inDeck = deck.map((n) => progressMap[n.id]).filter(Boolean) as FlashcardProgress[];
  const reviews = inDeck.reduce((s, p) => s + p.totalReviews, 0);
  const correct = inDeck.reduce((s, p) => s + p.correctReviews, 0);

  return {
    currentNote,
    loading,
    offline,
    grade,
    filter,
    setFilter,
    stats: {
      total: deck.length,
      mastered: inDeck.filter((p) => p.sm2.repetitions >= 3).length,
      due: inDeck.filter((p) => p.sm2.nextReviewDate <= now).length + deck.filter((n) => !progressMap[n.id]).length,
      accuracy: reviews > 0 ? Math.round((correct / reviews) * 100) : null,
    },
  };
}
