"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import { playPiano } from "@/lib/audio/piano";
import { pianoNotesXml } from "@/lib/score/pianoNote";
import { CHORD_KEYS, DEGREES, EXERCISES, type Hand, type PianoExercise } from "@/lib/piano/exercises";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Keyboard } from "@/components/piano/Keyboard";
import { cn } from "@/lib/utils";

const STEP_MS = 520;
const CHORD_FINGERS = [1, 3, 5];

const segment = (on: boolean) =>
  cn(
    "h-9 min-w-9 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

interface Shown {
  notes: number[];
  flats: boolean;
}

export default function PianoPage() {
  const t = useTranslations("Piano");
  const { notation } = useNotation();
  const [exerciseId, setExerciseId] = useState<PianoExercise["id"]>("five");
  const [hand, setHand] = useState<Hand>("right");
  const [shown, setShown] = useState<Shown>({ notes: [60], flats: false });
  /** Fingers of a chord being shown; otherwise the exercise's fingers are on the keys. */
  const [chordFingers, setChordFingers] = useState<Record<number, number> | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  const exercise = EXERCISES.find((e) => e.id === exerciseId) ?? EXERCISES[0];
  const part = exercise[hand];

  const exerciseFingers: Record<number, number> = {};
  part.notes.forEach((midi, i) => {
    exerciseFingers[midi] ??= part.fingers[i];
  });

  const name = (midi: number, flats: boolean, octave = false) => {
    const s = spell(midi, flats);
    return toNotation(s.display, notation) + (octave ? s.octave : "");
  };

  const stopPlayback = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    setStep(null);
  };
  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  }, []);

  const playExercise = () => {
    stopPlayback();
    setChordFingers(null);
    const run = (i: number) => {
      if (i >= part.notes.length) {
        setStep(null);
        timer.current = null;
        return;
      }
      setStep(i);
      setShown({ notes: [part.notes[i]], flats: exercise.flats });
      void playPiano([part.notes[i]], 0.9).catch(() => {});
      timer.current = window.setTimeout(() => run(i + 1), STEP_MS);
    };
    run(0);
  };

  const press = (midi: number) => {
    stopPlayback();
    setShown({ notes: [midi], flats: exercise.flats });
    void playPiano([midi]).catch(() => {});
  };

  const playChord = (notes: number[], flats: boolean) => {
    stopPlayback();
    setShown({ notes, flats });
    setChordFingers(Object.fromEntries(notes.map((m, i) => [m, CHORD_FINGERS[i]])));
    void playPiano(notes, 1.8).catch(() => {});
  };

  const chooseExercise = (id: PianoExercise["id"]) => {
    stopPlayback();
    setChordFingers(null);
    setExerciseId(id);
  };

  const xml = useMemo(() => pianoNotesXml(shown.notes, shown.flats), [shown]);
  const single = shown.notes.length === 1 ? shown.notes[0] : null;
  const otherName = single != null && spell(single, false).accidental ? name(single, !shown.flats, true) : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>

      <section aria-labelledby="piano-keyboard" className="flex flex-col gap-5">
        <h2 id="piano-keyboard" className="sr-only">{t("keyboard")}</h2>
        <Keyboard
          active={step != null ? [part.notes[step]] : shown.notes}
          fingers={chordFingers ?? exerciseFingers}
          onPress={press}
          keyLabel={(midi) => name(midi, false, midi % 12 === 0)}
          describe={(midi) => name(midi, exercise.flats, true)}
          title={t("keyboard")}
        />

        <div className="flex flex-wrap items-center gap-x-10 gap-y-4" aria-live="polite">
          <div className="w-44 [&_.score-pages_svg]:mx-auto">
            <ScoreViewer xml={xml} scale={110} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-32" />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-serif text-5xl leading-none">
              {single != null ? name(single, shown.flats, true) : shown.notes.map((m) => name(m, shown.flats)).join(" · ")}
            </span>
            <span className="text-sm text-muted-foreground">
              {single == null
                ? t("chordFingers")
                : [otherName ? t("alsoCalled", { name: otherName }) : null, single === 60 ? t("middleC") : null, t(single >= 60 ? "trebleClef" : "bassClef")]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="piano-exercises" className="flex flex-col gap-4 border-t pt-6">
        <h2 id="piano-exercises" className="font-serif text-3xl">{t("exercises")}</h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div role="radiogroup" aria-label={t("exercise")} className="flex flex-wrap rounded-3xl border p-0.5">
            {EXERCISES.map((e) => (
              <button key={e.id} type="button" role="radio" aria-checked={exerciseId === e.id} onClick={() => chooseExercise(e.id)} className={segment(exerciseId === e.id)}>
                {t(`exerciseName.${e.id}`)}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label={t("hand")} className="flex rounded-full border p-0.5">
            {(["left", "right"] as const).map((h) => (
              <button
                key={h}
                type="button"
                role="radio"
                aria-checked={hand === h}
                onClick={() => {
                  stopPlayback();
                  setChordFingers(null);
                  setHand(h);
                }}
                className={segment(hand === h)}
              >
                {t(`hands.${h}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={step != null ? stopPlayback : playExercise}
            className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm text-primary-foreground"
          >
            {step != null ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
            {step != null ? t("stop") : t("play")}
          </button>
        </div>
        <p className="font-mono text-sm">
          {part.notes.map((midi, i) => (
            <span key={i} className={cn("mr-3 inline-block", step === i && "text-annotation")}>
              {name(midi, exercise.flats)}
              <sub className="ml-0.5 text-muted-foreground">{part.fingers[i]}</sub>
            </span>
          ))}
        </p>
        <p className="max-w-2xl text-sm leading-relaxed">
          {t("fingersHint")} {t(`exerciseHint.${exercise.id}`)}
        </p>
      </section>

      <section aria-labelledby="piano-chords" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="piano-chords" className="font-serif text-3xl">{t("chords")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("chordsDescription")}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th scope="col" className="py-2 pr-6 font-normal">{t("key")}</th>
                {DEGREES.map((d) => (
                  <th key={d} scope="col" className="px-1.5 py-2 font-normal">{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CHORD_KEYS.map((k) => (
                <tr key={k.id} className="border-t">
                  <th scope="row" className="py-2 pr-6 text-left font-normal whitespace-nowrap">{t(`exerciseName.${k.id}`)}</th>
                  {k.chords.map((chord, i) => (
                    <td key={i} className="px-1.5 py-2">
                      <button
                        type="button"
                        onClick={() => playChord(chord, k.flats)}
                        aria-pressed={shown.notes.length === 3 && shown.notes.every((m, j) => m === chord[j])}
                        className={cn(
                          "min-h-11 rounded-full border px-3.5 whitespace-nowrap transition-colors",
                          shown.notes.length === 3 && shown.notes.every((m, j) => m === chord[j]) ? "border-annotation text-annotation" : "hover:bg-accent"
                        )}
                      >
                        {chord.map((m) => name(m, k.flats)).join(" ")}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="piano-basics" className="flex flex-col gap-5 border-t pt-6">
        <h2 id="piano-basics" className="font-serif text-3xl">{t("basics")}</h2>
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {(["map", "posture", "hand", "thumb", "reading", "together"] as const).map((topic) => (
            <div key={topic} className="flex flex-col gap-1.5">
              <h3 className="font-serif text-xl">{t(`topics.${topic}.title`)}</h3>
              <p className="text-sm leading-relaxed">{t(`topics.${topic}.body`)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
