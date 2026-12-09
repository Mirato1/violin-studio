"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Hand as HandIcon, Layers, Music, Play, RotateCcw, Square, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import { pianoAttack, pianoRelease, playPiano } from "@/lib/audio/piano";
import { pianoNotesXml } from "@/lib/score/pianoNote";
import { CHORD_KEYS, DEGREES, EXERCISES, type Hand, type PianoExercise } from "@/lib/piano/exercises";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { useMidiInput } from "@/hooks/useMidiInput";
import { Keyboard, type KeyTone } from "@/components/piano/Keyboard";
import { MidiConnect } from "@/components/piano/MidiConnect";
import { PianoTabs } from "@/components/piano/PianoTabs";
import { PageHeader, PageShell, Panel } from "@/components/layout/Page";
import { cn } from "@/lib/utils";

const STEP_MS = 520;
const CHORD_FINGERS = [1, 3, 5];
/** The six short notes of the basics: one is open at a time. */
const TOPICS = ["map", "posture", "hand", "thumb", "reading", "together"] as const;

const segment = (on: boolean) =>
  cn(
    "h-10 min-w-10 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

interface Shown {
  notes: number[];
  flats: boolean;
  /** Keys held down on the MIDI keyboard right now. */
  held: number[];
}

/** Playing an exercise yourself: the next note expected, the last wrong key and the count of slips. */
interface Follow {
  index: number;
  wrong: number | null;
  mistakes: number;
}

const FOLLOW_START: Follow = { index: 0, wrong: null, mistakes: 0 };

export default function PianoPage() {
  const t = useTranslations("Piano");
  const { notation } = useNotation();
  const [exerciseId, setExerciseId] = useState<PianoExercise["id"]>("five");
  const [hand, setHand] = useState<Hand>("right");
  const [shown, setShown] = useState<Shown>({ notes: [60], flats: false, held: [] });
  /** Fingers of a chord being shown; otherwise the exercise's fingers are on the keys. */
  const [chordFingers, setChordFingers] = useState<Record<number, number> | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [follow, setFollow] = useState<Follow | null>(null);
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>("map");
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
    setFollow(null);
    const run = (i: number) => {
      if (i >= part.notes.length) {
        setStep(null);
        timer.current = null;
        return;
      }
      setStep(i);
      setShown((s) => ({ ...s, notes: [part.notes[i]], flats: exercise.flats }));
      void playPiano([part.notes[i]], 0.9).catch(() => {});
      timer.current = window.setTimeout(() => run(i + 1), STEP_MS);
    };
    run(0);
  };

  /** In follow-along, the right key moves on to the next note; any other is marked and waits. */
  const check = (midi: number) =>
    setFollow((f) => {
      if (!f || f.index >= part.notes.length) return f;
      return midi === part.notes[f.index] ? { ...f, index: f.index + 1, wrong: null } : { ...f, wrong: midi, mistakes: f.mistakes + 1 };
    });

  const press = (midi: number) => {
    stopPlayback();
    setShown((s) => ({ ...s, notes: [midi], flats: exercise.flats }));
    void playPiano([midi]).catch(() => {});
    check(midi);
  };

  const midi = useMidiInput((event) => {
    if (event.type === "off") {
      pianoRelease(event.midi);
      setShown((s) => ({ ...s, held: s.held.filter((m) => m !== event.midi) }));
      return;
    }
    stopPlayback();
    pianoAttack(event.midi, event.velocity);
    // Keys held together show as a chord; the staff keeps the last one after they are let go.
    setShown((s) => {
      const held = s.held.includes(event.midi) ? s.held : [...s.held, event.midi];
      return { notes: [...held].sort((a, b) => a - b), flats: exercise.flats, held };
    });
    check(event.midi);
  });

  const playChord = (notes: number[], flats: boolean) => {
    stopPlayback();
    setFollow(null);
    setShown((s) => ({ ...s, notes, flats }));
    setChordFingers(Object.fromEntries(notes.map((m, i) => [m, CHORD_FINGERS[i]])));
    void playPiano(notes, 1.8).catch(() => {});
  };

  const chooseExercise = (id: PianoExercise["id"]) => {
    stopPlayback();
    setChordFingers(null);
    setFollow((f) => f && FOLLOW_START);
    setExerciseId(id);
  };

  const chooseHand = (h: Hand) => {
    stopPlayback();
    setChordFingers(null);
    setFollow((f) => f && FOLLOW_START);
    setHand(h);
  };

  const startFollow = () => {
    stopPlayback();
    setChordFingers(null);
    setFollow(FOLLOW_START);
  };

  const followDone = follow != null && follow.index >= part.notes.length;
  const expected = follow && !followDone ? part.notes[follow.index] : null;
  const tones: Record<number, KeyTone> = {};
  if (follow?.wrong != null) tones[follow.wrong] = "wrong";
  if (expected != null) tones[expected] = "target";
  const followFingers: Record<number, number> = expected != null && follow ? { [expected]: part.fingers[follow.index] } : {};

  const xml = pianoNotesXml(shown.notes, shown.flats);
  const single = shown.notes.length === 1 ? shown.notes[0] : null;
  const otherName = single != null && spell(single, false).accidental ? name(single, !shown.flats, true) : null;

  const heading = (Icon: LucideIcon, text: string) => (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section">
        <Icon className="size-[18px]" />
      </span>
      {text}
    </span>
  );

  return (
    <PageShell section="piano">
      <PageHeader title={t("title")} description={t("summary")}>
        <MidiConnect midi={midi} />
        <PianoTabs />
      </PageHeader>

      <section aria-labelledby="piano-keyboard">
        <h2 id="piano-keyboard" className="sr-only">{t("keyboard")}</h2>
        <Keyboard
          active={step != null ? [part.notes[step]] : shown.notes}
          tones={tones}
          fingers={follow ? followFingers : (chordFingers ?? exerciseFingers)}
          onPress={press}
          keyLabel={(midi) => name(midi, false, midi % 12 === 0)}
          describe={(midi) => name(midi, exercise.flats, true)}
          title={t("keyboard")}
        />
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)_auto_minmax(0,1.25fr)]">
        <Panel title={heading(Music, t("staff"))}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-live="polite">
            <div className="w-44 [&_.score-pages_svg]:mx-auto">
              <ScoreViewer xml={xml} scale={110} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-32" />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="font-serif text-5xl leading-none text-section">
                {single != null ? name(single, shown.flats, true) : shown.notes.map((m) => name(m, shown.flats)).join(" · ")}
              </span>
              <span className="text-sm text-muted-foreground">
                {single == null
                  ? chordFingers && t("chordFingers")
                  : [otherName ? t("alsoCalled", { name: otherName }) : null, single === 60 ? t("middleC") : null, t(single >= 60 ? "trebleClef" : "bassClef")]
                      .filter(Boolean)
                      .join(" · ")}
              </span>
            </div>
          </div>
        </Panel>

        <Panel title={heading(HandIcon, t("exercises"))}>
          <div role="radiogroup" aria-label={t("exercise")} className="flex flex-wrap self-start rounded-3xl border p-0.5">
            {EXERCISES.map((e) => (
              <button key={e.id} type="button" role="radio" aria-checked={exerciseId === e.id} onClick={() => chooseExercise(e.id)} className={segment(exerciseId === e.id)}>
                {t(`exerciseName.${e.id}`)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            <div role="radiogroup" aria-label={t("hand")} className="flex rounded-full border p-0.5">
              {(["left", "right"] as const).map((h) => (
                <button key={h} type="button" role="radio" aria-checked={hand === h} onClick={() => chooseHand(h)} className={segment(hand === h)}>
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
            <button
              type="button"
              aria-pressed={follow != null}
              onClick={follow ? () => setFollow(null) : startFollow}
              className={cn("min-h-11 rounded-full border px-5 text-sm transition-colors", follow ? "border-annotation text-annotation" : "hover:bg-accent")}
            >
              {follow ? t("follow.exit") : t("follow.start")}
            </button>
          </div>
          <p className="font-mono text-sm leading-7">
            {part.notes.map((note, i) => (
              <span
                key={i}
                aria-current={follow && !followDone && follow.index === i ? "step" : undefined}
                className={cn(
                  "mr-3 inline-block transition-colors",
                  (step === i || (follow && !followDone && follow.index === i)) && "text-annotation underline underline-offset-4",
                  follow && i < follow.index && "text-muted-foreground"
                )}
              >
                {name(note, exercise.flats)}
                <sub className="ml-0.5 text-muted-foreground">{part.fingers[i]}</sub>
              </span>
            ))}
          </p>
          {follow && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {/* The notes done fill a short bar in the page hue while following along. */}
              <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-section-soft">
                <span
                  className="block h-full rounded-full bg-section motion-safe:transition-[width] motion-safe:duration-200"
                  style={{ width: `${(Math.min(follow.index, part.notes.length) / part.notes.length) * 100}%` }}
                />
              </span>
              <p role="status" className={cn("min-w-0 flex-1 basis-52 leading-relaxed", follow.wrong != null && !followDone && "text-destructive")}>
                {followDone
                  ? t("follow.done", { count: follow.mistakes })
                  : [
                      t("follow.progress", { done: follow.index, total: part.notes.length }),
                      follow.wrong != null
                        ? t("follow.wrong", { played: name(follow.wrong, exercise.flats, true), finger: part.fingers[follow.index] })
                        : t("follow.next", { finger: part.fingers[follow.index] }),
                    ].join(" · ")}
              </p>
              {followDone && (
                <button
                  type="button"
                  onClick={startFollow}
                  className="flex min-h-11 items-center gap-2 rounded-full border px-4 transition-colors hover:bg-accent motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-90"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  {t("follow.again")}
                </button>
              )}
            </div>
          )}
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("fingersHint")} {t(`exerciseHint.${exercise.id}`)}
          </p>
        </Panel>

        <Panel title={heading(Layers, t("chords"))}>
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th scope="col" className="pr-5 pb-1.5 font-normal">{t("key")}</th>
                  {DEGREES.map((d) => (
                    <th key={d} scope="col" className="px-1.5 pb-1.5 font-normal">{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CHORD_KEYS.map((k) => (
                  <tr key={k.id} className="border-t">
                    <th scope="row" className="py-1.5 pr-5 text-left font-normal whitespace-nowrap">{t(`exerciseName.${k.id}`)}</th>
                    {k.chords.map((chord, i) => (
                      <td key={i} className="px-1.5 py-1.5">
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
          {/* w-0 + min-w-full: the text wraps to the width of the table instead of widening the column. */}
          <p className="w-0 min-w-full text-xs leading-relaxed text-muted-foreground">{t("chordsDescription")}</p>
        </Panel>

        <Panel title={heading(BookOpen, t("basics"))}>
          <div className="grid grid-cols-2 gap-1.5">
            {TOPICS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={topic === id}
                aria-controls="piano-basics-note"
                onClick={() => setTopic(id)}
                className={cn(
                  "min-h-10 rounded-md border px-3 text-left text-[13px] leading-tight transition-colors",
                  topic === id ? "border-annotation text-annotation" : "hover:bg-accent"
                )}
              >
                {t(`topics.${id}.title`)}
              </button>
            ))}
          </div>
          <p id="piano-basics-note" key={topic} className="text-sm leading-relaxed motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in">
            {t(`topics.${topic}.body`)}
          </p>
        </Panel>
      </div>
    </PageShell>
  );
}
