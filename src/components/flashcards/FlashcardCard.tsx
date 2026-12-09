"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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

/** The desktop layout gives the note half a wide card, so it is engraved larger there. */
const DESKTOP = "(min-width: 1280px)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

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
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => false
  );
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
    <section aria-label={t("card")} className="grid border-t md:grid-cols-2 xl:min-h-[560px]">
      <div className="flex flex-col items-center justify-center gap-2 py-6 md:pr-6">
        <p className="font-serif text-2xl leading-tight">{t("prompt")}</p>
        <div className="w-full max-w-[640px] [&_.score-pages_svg]:mx-auto">
          <ScoreViewer xml={xml} scale={desktop ? 240 : 150} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-40 xl:min-h-64" />
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-6 border-t py-6 md:border-t-0 md:border-l md:pl-6">
        {showAnswer ? (
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in">
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{t("answer")}</p>
              {played && (
                <p className="flex items-center gap-1.5 text-sm text-annotation">
                  <Check className="size-4" aria-hidden="true" />
                  {t("heardCorrect", { cents: `${played.cents > 0 ? "+" : played.cents < 0 ? "−" : "±"}${Math.abs(played.cents)}` })}
                </p>
              )}
              <span className="font-serif text-7xl leading-none text-section xl:text-8xl">{name}</span>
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
            <span className="flex size-12 items-center justify-center rounded-full bg-annotation-soft text-annotation motion-safe:animate-pulse">
              <Mic className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base">{t("playIt")}</span>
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
          <div className="flex flex-col items-center gap-4">
            <p className="max-w-xs text-center text-sm text-muted-foreground">{t("hidden")}</p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="flex min-h-12 items-center gap-3 rounded-full bg-primary px-6 text-sm text-primary-foreground transition-opacity hover:opacity-90"
            >
              {t("reveal")}
              <kbd className="font-mono text-[10px] opacity-60">{t("space")}</kbd>
            </button>
          </div>
        )}

        {showAnswer && (
          <div className="flex w-full max-w-lg flex-col items-center gap-2">
            <p className="text-xs text-muted-foreground">{played ? t("autoGrade") : t("howWell")}</p>
            <div role="group" aria-label={t("howWell")} className="grid w-full grid-cols-2 gap-1.5 xl:grid-cols-4">
              {GRADES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => grade(g.grade)}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-2 rounded-md border bg-background px-3 text-sm transition-colors",
                    suggested === g.grade
                      ? "border-annotation bg-annotation text-sheet"
                      : g.id === "again"
                        ? "hover:border-warn hover:text-warn"
                        : "hover:border-annotation hover:text-annotation"
                  )}
                >
                  {t(`grade.${g.id}`)}
                  <kbd className="font-mono text-[10px] opacity-60">{g.key}</kbd>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
