"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Mic, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ViolinNote } from "@/types/violin";
import type { QualityGrade } from "@/types/flashcard";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation, toNotationFull } from "@/lib/notation";
import { singleNoteXml } from "@/lib/score/singleNote";
import { playNote } from "@/lib/audio/preview";
import { LETTERS, type Alter, type Letter } from "@/lib/theory/quiz";
import { gradeFromPlay, type ListenResult } from "@/hooks/useNoteListener";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Fingerboard } from "@/components/violin/Fingerboard";
import { cn } from "@/lib/utils";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midiName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

const ACCIDENTALS: { alter: Alter; symbol: string; id: "flat" | "natural" | "sharp" }[] = [
  { alter: -1, symbol: "♭", id: "flat" },
  { alter: 0, symbol: "♮", id: "natural" },
  { alter: 1, symbol: "♯", id: "sharp" },
];
const accSymbol = (alter: number) => (alter === 1 ? "♯" : alter === -1 ? "♭" : "");

/** A right answer moves on by itself after this pause; a wrong one waits for the reader. */
const AUTO_ADVANCE_MS = 1300;

/** Right and quick is "easy", right but slow only "good": reading fluently is the goal, not working it out. */
export function gradeForAnswer(correct: boolean, ms: number): QualityGrade {
  if (!correct) return 1;
  return ms <= 3000 ? 5 : ms <= 6000 ? 4 : 3;
}

/** The desktop layout gives the note half a wide card, so it is engraved larger there. */
const DESKTOP = "(min-width: 1280px)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export interface CardOutcome {
  correct: boolean;
  /** Time from the card appearing to the answer, or null when the reader gave up. */
  ms: number | null;
}

type Verdict =
  | { kind: "named"; step: Letter; alter: Alter; correct: boolean; ms: number }
  | { kind: "played"; cents: number; ms: number; grade: QualityGrade }
  | { kind: "skipped" };

