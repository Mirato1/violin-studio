"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Mic } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ViolinNote } from "@/types/violin";
import type { QualityGrade } from "@/types/flashcard";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotationFull } from "@/lib/notation";
import { singleNoteXml } from "@/lib/score/singleNote";
import { gradeFromPlay, type ListenResult } from "@/hooks/useNoteListener";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Fingerboard } from "@/components/violin/Fingerboard";
import { cn } from "@/lib/utils";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midiName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

const GRADES: { grade: QualityGrade; key: string; id: "again" | "hard" | "good" | "easy" }[] = [
  { grade: 1, key: "1", id: "again" },
  { grade: 2, key: "2", id: "hard" },
  { grade: 3, key: "3", id: "good" },
  { grade: 5, key: "4", id: "easy" },
];

const AUTO_ADVANCE_MS = 1800;

export default function FlashcardCard({
  note,
  mode,
  listen,
  onGrade,
}: {
  note: ViolinNote;
  mode: "reveal" | "play";
  listen: ListenResult;
  onGrade: (grade: QualityGrade) => void;
}) {
  const t = useTranslations("Flashcards");
  const { notation } = useNotation();
  const [revealed, setRevealed] = useState(false);
  const xml = useMemo(() => singleNoteXml(note), [note]);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const played = mode === "play" && listen.kind === "correct" ? listen : null;
  const suggested = played ? gradeFromPlay(played) : null;
  const showAnswer = revealed || !!played;

  // A correct played answer grades itself after a short pause (any grade key overrides it).
  useEffect(() => {
    if (suggested == null) return;
    advanceTimer.current = setTimeout(() => onGrade(suggested), AUTO_ADVANCE_MS);
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, [suggested, onGrade]);

  const grade = (g: QualityGrade) => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    onGrade(g);
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      if (!showAnswer && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
        return;
      }
      const g = showAnswer && GRADES.find((x) => x.key === e.key);
      if (g) grade(g.grade);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const name = toNotationFull(note.name, notation);
  const where = [
    t("onString", { string: stringToNotation(note.string, notation) }),
    note.finger === 0 ? t("open") : t("finger", { n: note.finger }),
    t("position", { position: note.position ?? 1 }),
  ].join(" · ");

  return (
    <section
      aria-label={t("card")}
      className="flex w-full flex-col items-center gap-6 border bg-sheet px-4 py-8 shadow-[0_1px_0_var(--border),0_22px_44px_-30px_oklch(21%_0.012_70/0.28)] sm:px-10 dark:shadow-none"
    >
      <p className="text-sm text-muted-foreground">{t("prompt")}</p>

      <div className="w-full max-w-[420px] [&_.score-pages_svg]:mx-auto">
        <ScoreViewer xml={xml} scale={150} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-40" />
      </div>

      {showAnswer ? (
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          <div className="flex flex-col items-center gap-1.5 sm:items-start">
            {played && (
              <p className="flex items-center gap-1.5 text-sm text-annotation">
                <Check className="size-4" aria-hidden="true" />
                {t("heardCorrect", { cents: `${played.cents > 0 ? "+" : played.cents < 0 ? "−" : "±"}${Math.abs(played.cents)}` })}
              </p>
            )}
            <span className="font-serif text-6xl leading-none">{name}</span>
            <span className="text-sm text-muted-foreground">{where}</span>
          </div>
          <Fingerboard
            string={note.string}
            midi={note.midiNumber}
            finger={Number(note.finger)}
            label={`${name}: ${where}`}
            stringLabel={(s) => stringToNotation(s, notation)}
          />
        </div>
      ) : mode === "play" ? (
        <div role="status" className="flex min-h-24 flex-col items-center justify-center gap-2 text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            <Mic className="size-4 text-annotation" aria-hidden="true" />
            {t("playIt")}
          </span>
          {listen.kind === "wrong" && (
            <span className="text-warn">{t("heardWrong", { note: toNotationFull(midiName(listen.heard), notation) })}</span>
          )}
          {listen.kind === "listening" && listen.heard != null && (
            <span className="font-mono text-xs text-muted-foreground">{toNotationFull(midiName(listen.heard), notation)}</span>
          )}
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="mt-1 min-h-11 px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("giveUp")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm transition-colors hover:bg-accent"
        >
          {t("reveal")}
          <kbd className="font-mono text-[10px] text-muted-foreground">{t("space")}</kbd>
        </button>
      )}

      {showAnswer && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-xs text-muted-foreground">{played ? t("autoGrade") : t("howWell")}</p>
          <div role="group" aria-label={t("howWell")} className="flex flex-wrap justify-center gap-1.5">
            {GRADES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => grade(g.grade)}
                className={cn(
                  "flex min-h-11 min-w-24 items-center justify-center gap-2 rounded-full border px-4 text-sm transition-colors",
                  suggested === g.grade
                    ? "border-annotation bg-annotation text-sheet"
                    : g.id === "again"
                      ? "hover:border-warn hover:text-warn"
                      : "hover:bg-accent"
                )}
              >
                {t(`grade.${g.id}`)}
                <kbd className="font-mono text-[10px] opacity-60">{g.key}</kbd>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
