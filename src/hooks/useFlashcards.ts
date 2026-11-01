"use client";

import { useState, useEffect, useCallback } from "react";
import type { ViolinNote } from "@/types/violin";
import type { QualityGrade, FlashcardProgress, SM2State } from "@/types/flashcard";
import { VIOLIN_NOTES } from "@/data/violinNotes";
import { calculateSM2, initialSM2State } from "@/lib/sm2";

interface ProgressMap {
  [noteId: string]: FlashcardProgress;
}

/** Due cards first (oldest review first), then new cards, then the soonest due. */
function pickNextNote(progressMap: ProgressMap): ViolinNote {
  const now = new Date();

  const dueNotes = VIOLIN_NOTES.filter((n) => {
    const p = progressMap[n.id];
    return p && p.sm2.nextReviewDate <= now;
  }).sort((a, b) => {
    const dateA = progressMap[a.id]?.sm2.lastReviewDate?.getTime() ?? 0;
    const dateB = progressMap[b.id]?.sm2.lastReviewDate?.getTime() ?? 0;
    return dateA - dateB;
  });
  if (dueNotes.length > 0) return dueNotes[0];

  const newNote = VIOLIN_NOTES.find((n) => !progressMap[n.id]);
  if (newNote) return newNote;

  const soonest = VIOLIN_NOTES.filter((n) => progressMap[n.id]).sort(
    (a, b) =>
      progressMap[a.id]!.sm2.nextReviewDate.getTime() -
      progressMap[b.id]!.sm2.nextReviewDate.getTime()
  );
  return soonest[0] ?? VIOLIN_NOTES[0];
}

export function useFlashcards() {
  const [progressMap, setProgressMap] = useState<ProgressMap>({});
  const [currentNote, setCurrentNote] = useState<ViolinNote | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch progress from API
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
              lastReviewDate: item.lastReviewDate
                ? new Date(item.lastReviewDate as string)
                : null,
            },
            totalReviews: item.totalReviews as number,
            correctReviews: item.correctReviews as number,
          };
        }
        setProgressMap(map);
        setCurrentNote(pickNextNote(map));
        setLoading(false);
      })
      .catch(() => {
        setCurrentNote(pickNextNote({}));
        setLoading(false);
      });
  }, []);

  // Grade current card
  const grade = useCallback(
    (quality: QualityGrade) => {
      if (!currentNote) return;

      const prev = progressMap[currentNote.id];
      const prevSM2: SM2State = prev?.sm2 ?? initialSM2State();
      const newSM2 = calculateSM2(prevSM2, quality);

      const isCorrect = quality >= 3;
      const totalReviews = (prev?.totalReviews ?? 0) + 1;
      const correctReviews = (prev?.correctReviews ?? 0) + (isCorrect ? 1 : 0);

      const newProgress: FlashcardProgress = {
        noteId: currentNote.id,
        sm2: newSM2,
        totalReviews,
        correctReviews,
      };

      const nextMap = { ...progressMap, [currentNote.id]: newProgress };
      setProgressMap(nextMap);

      // Sync to API (best-effort)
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

      // Select next card after a short delay
      setTimeout(() => setCurrentNote(pickNextNote(nextMap)), 100);
    },
    [currentNote, progressMap]
  );

  // Compute stats
  const totalNotes = VIOLIN_NOTES.length;
  const mastered = Object.values(progressMap).filter(
    (p) => p.sm2.repetitions >= 3
  ).length;
  const due = Object.values(progressMap).filter(
    (p) => p.sm2.nextReviewDate <= new Date()
  ).length + VIOLIN_NOTES.filter((n) => !progressMap[n.id]).length;
  const totalReviews = Object.values(progressMap).reduce(
    (s, p) => s + p.totalReviews,
    0
  );
  const totalCorrect = Object.values(progressMap).reduce(
    (s, p) => s + p.correctReviews,
    0
  );
  const accuracy = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 0;

  return {
    currentNote,
    loading,
    grade,
    stats: { total: totalNotes, mastered, due, accuracy },
  };
}