export default function FlashcardCard({
  note,
  mode,
  listen,
  onAnswer,
  onNext,
}: {
  note: ViolinNote;
  mode: "name" | "play";
  listen: ListenResult;
  /** Called once, as soon as the card is answered (for the session's tally). */
  onAnswer: (outcome: CardOutcome) => void;
  /** Moves to the next card with the grade the answer earned. */
  onNext: (grade: QualityGrade) => void;
}) {
  const t = useTranslations("Flashcards");
  const { notation } = useNotation();
  const xml = useMemo(() => singleNoteXml(note), [note]);
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => false);
  const [accidental, setAccidental] = useState<Alter>(0);
  const [named, setNamed] = useState<Verdict | null>(null);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);

  const step = note.displayName[0] as Letter;
  const alter: Alter = note.accidental === "sharp" ? 1 : note.accidental === "flat" ? -1 : 0;

  // In play mode the microphone answers; otherwise the pad (or giving up) does.
  const played: Verdict | null =
    mode === "play" && listen.kind === "correct" ? { kind: "played", cents: listen.cents, ms: listen.elapsedMs, grade: gradeFromPlay(listen) } : null;
  const verdict = named ?? played;
  const grade: QualityGrade | null = !verdict
    ? null
    : verdict.kind === "named"
      ? gradeForAnswer(verdict.correct, verdict.ms)
      : verdict.kind === "played"
        ? verdict.grade
        : 1;
  const correct = verdict ? verdict.kind === "played" || (verdict.kind === "named" && verdict.correct) : false;

  // Tell the deck once per card.
  const reported = useRef(false);
  useEffect(() => {
    if (!verdict || reported.current) return;
    reported.current = true;
    onAnswer({ correct, ms: verdict.kind === "skipped" ? null : verdict.ms });
  }, [verdict, correct, onAnswer]);

  // Hear the note once it is answered: the sound ties the name to the pitch.
  useEffect(() => {
    if (verdict) void playNote(note.midiNumber, 0.8).catch(() => {});
  }, [verdict, note.midiNumber]);

  // Once only: the timer, the Enter key and the button can all ask for the next card.
  const advanced = useRef(false);
  const next = useCallback(() => {
    if (grade == null || advanced.current) return;
    advanced.current = true;
    onNext(grade);
  }, [grade, onNext]);

  useEffect(() => {
    if (!verdict || !correct) return;
    const timer = setTimeout(next, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [verdict, correct, next]);

  const answer = useCallback(
    (letter: Letter) => {
      if (verdict) return;
      const ms = performance.now() - shownAt.current;
      setNamed({ kind: "named", step: letter, alter: accidental, correct: letter === step && accidental === alter, ms });
    },
    [verdict, accidental, step, alter]
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]")) return;
      if (verdict) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          next();
        }
        return;
      }
      if (mode !== "name") return;
      const digit = Number(e.key);
      if (digit >= 1 && digit <= 7) return answer(LETTERS[digit - 1]);
      if (notation === "abc" && /^[a-g]$/i.test(e.key)) return answer(e.key.toUpperCase() as Letter);
      if (e.key === "-") setAccidental(-1);
      else if (e.key === "0" || e.key === "n") setAccidental(0);
      else if (e.key === "=" || e.key === "+" || e.key === "#") setAccidental(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [verdict, next, mode, answer, notation]);

  const label = (l: Letter, a: number) => toNotation(l, notation) + accSymbol(a);
  const name = toNotationFull(note.name, notation);
  const where = [
    t("onString", { string: stringToNotation(note.string, notation) }),
    note.finger === 0 ? t("open") : t("finger", { n: note.finger }),
    t("position", { position: note.position ?? 1 }),
  ].join(" · ");
  const seconds = (ms: number) => t("seconds", { n: (ms / 1000).toFixed(1) });

  return (
    <section aria-label={t("card")} className="grid border-t md:grid-cols-2 xl:min-h-[520px]">
      <div className="flex flex-col items-center justify-center gap-2 py-6 md:pr-6">
        <p className="font-serif text-2xl leading-tight">{t("prompt")}</p>
        <div className="w-full max-w-[640px] [&_.score-pages_svg]:mx-auto">
          <ScoreViewer xml={xml} scale={desktop ? 240 : 150} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-40 xl:min-h-64" />
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-center justify-center gap-5 border-t py-6 md:border-t-0 md:border-l md:pl-6">
        {verdict ? (
          <div aria-live="polite" className="flex w-full flex-col items-center gap-5 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in">
            <p
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm",
                correct ? "bg-annotation-soft text-annotation" : "bg-destructive/10 text-destructive"
              )}
            >
              {correct ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
              {verdict.kind === "named" && verdict.correct && t("correct", { time: seconds(verdict.ms) })}
              {verdict.kind === "named" && !verdict.correct && t("wrong", { answer: label(verdict.step, verdict.alter) })}
              {verdict.kind === "played" && t("heardCorrect", { cents: `${verdict.cents > 0 ? "+" : verdict.cents < 0 ? "−" : "±"}${Math.abs(verdict.cents)}`, time: seconds(verdict.ms) })}
              {verdict.kind === "skipped" && t("skipped")}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
              <div className="flex flex-col items-center gap-2 sm:items-start">
                <span className="font-serif text-7xl leading-none text-section xl:text-8xl">{name}</span>
                <span className="text-sm text-muted-foreground">{where}</span>
                <button
                  type="button"
                  onClick={() => void playNote(note.midiNumber).catch(() => {})}
                  className="flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm hover:bg-accent"
                >
                  <Volume2 className="size-4" aria-hidden="true" />
                  {t("listen")}
                </button>
              </div>
              <Fingerboard
                string={note.string}
                midi={note.midiNumber}
                finger={Number(note.finger)}
                label={`${name}: ${where}`}
                stringLabel={(s) => stringToNotation(s, notation)}
              />
            </div>

            <button
              type="button"
              onClick={next}
              className="flex min-h-12 items-center gap-3 rounded-full bg-primary px-6 text-sm text-primary-foreground transition-opacity hover:opacity-90"
            >
              {t("next")}
              <ArrowRight className="size-4" aria-hidden="true" />
              <kbd className="font-mono text-[10px] opacity-60">Enter</kbd>
            </button>
            {correct && <p className="-mt-3 text-xs text-muted-foreground">{t("autoNext")}</p>}
          </div>
        ) : mode === "play" ? (
          <div role="status" className="flex min-h-24 flex-col items-center justify-center gap-2 text-sm">
            <span className="flex size-12 items-center justify-center rounded-full bg-annotation-soft text-annotation motion-safe:animate-pulse">
              <Mic className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base">{t("playIt")}</span>
            {listen.kind === "wrong" && <span className="text-warn">{t("heardWrong", { note: toNotationFull(midiName(listen.heard), notation) })}</span>}
            {listen.kind === "listening" && listen.heard != null && (
              <span className="font-mono text-xs text-muted-foreground">{toNotationFull(midiName(listen.heard), notation)}</span>
            )}
            <button
              type="button"
              onClick={() => setNamed({ kind: "skipped" })}
              className="mt-1 min-h-11 px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("giveUp")}
            </button>
          </div>
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-4">
            <p className="text-center text-sm text-muted-foreground">{t("namePrompt")}</p>
            <div role="radiogroup" aria-label={t("accidentalLabel")} className="flex gap-1.5">
              {ACCIDENTALS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={accidental === a.alter}
                  aria-label={t(`accName.${a.id}`)}
                  onClick={() => setAccidental(a.alter)}
                  className={cn(
                    "flex size-12 items-center justify-center rounded-full border font-serif text-xl transition-colors",
                    accidental === a.alter ? "border-annotation bg-annotation-soft text-annotation" : "text-muted-foreground hover:bg-accent"
                  )}
                >
                  {a.symbol}
                </button>
              ))}
            </div>
            <div role="group" aria-label={t("answerPad")} className="grid w-full grid-cols-4 gap-1.5 sm:grid-cols-7">
              {LETTERS.map((l, i) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => answer(l)}
                  className="flex h-16 min-w-0 flex-col items-center justify-center rounded-md border bg-background font-serif text-2xl leading-none transition-colors hover:border-annotation hover:text-annotation"
                >
                  <span>{label(l, accidental)}</span>
                  <span aria-hidden="true" className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setNamed({ kind: "skipped" })}
              className="min-h-11 px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("giveUp")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
