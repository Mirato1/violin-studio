"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  Hand,
  Keyboard,
  Mic,
  LoaderCircle,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Target,
  Timer,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { TimeMapEntry } from "verovio";
import { findCatalogEntry } from "@/data/catalog";
import { VIOLIN_NOTES, findNoteByMidi } from "@/data/violinNotes";
import { useNotation } from "@/contexts/NotationContext";
import { usePractice } from "@/hooks/usePractice";
import { useNoteListener, type ListenResult } from "@/hooks/useNoteListener";
import { stringToNotation, toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import { playNote } from "@/lib/audio/preview";
import { buildTimeline, type Timeline, type TimelineNote } from "@/lib/practice/timeline";
import { keyName } from "@/lib/score/keys";
import { keyAlterations, keySignatureLetters, melodyToMusicXml } from "@/lib/score/melody";
import { extractPart, noteMidis, readScoreFile, stampIds } from "@/lib/score/musicxml";
import {
  LETTERS,
  analyzeScore,
  excerptMeasures,
  isCorrect,
  pickQuestion,
  walkQuestion,
  type Alter,
  type Answer,
  type Letter,
  type Question,
  type QuizNote,
  type ScoreFacts,
} from "@/lib/theory/quiz";
import { Panel } from "@/components/layout/Page";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { measureLayout, type ScoreLayout } from "@/components/score/layout";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { PiecePicker, type TheoryPiece } from "./PiecePicker";
import { QuizFingerboard, type FingerboardDot } from "./QuizFingerboard";

export type { TheoryPiece };

const MIN_BPM = 30;
const MAX_BPM = 200;
const BPM_STEP = 5;

const SEQUENCE_LENGTH = 4;
/** Engraving size of the excerpt on a desktop: large, it is the centre of the page. */
const SCORE_SCALE = 84;
/** Engraving size on tablets and phones, where the column is narrower. */
const COMPACT_SCORE_SCALE = 72;
const MIN_SCORE_SCALE = 60;
/** Room kept under the excerpt for the answer pad (or the verdict). */
const ROOM_BELOW = 190;

/**
 * A dense excerpt can run to three systems and push the answer pad off-screen.
 * Returns a smaller engraving size to try when the excerpt doesn't fit above the pad, else null.
 */
function smallerScale(container: HTMLElement, scale: number): number | null {
  if (!window.matchMedia("(min-width: 1280px)").matches && scale > COMPACT_SCORE_SCALE) return COMPACT_SCORE_SCALE;
  if (scale <= MIN_SCORE_SCALE) return null;
  const top = container.getBoundingClientRect().top + window.scrollY;
  const room = window.innerHeight - top - ROOM_BELOW;
  // No use shrinking when the excerpt starts too far down to fit anyway (phones).
  if (room < 180 || container.scrollHeight <= room) return null;
  return Math.max(MIN_SCORE_SCALE, Math.round(scale * 0.82));
}

const STORAGE_KEY = "violin-studio-theory";
const ACCIDENTALS: { alter: Alter; symbol: string; id: "flat" | "natural" | "sharp" }[] = [
  { alter: -1, symbol: "♭", id: "flat" },
  { alter: 0, symbol: "♮", id: "natural" },
  { alter: 1, symbol: "♯", id: "sharp" },
];
const SEMITONE: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A named note placed in the octave closest to `near` (a guess is read in the register it was asked in). */
function guessMidi(step: Letter, alter: number, near: number) {
  const pc = SEMITONE[step] + alter;
  return Math.round((near - pc) / 12) * 12 + pc;
}

/** The single-note card for a note of a piece: the same spelling when the deck has it, else the same pitch. */
function deckCardFor(n: QuizNote): string | null {
  const name = `${n.step}${n.alter === 1 ? "#" : n.alter === -1 ? "b" : ""}${n.octave}`;
  return (VIOLIN_NOTES.find((v) => v.name === name) ?? findNoteByMidi(n.midi))?.id ?? null;
}

const accSymbol = (alter: number) => (alter === 1 ? "♯" : alter === -1 ? "♭" : "");

/** Seconds per note to choose from against the clock. */
const TIME_LIMITS = [2, 4, 6] as const;

interface Settings {
  pieceId: string;
  length: 1 | typeof SEQUENCE_LENGTH;
  withAccidentals: boolean;
  /** Read the whole piece in order, bar by bar, instead of random stretches. */
  walk: boolean;
  /** Answer by playing the note on the violin (the microphone listens) instead of the pad. */
  byEar: boolean;
  /** Against the clock: each marked note must be answered within `seconds`. */
  timed: boolean;
  seconds: (typeof TIME_LIMITS)[number];
}

function loadSettings(fallbackId: string): Settings {
  const defaults: Settings = { pieceId: fallbackId, length: 1, withAccidentals: true, walk: false, byEar: false, timed: false, seconds: 4 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

/** How far each piece has been read in order: the index of the next note, by piece id. */
const WALK_KEY = "violin-studio-reading-walk";
function loadWalk(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(WALK_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function saveWalk(walk: Record<string, number>) {
  try {
    localStorage.setItem(WALK_KEY, JSON.stringify(walk));
  } catch {
    // Storage blocked: the place in the piece just won't be remembered.
  }
}

async function loadPiece(id: string): Promise<string> {
  const entry = findCatalogEntry(id);
  if (entry) {
    if ("melody" in entry.source) return melodyToMusicXml(entry.source.melody);
    const res = await fetch(`/catalog/${entry.source.file}`);
    if (!res.ok) throw new Error("not_found");
    return extractPart(await readScoreFile(await res.arrayBuffer()), entry.source.partIndex);
  }
  const res = await fetch(`/api/scores/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error("not_found");
  return ((await res.json()) as { musicxml: string }).musicxml;
}

const segment = (on: boolean) =>
  cn(
    "h-9 rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

export function TheoryTrainer({
  pieces,
  practising = [],
  start = null,
}: {
  pieces: TheoryPiece[];
  /** Pieces practised lately, most recent first: offered first, and the default with no choice saved. */
  practising?: string[];
  /** Opened from a score: read that piece in order from this bar (index in document order). */
  start?: { pieceId: string; bar: number } | null;
}) {
  const t = useTranslations("Theory");
  const locale = useLocale() as Locale;
  const { notation } = useNotation();

  const [settings, setSettings] = useState<Settings>(() => ({ pieceId: pieces[0]?.id ?? "", length: 1, withAccidentals: true, walk: false, byEar: false, timed: false, seconds: 4 }));
  const [walk, setWalk] = useState<Record<string, number>>({});
  const walkPos = walk[settings.pieceId] ?? 0;
  const [loaded, setLoaded] = useState<{ id: string; xml: string; facts: ScoreFacts } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [accidental, setAccidental] = useState<Alter>(0);
  const [layout, setLayout] = useState<ScoreLayout | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0, best: 0 });
  /** Engraving size found to fit the screen, remembered per piece (dense pieces stay smaller). */
  const [fitted, setFitted] = useState<{ id: string; scale: number } | null>(null);
  const scale = fitted?.id === settings.pieceId ? fitted.scale : SCORE_SCALE;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  /** MIDI of the note sounding during playback, for the fingerboard. */
  const [sounding, setSounding] = useState<number | null>(null);
  /** The letter being hovered on the answer pad, previewed on the fingerboard. */
  const [preview, setPreview] = useState<Letter | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const layoutRef = useRef<ScoreLayout | null>(null);
  const excerptRef = useRef<string | null>(null);

  // Restore the last piece and mode (browser-only, so after mount).
  // A score sent here a bar to start from; it is applied once that piece has loaded.
  const pendingBar = useRef<{ pieceId: string; bar: number } | null>(null);
  useEffect(() => {
    const fallback = practising.find((id) => pieces.some((p) => p.id === id)) ?? pieces[0]?.id ?? "";
    const saved = loadSettings(fallback);
    if (!pieces.some((p) => p.id === saved.pieceId)) saved.pieceId = fallback;
    if (start && pieces.some((p) => p.id === start.pieceId)) {
      saved.pieceId = start.pieceId;
      saved.walk = true;
      pendingBar.current = start;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setSettings(saved);
    setWalk(loadWalk());
    // Hydrate once per visit: later changes come from the reader, not from the props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setWalkPos = useCallback(
    (pos: number) =>
      setWalk((prev) => {
        const next = { ...prev, [settings.pieceId]: pos };
        saveWalk(next);
        return next;
      }),
    [settings.pieceId]
  );

  const update = (patch: Partial<Settings>) =>
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage blocked: the choice just won't be remembered.
      }
      return next;
    });

  useEffect(() => {
    if (!settings.pieceId) return;
    let cancelled = false;
    loadPiece(settings.pieceId).then(
      (raw) => {
        if (cancelled) return;
        const xml = stampIds(raw);
        const facts = analyzeScore(xml);
        // Opened from a score: start reading at its bar, the first note on or after it.
        const pending = pendingBar.current;
        if (pending?.pieceId === settings.pieceId) {
          pendingBar.current = null;
          const index = facts.notes.findIndex((n) => n.measure >= pending.bar);
          setWalk((prev) => {
            const next = { ...prev, [pending.pieceId]: index === -1 ? 0 : index };
            saveWalk(next);
            return next;
          });
        }
        setLoaded({ id: settings.pieceId, xml, facts });
      },
      () => !cancelled && setFailed(settings.pieceId)
    );
    return () => {
      cancelled = true;
    };
  }, [settings.pieceId]);

  const current = loaded?.id === settings.pieceId ? loaded : null;

  // Playback of the excerpt: a band follows the sounding note and the fingerboard shows where it's played.
  const time = current?.facts.time;
  const beat = !time ? 1 : time[1] === 8 && time[0] % 3 === 0 ? 1.5 : 4 / time[1];
  const onFrame = useCallback((q: number, active: TimelineNote[]) => {
    const note = q >= 0 ? active[0] : undefined;
    const l = layoutRef.current;
    const box = note && l?.notes.get(note.id);
    const staff = note && l?.staves.get(l.noteMeasure.get(note.id) ?? "");
    const el = cursorRef.current;
    if (el) {
      if (box && staff) {
        el.style.opacity = "1";
        el.style.transform = `translate(${box.x - 6}px, ${staff.y - 16}px)`;
        el.style.width = `${box.w + 12}px`;
        el.style.height = `${staff.h + 32}px`;
      } else {
        el.style.opacity = "0";
      }
    }
    const midi = note?.midi ?? null;
    setSounding((prev) => (prev === midi ? prev : midi));
  }, []);
  const practice = usePractice(timeline, beat, onFrame);
  const { stop: stopPlayback } = practice;
  const togglePlayback = useCallback(() => {
    if (practice.playing) practice.stop();
    else void practice.play();
  }, [practice]);

  const newQuestion = useCallback(
    (avoid?: string) => {
      if (!current) return;
      stopPlayback();
      setQuestion(
        settings.walk
          ? walkQuestion(current.facts, walkPos)
          : pickQuestion(current.facts, settings.length, { preferAltered: settings.withAccidentals, avoid })
      );
      setAnswers([]);
      setAccidental(0);
      setPreview(null);
      setLayout(null);
      setTimeline(null);
    },
    [current, settings.length, settings.withAccidentals, settings.walk, walkPos, stopPlayback]
  );

  // On to the next question: a fresh random one, or (reading in order) the stretch after this one.
  // Moving the place in the piece changes `newQuestion`, which the effect below turns into the question.
  const goNext = useCallback(() => {
    if (!question) return;
    if (settings.walk) setWalkPos(walkPos + question.notes.length);
    else newQuestion(question.notes[0].id);
  }, [question, settings.walk, setWalkPos, walkPos, newQuestion]);

  // A fresh question whenever the piece or the kind of question changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from the loaded score
    newQuestion();
  }, [newQuestion]);

  const excerpt = useMemo(() => {
    if (!current || !question) return null;
    try {
      return excerptMeasures(current.xml, question.from, question.to);
    } catch {
      return null;
    }
  }, [current, question]);
  useEffect(() => {
    excerptRef.current = excerpt;
  }, [excerpt]);

  const walkFinished = settings.walk && !!current && current.facts.notes.length > 0 && walkPos >= current.facts.notes.length;
  const cursor = answers.length;
  const done = !!question && cursor >= question.notes.length;
  const results = useMemo(
    () => question?.notes.map((n, i) => (answers[i] ? isCorrect(n, answers[i], settings.withAccidentals) : null)) ?? [],
    [question, answers, settings.withAccidentals]
  );

  // Colour the asked-about notes in the engraving.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !question || !layout) return;
    question.notes.forEach((n, i) => {
      const el = container.querySelector(`g.note[id="${n.id}"]`);
      if (!el) return;
      el.classList.toggle("is-quiz-target", results[i] == null);
      el.classList.toggle("is-quiz-current", i === cursor);
      el.classList.toggle("is-quiz-right", results[i] === true);
      el.classList.toggle("is-quiz-wrong", results[i] === false);
    });
  }, [question, layout, results, cursor]);

  const noteLabel = useCallback(
    (step: Letter, alter: number) => toNotation(step, notation) + accSymbol(alter),
    [notation]
  );

  /** A wrong note held on the violin before the right one, for the note being asked. */
  const missRef = useRef<number | null>(null);

  /** Settle the note under the cursor, however it was answered (pad, violin, clock or skipped). */
  const record = useCallback(
    (answer: Answer) => {
      if (!question || done) return;
      const note = question.notes[cursor];
      const next = [...answers, answer];
      setAnswers(next);
      missRef.current = null;
      // A note misread in a piece goes back to the single-note cards, due right away.
      const card = !isCorrect(note, answer, settings.withAccidentals) && deckCardFor(note);
      if (card) void fetch("/api/flashcards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lapse: card }) }).catch(() => {});
      setAccidental(0);
      setPreview(null);
      // Sound it, except while the microphone listens: it would hear the app instead of the violin.
      if (!settings.byEar) void playNote(note.midi, 0.7).catch(() => {});

      if (next.length === question.notes.length) {
        const rights = question.notes.filter((n, i) => isCorrect(n, next[i], settings.withAccidentals)).length;
        const allRight = rights === question.notes.length;
        setStats((s) => {
          const streak = allRight ? s.streak + 1 : 0;
          return { right: s.right + rights, total: s.total + question.notes.length, streak, best: Math.max(s.best, streak) };
        });
      }
    },
    [question, done, cursor, answers, settings.withAccidentals, settings.byEar]
  );

  const submit = useCallback(
    (step: Letter) => {
      if (!question || done) return;
      record({ step, alter: settings.withAccidentals ? accidental : question.notes[cursor].alter });
    },
    [question, done, cursor, accidental, settings.withAccidentals, record]
  );

  // Answering on the violin: the marked note must be held in tune at its octave. A wrong note held first
  // is remembered (it makes the answer wrong) and the reader keeps going until the right one sounds.
  // The note just played may still ring as the next one is asked: that is not a wrong answer.
  const expected = settings.byEar && question && !done && !practice.playing ? question.notes[cursor] : null;
  const previousMidi = question && cursor > 0 ? question.notes[cursor - 1].midi : null;
  const onHeard = (result: ListenResult) => {
    if (!expected) return;
    if (result.kind === "wrong") {
      if (result.heard !== previousMidi && missRef.current == null) missRef.current = result.heard;
      return;
    }
    if (result.kind === "correct") record({ step: expected.step, alter: expected.alter, heard: missRef.current ?? expected.midi });
  };
  const listener = useNoteListener(expected?.midi ?? null, { round: expected ? `${expected.id}-${cursor}` : undefined, onResult: onHeard });
  const { enable: enableMic, disable: disableMic } = listener;
  useEffect(() => {
    if (settings.byEar) void enableMic();
    else disableMic();
  }, [settings.byEar, enableMic, disableMic]);

  // Against the clock (when switched on): each marked note has a few seconds before it counts as missed.
  const timerOn = settings.timed && !!question && !done && !practice.playing;
  useEffect(() => {
    if (!timerOn) return;
    const id = setTimeout(() => {
      const note = question!.notes[cursor];
      record({ step: note.step, alter: note.alter, missed: "time" });
    }, settings.seconds * 1000);
    return () => clearTimeout(id);
  }, [timerOn, question, cursor, settings.seconds, record]);

  const listen = useCallback(() => {
    question?.notes.forEach((n, i) => setTimeout(() => void playNote(n.midi, 0.55).catch(() => {}), i * 520));
  }, [question]);

  // Keyboard: 1–7 (or the letters, in ABC mode) answer; - 0 = pick the accidental; Enter moves on.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if (e.key === "p" || e.key === "P") return togglePlayback();
      if (done) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goNext();
        }
        return;
      }
      // Answering on the violin: the pad's keys stay quiet.
      if (settings.byEar) return;
      const digit = Number(e.key);
      if (digit >= 1 && digit <= 7) return submit(LETTERS[digit - 1]);
      if (notation === "abc" && /^[a-g]$/i.test(e.key)) return submit(e.key.toUpperCase() as Letter);
      if (!settings.withAccidentals) return;
      if (e.key === "-") setAccidental(-1);
      else if (e.key === "0" || e.key === "n") setAccidental(0);
      else if (e.key === "=" || e.key === "+" || e.key === "#") setAccidental(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, goNext, submit, notation, settings.withAccidentals, settings.byEar, togglePlayback]);

  const onRendered = (container: HTMLDivElement, timemap: TimeMapEntry[]) => {
    const smaller = smallerScale(container, scale);
    if (smaller) return setFitted({ id: settings.pieceId, scale: smaller });
    containerRef.current = container;
    const l = measureLayout(container);
    layoutRef.current = l;
    setLayout(l);
    if (excerptRef.current) setTimeline(buildTimeline(timemap, noteMidis(excerptRef.current)));
  };

  const facts = current?.facts;
  /** A pitch heard on the violin, spelled for this key, with its octave (a wrong octave is a wrong note). */
  const heardLabel = (midi: number) => {
    const s = spell(midi, (facts?.keyFifths ?? 0) < 0);
    return `${noteLabel(s.display[0] as Letter, s.accidental === "sharp" ? 1 : s.accidental === "flat" ? -1 : 0)}${s.octave}`;
  };
  const keyLetters = facts ? keySignatureLetters(facts.keyFifths) : [];
  const keyAcc = facts && facts.keyFifths < 0 ? -1 : 1;
  const keyLabel = facts ? keyName(facts.keyFifths, facts.mode, locale) : null;
  const keyLettersLabel = keyLetters.map((l) => noteLabel(l as Letter, keyAcc)).join(" · ");

  const explain = (n: QuizNote) => {
    if (!n.reason) return null;
    const acc = t(`accName.${n.alter === 1 ? "sharp" : n.alter === -1 ? "flat" : "natural"}`);
    if (n.reason === "key") return t("reason.key", { acc, key: keyLabel ?? "", letters: keyLettersLabel });
    if (n.reason === "carried") return t("reason.carried", { acc });
    return n.alter === 0 ? t("reason.writtenNatural") : t("reason.written", { acc });
  };

  const where = (n: QuizNote) => {
    const v = findNoteByMidi(n.midi);
    if (!v) return t("where.outOfRange");
    return [
      t("where.string", { string: stringToNotation(v.string, notation) }),
      v.finger === 0 ? t("where.open") : t("where.finger", { n: v.finger }),
      t("where.position", { position: v.position ?? 1 }),
    ].join(" · ");
  };

  // The fingerboard: answers so far (and wrong guesses), the letter being hovered, the note sounding.
  const dots: FingerboardDot[] = [];
  if (question) {
    const multi = question.notes.length > 1;
    question.notes.forEach((n, i) => {
      if (results[i] == null) return;
      const a = answers[i];
      if (results[i] === false) {
        // A missed note has no wrong guess to show; a played one is drawn where it was actually played.
        if (!a.missed) {
          const midi = a.heard ?? guessMidi(a.step, a.alter, n.midi);
          const label = a.heard != null ? heardLabel(a.heard) : noteLabel(a.step, a.alter);
          dots.push({ key: `w${i}`, midi, label, tone: "wrong" });
        }
      }
      dots.push({ key: `a${i}`, midi: n.midi, label: noteLabel(n.step, n.alter), tone: "answer", index: multi ? i + 1 : undefined });
    });
    if (!done && preview) {
      const alter = settings.withAccidentals ? accidental : keyAlterations(facts?.keyFifths ?? 0)[preview];
      dots.push({
        key: "preview",
        midi: guessMidi(preview, alter, question.notes[cursor].midi),
        label: noteLabel(preview, alter),
        tone: "preview",
      });
    }
  }
  if (sounding != null) dots.push({ key: "sounding", midi: sounding, label: "", tone: "playing" });

  const recent = practising.flatMap((id) => pieces.find((p) => p.id === id) ?? []).slice(0, 3);
  const accuracy = stats.total ? Math.round((stats.right / stats.total) * 100) : null;
  const statItems = [
    { label: t("stats.accuracy"), value: accuracy == null ? "—" : `${accuracy} %` },
    { label: t("stats.answered"), value: stats.total },
    { label: t("stats.streak"), value: stats.streak },
    { label: t("stats.best"), value: stats.best },
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[280px_minmax(0,1fr)_400px]">
      <Panel aria-label={t("exercise")} className="gap-4 lg:row-span-2 xl:col-start-2 xl:row-span-1 xl:row-start-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div role="radiogroup" aria-label={t("modeLabel")} className="flex rounded-full border p-0.5">
            {([1, SEQUENCE_LENGTH] as const).map((len) => (
              <button
                key={len}
                type="button"
                role="radio"
                aria-checked={!settings.walk && settings.length === len}
                onClick={() => update({ length: len, walk: false })}
                className={segment(!settings.walk && settings.length === len)}
              >
                {len === 1 ? t("mode.single") : t("mode.sequence", { n: SEQUENCE_LENGTH })}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={settings.walk} onClick={() => update({ walk: true })} className={segment(settings.walk)}>
              {t("mode.walk")}
            </button>
          </div>
          <button
            type="button"
            aria-pressed={settings.withAccidentals}
            onClick={() => update({ withAccidentals: !settings.withAccidentals })}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-4 text-[13px] transition-colors",
              settings.withAccidentals ? "border-annotation bg-annotation-soft text-annotation" : "text-muted-foreground hover:bg-accent"
            )}
          >
            <span aria-hidden="true" className="font-serif text-base leading-none">♯♭</span>
            {t("accidentals")}
          </button>

          <div role="radiogroup" aria-label={t("answerBy.label")} className="flex rounded-full border p-0.5">
            {([false, true] as const).map((byEar) => (
              <button
                key={String(byEar)}
                type="button"
                role="radio"
                aria-checked={settings.byEar === byEar}
                onClick={() => update({ byEar })}
                className={cn(segment(settings.byEar === byEar), "flex items-center gap-1.5")}
              >
                {byEar ? <Mic className="size-3.5" aria-hidden="true" /> : <Keyboard className="size-3.5" aria-hidden="true" />}
                {t(byEar ? "answerBy.play" : "answerBy.buttons")}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={settings.timed}
              onClick={() => update({ timed: !settings.timed })}
              title={t("clock.hint")}
              className={cn(
                "flex h-10 items-center gap-2 rounded-full border px-4 text-[13px] transition-colors",
                settings.timed ? "border-annotation bg-annotation-soft text-annotation" : "text-muted-foreground hover:bg-accent"
              )}
            >
              <Timer className="size-4" aria-hidden="true" />
              {t("clock.label")}
            </button>
            {settings.timed && (
              <div role="radiogroup" aria-label={t("clock.seconds")} className="flex rounded-full border p-0.5">
                {TIME_LIMITS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={settings.seconds === s}
                    onClick={() => update({ seconds: s })}
                    className={cn(segment(settings.seconds === s), "px-3 font-mono")}
                  >
                    {t("clock.perNote", { s })}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div role="group" aria-label={t("playback")} className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={togglePlayback}
              disabled={!timeline}
              aria-pressed={practice.playing}
              className="flex h-10 items-center gap-2 rounded-full border px-4 text-[13px] transition-colors hover:bg-accent disabled:opacity-50"
            >
              {practice.playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              {practice.playing ? t("stopExcerpt") : t("playExcerpt")}
            </button>
            <button
              type="button"
              aria-label={t("slower")}
              onClick={() => practice.setBpm(Math.max(MIN_BPM, practice.bpm - BPM_STEP))}
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-14 text-center font-mono text-xs" aria-live="polite">
              {t("bpm", { bpm: practice.bpm })}
            </span>
            <button
              type="button"
              aria-label={t("faster")}
              onClick={() => practice.setBpm(Math.min(MAX_BPM, practice.bpm + BPM_STEP))}
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[3.75rem] flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4">
          <p className="min-w-0 flex-1 basis-64 font-serif text-2xl leading-tight" aria-live="polite">
            {!question
              ? " "
              : done
                ? t("doneSummary", { right: results.filter(Boolean).length, total: question.notes.length })
                : question.notes.length === 1
                  ? t("prompt.single")
                  : t("prompt.sequence", { n: cursor + 1, total: question.notes.length })}
          </p>
          {question && done && (
            <div className="flex flex-wrap gap-2 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in">
              <button
                type="button"
                onClick={goNext}
                className="flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm text-primary-foreground"
              >
                {t("next")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={listen} className="flex h-11 items-center gap-2 rounded-full border px-5 text-sm hover:bg-accent">
                <Volume2 className="size-4" aria-hidden="true" />
                {t("listen")}
              </button>
            </div>
          )}
        </div>

        {settings.walk && current && current.facts.notes.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
              {walkFinished
                ? t("walk.progress", { bar: current.facts.measureCount, total: current.facts.measureCount })
                : t("walk.progress", { bar: (question?.notes[0].measure ?? 0) + 1, total: current.facts.measureCount })}
            </span>
            <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-section-soft">
              <div
                className="h-full rounded-full bg-section transition-[width] duration-300"
                style={{ width: `${Math.round((Math.min(walkPos, current.facts.notes.length) / current.facts.notes.length) * 100)}%` }}
              />
            </div>
            {walkPos > 0 && !walkFinished && (
              <button type="button" onClick={() => setWalkPos(0)} className="min-h-10 px-2 text-xs text-muted-foreground hover:text-foreground hover:underline">
                {t("walk.restart")}
              </button>
            )}
          </div>
        )}

        {failed === settings.pieceId ? (
          <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
            {t("error")}
          </p>
        ) : walkFinished ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center motion-safe:animate-in motion-safe:fade-in">
            <Check className="size-8 text-section" aria-hidden="true" />
            <p className="font-serif text-3xl leading-tight">{t("walk.done")}</p>
            <p className="max-w-sm text-sm text-muted-foreground">{t("walk.doneHint")}</p>
            <button type="button" onClick={() => setWalkPos(0)} className="mt-2 flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm text-primary-foreground">
              {t("walk.again")}
            </button>
          </div>
        ) : !excerpt || !question ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {current && !question ? t("tooShort") : t("loading")}
          </div>
        ) : (
          <ScoreViewer
            key={excerpt}
            xml={excerpt}
            scale={scale}
            loadingLabel={t("loading")}
            errorLabel={t("error")}
            onRendered={onRendered}
            className="score-quiz min-h-56 pb-8"
          >
            <span
              ref={cursorRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 rounded-sm bg-highlight opacity-0 transition-opacity"
            />
            {layout && <Markers layout={layout} question={question} cursor={cursor} results={results} label={noteLabel} />}
          </ScoreViewer>
        )}

        {timerOn && (
          // Restarts for every note: the key changes with the note being asked.
          <div key={`${question!.notes[cursor].id}-${cursor}`} aria-hidden="true" className="-mt-2 h-1 overflow-hidden rounded-full bg-warn/15">
            <div className="h-full origin-left rounded-full bg-warn" style={{ animation: `countdown ${settings.seconds}s linear forwards` }} />
          </div>
        )}

        {question && !done && settings.byEar && (
          <div role="status" className="flex flex-col items-center gap-2 border-t pt-4 text-sm">
            <span className="flex size-12 items-center justify-center rounded-full bg-annotation-soft text-annotation motion-safe:animate-pulse">
              <Mic className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base">{t(question.notes.length > 1 ? "byEar.playSequence" : "byEar.play")}</span>
            {listener.error ? (
              <span role="alert" className="text-destructive">{t(`micError.${listener.error}`)}</span>
            ) : listener.result.kind === "wrong" && listener.result.heard !== previousMidi ? (
              <span className="text-warn">{t("byEar.heardWrong", { note: heardLabel(listener.result.heard) })}</span>
            ) : listener.result.kind === "listening" && listener.result.heard != null ? (
              <span className="font-mono text-xs text-muted-foreground">{heardLabel(listener.result.heard)}</span>
            ) : null}
            <button
              type="button"
              onClick={() => {
                const note = question.notes[cursor];
                record({ step: note.step, alter: note.alter, missed: "skip" });
              }}
              className="min-h-11 px-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("byEar.skip")}
            </button>
          </div>
        )}

        {question && !done && !settings.byEar && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 border-t pt-4">
            {settings.withAccidentals && (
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
            )}
            <div role="group" aria-label={t("answerPad")} className="grid w-full max-w-2xl min-w-0 flex-1 basis-80 grid-cols-7 gap-1.5">
              {LETTERS.map((l, i) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => submit(l)}
                  onPointerEnter={() => setPreview(l)}
                  onPointerLeave={() => setPreview(null)}
                  onFocus={() => setPreview(l)}
                  onBlur={() => setPreview(null)}
                  className="flex h-16 min-w-0 flex-col items-center justify-center rounded-md border bg-background font-serif text-xl leading-none transition-colors hover:border-annotation hover:text-annotation sm:text-2xl"
                >
                  <span>{noteLabel(l, settings.withAccidentals ? accidental : 0)}</span>
                  <span aria-hidden="true" className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {question && done && (
          <div className="flex flex-col">
            <ol className={cn("grid gap-x-6", question.notes.length > 1 && "md:grid-cols-2")}>
              {question.notes.map((n, i) => {
                const ok = results[i];
                const reason = explain(n);
                return (
                  <li key={n.id} className="flex gap-3 border-t py-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-50",
                        ok ? "bg-annotation-soft text-annotation" : "bg-destructive/10 text-destructive"
                      )}
                    >
                      {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-serif text-3xl leading-none">
                          {noteLabel(n.step, n.alter)}
                          <span className="ml-0.5 font-mono text-xs text-muted-foreground">{n.octave}</span>
                        </span>
                        <span className="text-sm">
                          {ok
                            ? t("correct")
                            : answers[i].missed === "time"
                              ? t("timeUp")
                              : answers[i].missed === "skip"
                                ? t("skipped")
                                : answers[i].heard != null
                                  ? t("playedWrong", { answer: heardLabel(answers[i].heard!) })
                                  : t("wrong", { answer: noteLabel(answers[i].step, settings.withAccidentals ? answers[i].alter : 0) })}
                        </span>
                      </p>
                      {reason && <p className="text-sm text-muted-foreground">{reason}</p>}
                      <p className="text-xs text-muted-foreground">{where(n)}</p>
                      {!ok && deckCardFor(n) && (
                        <Link href="/flashcards" className="self-start text-xs text-annotation hover:underline">
                          {t("toDeck")}
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Panel>

      <aside aria-label={t("fingerboardTitle")} className="flex min-w-0 flex-col gap-4 xl:col-start-3 xl:row-start-1">
        <Panel title={<PanelTitle icon={Hand}>{t("fingerboardTitle")}</PanelTitle>}>
          <figure className="mx-auto w-full max-w-md">
            <QuizFingerboard dots={dots} stringName={(s) => stringToNotation(s, notation)} title={t("fingerboard")} />
            <figcaption className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("fingerboardHint")}</figcaption>
          </figure>
        </Panel>

        <Panel title={<PanelTitle icon={Target}>{t("session")}</PanelTitle>}>
          <dl className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {statItems.map((s, i) => (
              <div key={s.label} className="flex flex-col gap-1 border-t pt-2.5 pb-1">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className={cn("font-serif text-3xl leading-none", i === 0 && "text-section")}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </aside>

      <aside aria-label={t("settings")} className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-start-1">
        <Panel title={<PanelTitle icon={Music}>{t("piece")}</PanelTitle>}>
          {recent.length > 0 && (
            <section aria-label={t("practising")} className="flex flex-col gap-1.5">
              <h3 className="text-[11px] tracking-wide text-muted-foreground uppercase">{t("practising")}</h3>
              <ul className="flex flex-col gap-1">
                {recent.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={settings.pieceId === p.id}
                      onClick={() => update({ pieceId: p.id })}
                      className={cn(
                        "flex min-h-10 w-full items-center rounded-md border px-3 text-left text-sm transition-colors",
                        settings.pieceId === p.id ? "border-annotation bg-annotation-soft text-annotation" : "hover:bg-accent"
                      )}
                    >
                      <span className="truncate">{p.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <PiecePicker pieces={pieces} value={settings.pieceId} onChange={(id) => update({ pieceId: id })} />

          {facts && (
            <section aria-label={t("about")} className="flex flex-col gap-2">
              <h3 className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">{t("about")}</h3>
              <dl className="flex flex-col text-sm">
                <div className="flex flex-col gap-0.5 border-t py-2.5">
                  <dt className="text-xs text-muted-foreground">{t("keySignature")}</dt>
                  <dd>
                    {keyLabel ?? "—"}
                    <span className="block text-muted-foreground">
                      {keyLetters.length ? t("keyLetters", { letters: keyLettersLabel, count: keyLetters.length }) : t("noKeyLetters")}
                    </span>
                  </dd>
                </div>
                {facts.time && (
                  <div className="flex flex-col gap-0.5 border-t py-2.5">
                    <dt className="text-xs text-muted-foreground">{t("timeSignature")}</dt>
                    <dd>
                      <span className="font-mono">
                        {facts.time[0]}/{facts.time[1]}
                      </span>
                      <span className="block text-muted-foreground">
                        {t("timeExplain", { beats: facts.time[0], unit: String(facts.time[1]) })}
                      </span>
                    </dd>
                  </div>
                )}
                <div className="flex flex-col gap-0.5 border-t py-2.5">
                  <dt className="text-xs text-muted-foreground">{t("size")}</dt>
                  <dd>{t("sizeValue", { bars: facts.measureCount, notes: facts.notes.length })}</dd>
                </div>
              </dl>
              <Link href={`/scores/${settings.pieceId}`} className="flex min-h-10 items-center self-start text-sm text-annotation hover:underline">
                {t("openScore")}
              </Link>
            </section>
          )}
        </Panel>

        <p className="flex gap-2 px-1 text-xs leading-relaxed text-muted-foreground">
          <Keyboard className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t("shortcuts")}
        </p>
      </aside>
    </div>
  );
}

/** A panel title with the section's small icon tile. */
function PanelTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section">
        <Icon className="size-[18px]" />
      </span>
      {children}
    </span>
  );
}

/** Ring around the note being asked, and a label under each asked note (its number, then its name). */
function Markers({
  layout,
  question,
  cursor,
  results,
  label,
}: {
  layout: ScoreLayout;
  question: Question;
  cursor: number;
  results: (boolean | null)[];
  label: (step: Letter, alter: number) => string;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {question.notes.map((n, i) => {
        const box = layout.notes.get(n.id);
        if (!box) return null;
        const staff = layout.staves.get(layout.noteMeasure.get(n.id) ?? "");
        const cx = box.x + box.w / 2;
        const cy = box.y + box.h / 2;
        const below = Math.max(staff ? staff.y + staff.h : 0, box.y + box.h) + 14;
        const size = Math.max(box.w, box.h) + 14;
        const result = results[i];
        return (
          <div key={n.id}>
            {i === cursor && (
              <span
                className="absolute rounded-full border-2 border-annotation motion-safe:animate-pulse"
                style={{ left: cx - size / 2, top: cy - size / 2, width: size, height: size }}
              />
            )}
            <span
              className={cn(
                "absolute -translate-x-1/2 rounded px-1 font-mono text-xs whitespace-nowrap",
                result === true && "text-annotation",
                result === false && "text-destructive",
                result == null && (i === cursor ? "bg-annotation text-primary-foreground" : "text-muted-foreground")
              )}
              style={{ left: cx, top: below }}
            >
              {result == null
                ? question.notes.length > 1
                  ? i + 1
                  : "?"
                : label(n.step, n.alter)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
