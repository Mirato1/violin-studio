"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Minus, PanelLeft, PanelRight, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Difficulty } from "@/components/library/Difficulty";
import { LibraryList } from "@/components/library/LibraryList";
import { ImportScoreButton } from "@/components/library/ImportScoreButton";
import { useAnnotations } from "@/hooks/useAnnotations";
import { useMidiInput } from "@/hooks/useMidiInput";
import { usePractice, type LoopRange } from "@/hooks/usePractice";
import { usePracticeLog } from "@/hooks/usePracticeLog";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotationFull } from "@/lib/notation";
import { playNote } from "@/lib/audio/preview";
import { keySummary, type KeyVerdict } from "@/lib/practice/keys";
import { buildTimeline, type Timeline, type TimelineNote } from "@/lib/practice/timeline";
import type { MidiNoteEvent } from "@/lib/piano/midi";
import type { TimeMapEntry } from "verovio";
import type { AnnotationDoc, NoteMarks } from "@/lib/annotations/types";
import { isRepertoire } from "@/lib/scores/composers";
import { findCatalogEntry } from "@/data/catalog";
import type { LibraryItem, OpenScore } from "@/lib/scores/library";
import {
  addSuggestedFingerings,
  applyNoteMarks,
  extractPart,
  noteMidis,
  noteStaves,
  notePlacements,
  readMetadata,
  readScoreFile,
  stampIds,
  type NotePlacement,
  type ScoreMetadata,
} from "@/lib/score/musicxml";
import { keyName } from "@/lib/score/keys";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import type { ViolinString } from "@/types/violin";
import { AnnotationTray, type Tool } from "./AnnotationTray";
import { MidiThrough, soundMidiNote } from "./MidiThrough";
import { PracticeControls, type Guide } from "./PracticeControls";
import { InkLayer } from "./InkLayer";
import { MarginNotes } from "./MarginNotes";
import { NoteFinder, type FinderNote } from "./NoteFinder";
import { FingerPopover, TextPopover } from "./NotePopover";
import { ScoreScan } from "./ScoreScan";
import { ScoreViewer } from "./ScoreViewer";
import { Takes } from "./Takes";
import { measureAt, measureLayout, nearestNote, type ScoreLayout } from "./layout";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midiName = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
/** Cents beyond which a note is flagged as out of tune. */
const IN_TUNE_CENTS = 10;

const MIN_SCALE = 35;
const MAX_SCALE = 90;
const SCALE_STEP = 5;
const DEFAULT_SCALE = 55;
const PIANO_FINGERS = [1, 2, 3, 4, 5];
/** How a note played on the MIDI keyboard is painted on the score (see globals.css). */
const KEY_CLASS: Record<KeyVerdict, string> = {
  right: "is-key-right",
  early: "is-key-off",
  late: "is-key-off",
  missed: "is-key-missed",
};
const KEY_CLASSES = [...new Set(Object.values(KEY_CLASS))];

/** Notes tied from the previous one: they are held, so a keyboard player does not strike them again. */
function tiedNotes(xml: string): Set<string> {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const ids = Array.from(doc.querySelectorAll('part note[id] > tie[type="stop"]'), (tie) => tie.parentElement!.getAttribute("id")!);
  return new Set(ids);
}

/**
 * How far the cursor and the loop highlight reach past the staff box, as fractions of its height.
 * A grand staff's box already spans both staves, so it needs much less.
 */
const reach = (grand: boolean | undefined) =>
  grand ? { cursorTop: 0.08, cursorHeight: 1.16, loopTop: 0.14, loopHeight: 1.28 } : { cursorTop: 0.6, cursorHeight: 2.2, loopTop: 1.1, loopHeight: 3.2 };

/** Works without crypto.randomUUID, which is missing on plain-http LAN addresses (e.g. a tablet). */
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function loadSource(source: OpenScore["source"]): Promise<string> {
  if (source.kind === "inline") return source.musicxml;
  const res = await fetch(source.url);
  if (!res.ok) throw new Error("not_found");
  return extractPart(await readScoreFile(await res.arrayBuffer()), source.partIndex);
}

function setNoteMarks(doc: AnnotationDoc, noteId: string, patch: Partial<NoteMarks>): AnnotationDoc {
  const next: NoteMarks = { ...doc.notes[noteId], ...patch };
  for (const key of Object.keys(next) as (keyof NoteMarks)[]) if (next[key] == null) delete next[key];
  const notes = { ...doc.notes };
  if (Object.keys(next).length) notes[noteId] = next;
  else delete notes[noteId];
  return { ...doc, notes };
}

/** Mark which engraved fingerings/bowings are suggestions and which are the user's. */
function decorate(container: HTMLElement, suggested: Set<string>, marks: Record<string, NoteMarks>) {
  for (const fing of Array.from(container.querySelectorAll<SVGGElement>("g.fing[data-startid]"))) {
    const noteId = fing.dataset.startid!.replace(/^#/, "");
    fing.classList.toggle("is-user", marks[noteId]?.finger != null);
    fing.classList.toggle("is-suggested", suggested.has(noteId) && marks[noteId]?.finger == null);
  }
  for (const dir of Array.from(container.querySelectorAll<SVGGElement>("g.dir[data-startid]"))) {
    dir.classList.toggle("is-suggested", suggested.has(dir.dataset.startid!.replace(/^#/, "")));
  }
  for (const [noteId, m] of Object.entries(marks)) {
    if (!m.bow) continue;
    container.querySelectorAll(`[id="${noteId}"] g.artic`).forEach((a) => a.classList.add("is-user"));
  }
}

type Popover = { kind: "finger" | "text"; noteId: string } | null;

export function ScoreWorkspace({ score, library }: { score: OpenScore; library: LibraryItem[] }) {
  const t = useTranslations("Score");
  const ta = useTranslations("Annotate");
  const tl = useTranslations("Library");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const piano = score.instrument === "piano";

  const [loaded, setLoaded] = useState<{ id: string; xml: string; meta: ScoreMetadata } | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const [showFingering, setShowFingering] = useState(true);
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const [libraryOpen, setLibraryOpen] = useState(true);
  /** The margin panel as the user left it; null lets it follow the notes and the tool. */
  const [marginPref, setMarginPref] = useState<boolean | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteState, setDeleteState] = useState<"idle" | "busy" | "error">("idle");
  const [tool, setTool] = useState<Tool>("select");
  const [popover, setPopover] = useState<Popover>(null);
  const [layout, setLayout] = useState<(ScoreLayout & { width: number }) | null>(null);
  const [mode, setMode] = useState<"annotate" | "practice">("annotate");
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  /** Practice on a violin score: the fingerboard panel, and the note it shows. */
  const [finderOpen, setFinderOpen] = useState(true);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tp = useTranslations("Practice");
  const { notation } = useNotation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<ScoreLayout | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  const annotations = useAnnotations(score.id);
  const { doc, update, undo, redo } = annotations;

  useEffect(() => {
    let cancelled = false;
    loadSource(score.source).then(
      (raw) => {
        if (cancelled) return;
        const xml = stampIds(raw);
        setLoaded({ id: score.id, xml, meta: readMetadata(xml) });
      },
      () => !cancelled && setLoadFailed(score.id)
    );
    return () => {
      cancelled = true;
    };
  }, [score.id, score.source]);

  const current = loaded?.id === score.id ? loaded : null;
  const failed = loadFailed === score.id;

  const engraving = useMemo(() => {
    if (!current) return null;
    try {
      const marked = applyNoteMarks(current.xml, doc.notes);
      // The suggestions are violin fingerings: a piano score only shows the fingers written in it.
      if (!showFingering || piano) return { xml: marked, suggested: new Set<string>() };
      const result = addSuggestedFingerings(marked, {
        position: (position) => t("position", { position }),
      });
      return { xml: result.xml, suggested: new Set(result.suggested) };
    } catch {
      return { xml: current.xml, suggested: new Set<string>() };
    }
  }, [current, doc.notes, showFingering, piano, t]);

  // Latest values for the post-render callback, which must stay stable.
  const decorationRef = useRef({ suggested: new Set<string>(), marks: doc.notes });
  useEffect(() => {
    decorationRef.current = { suggested: engraving?.suggested ?? new Set(), marks: doc.notes };
  }, [engraving, doc.notes]);

  const midis = useMemo(() => (current ? noteMidis(current.xml) : new Map<string, number>()), [current]);
  const staves = useMemo(() => (current ? noteStaves(current.xml) : new Map<string, number>()), [current]);
  const midisRef = useRef({ midis, staves });
  useEffect(() => {
    midisRef.current = { midis, staves };
  }, [midis, staves]);

  const finderShown = !piano && mode === "practice" && finderOpen;
  const placements = useMemo(() => {
    if (!current || piano) return new Map<string, NotePlacement>();
    try {
      return notePlacements(current.xml, doc.notes);
    } catch {
      return new Map<string, NotePlacement>();
    }
  }, [current, doc.notes, piano]);
  // The playback cursor moves the fingerboard's note along, but only while the panel is there to show it.
  const followRef = useRef({ shown: false, focus: null as string | null });
  useEffect(() => {
    followRef.current.shown = finderShown;
    followRef.current.focus = focusId;
  }, [finderShown, focusId]);

  const onRendered = useCallback((container: HTMLDivElement, timemap: TimeMapEntry[]) => {
    const { suggested, marks } = decorationRef.current;
    decorate(container, suggested, marks);
    const measured = measureLayout(container);
    containerRef.current = container;
    layoutRef.current = measured;
    setLayout({ ...measured, width: container.clientWidth });
    setTimeline(buildTimeline(timemap, midisRef.current.midis, midisRef.current.staves));
  }, []);

  // Playback cursor: touches the DOM directly every frame instead of re-rendering React.
  const playingIds = useRef<string[]>([]);
  const lastMeasure = useRef<string | null>(null);
  const onFrame = useCallback((q: number, active: TimelineNote[]) => {
    const container = containerRef.current;
    const lay = layoutRef.current;
    if (!container) return;
    for (const id of playingIds.current) container.querySelector(`[id="${id}"]`)?.classList.remove("is-playing");
    playingIds.current = active.map((n) => n.id);
    for (const id of playingIds.current) container.querySelector(`[id="${id}"]`)?.classList.add("is-playing");

    const first = active[0];
    const follow = followRef.current;
    if (follow.shown && first && first.id !== follow.focus) {
      follow.focus = first.id;
      setFocusId(first.id);
    }

    const cursor = cursorRef.current;
    const head = first && lay?.notes.get(first.id);
    const staff = first && lay?.staves.get(first.measureId);
    if (!cursor) return;
    if (q < 0 || !head || !staff) {
      cursor.style.opacity = "0";
      return;
    }
    cursor.style.opacity = "1";
    const { cursorTop, cursorHeight } = reach(lay?.grand);
    cursor.style.transform = `translate(${head.x + head.w / 2 - 1}px, ${staff.y - staff.h * cursorTop}px)`;
    cursor.style.height = `${staff.h * cursorHeight}px`;
    if (first.measureId !== lastMeasure.current) {
      lastMeasure.current = first.measureId;
      const r = cursor.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight - 140) {
        container.querySelector(`[id="${first.measureId}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
  }, []);

  const beat = useMemo(() => {
    const beatType = Number(current?.meta.time?.split("/")[1]);
    return beatType > 0 ? 4 / beatType : 1;
  }, [current]);
  // The MIDI keyboard of a piano score: it sounds, and what it plays is checked against the score.
  const keyDownRef = useRef<(midi: number) => void>(() => {});
  const onMidiNote = useCallback((event: MidiNoteEvent) => {
    soundMidiNote(event);
    if (event.type === "on") keyDownRef.current(event.midi);
  }, []);
  const midi = useMidiInput(onMidiNote, piano);
  const tied = useMemo(() => (current && piano ? tiedNotes(current.xml) : new Set<string>()), [current, piano]);
  const practice = usePractice(timeline, beat, onFrame, score.instrument, {
    enabled: piano && midi.status === "ready" && midi.inputs.length > 0,
    tied,
  });
  const { pause: pausePractice, keyDown, keyResults } = practice;
  useEffect(() => {
    keyDownRef.current = keyDown;
  }, [keyDown]);

  // Paint each judged note; the engraving is redrawn on zoom and on every annotation, hence `layout`.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !layout || !keyResults) return;
    const painted: Element[] = [];
    for (const [id, verdict] of Object.entries(keyResults.verdicts)) {
      const note = container.querySelector(`[id="${id}"]`);
      if (!note) continue;
      note.classList.add(KEY_CLASS[verdict]);
      painted.push(note);
    }
    return () => painted.forEach((note) => note.classList.remove(...KEY_CLASSES));
  }, [keyResults, layout]);

  const measureIndex = useMemo(
    () => new Map((timeline?.measures ?? []).map((m, i) => [m.id, i])),
    [timeline]
  );
  const loopLabel = (range: LoopRange | null) => {
    if (!range || !timeline || !layout) return null;
    const lo = Math.min(range.from, range.to);
    const hi = Math.max(range.from, range.to);
    const na = layout.measureNumbers.get(timeline.measures[lo]?.id ?? "") || String(lo + 1);
    const nb = layout.measureNumbers.get(timeline.measures[hi]?.id ?? "") || String(hi + 1);
    return ta("bar", { n: na === nb ? na : `${na}–${nb}` });
  };
  const intonationEntries = Object.entries(practice.intonation);
  const accuracy = intonationEntries.length
    ? { inTune: intonationEntries.filter(([, c]) => Math.abs(c) <= IN_TUNE_CENTS).length, total: intonationEntries.length }
    : null;
  const keys = keyResults ? keySummary(keyResults) : null;
  // A piano session goes in the journal the same way: notes judged, and how many were right on time.
  const logged = keys && keys.total > 0 ? { inTune: keys.right, total: keys.total } : accuracy;
  usePracticeLog({ scoreId: score.id, title: score.title, active: practice.playing || practice.listening, bpm: practice.bpm, accuracy: logged });

  // Undo / redo / escape, unless the user is typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "Escape") {
        setPopover(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const pickingNotes = tool === "finger" || tool === "bow" || tool === "text";

  function onScoreClick(e: MouseEvent<HTMLDivElement>) {
    if (mode === "practice" && layout) {
      const rect = e.currentTarget.getBoundingClientRect();
      // With the fingerboard open, a tap on a notehead finds that note; anywhere else in a bar still sets the loop.
      if (finderShown) {
        const noteId = nearestNote(layout, e.clientX - rect.left, e.clientY - rect.top, 14);
        if (noteId && placements.has(noteId)) {
          focusNote(noteId);
          return;
        }
      }
      const measureId = measureAt(layout, e.clientX - rect.left, e.clientY - rect.top);
      const i = measureId != null ? measureIndex.get(measureId) : undefined;
      if (i == null) return;
      const loop = practice.loop;
      practice.setLoop(!loop || loop.from !== loop.to ? { from: i, to: i } : { from: loop.from, to: i });
      return;
    }
    if (!pickingNotes || !layout) return;
    if ((e.target as HTMLElement).closest("[role='dialog'], form")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const noteId = nearestNote(layout, e.clientX - rect.left, e.clientY - rect.top);
    if (!noteId) {
      setPopover(null);
      return;
    }
    if (tool === "bow") {
      // Cycle: none → down-bow → up-bow → none.
      const bow = doc.notes[noteId]?.bow;
      update((d) => setNoteMarks(d, noteId, { bow: bow == null ? "down" : bow === "down" ? "up" : undefined }));
    } else {
      setPopover({ kind: tool === "finger" ? "finger" : "text", noteId });
    }
  }

  function focusNote(noteId: string) {
    setFocusId(noteId);
    const midi = placements.get(noteId)?.midi;
    if (midi != null && !practice.playing) void playNote(midi).catch(() => {});
  }

  function chooseTool(next: Tool) {
    setTool(next);
    setPopover(null);
    // The Text tool writes in the margin: bring it back even if it had been closed by hand.
    if (next === "text") setMarginPref(null);
  }

  function chooseMode(next: "annotate" | "practice") {
    setMode(next);
    setPopover(null);
    if (next === "practice") setTool("select");
    else pausePractice();
  }

  const meta = current?.meta;
  const metaLine = [meta?.keyFifths != null ? keyName(meta.keyFifths, meta.mode, locale) : null, meta?.time].filter(Boolean);
  // Margin notes: shown when there is something to read or the Text tool is in hand, unless toggled by hand.
  const marginOpen = marginPref ?? (doc.margin.length > 0 || (mode === "annotate" && tool === "text"));

  async function deleteScore() {
    setDeleteState("busy");
    const res = await fetch(`/api/scores/${score.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setDeleteState("error");
      return;
    }
    router.push("/library");
    router.refresh();
  }

  const guide: Guide = practice.reference ? practice.hands : "none";
  function chooseGuide(next: Guide) {
    practice.setReference(next !== "none");
    if (next !== "none") practice.setHands(next);
  }
  const loopReach = reach(layout?.grand);

  // The bar the fingerboard looks at: the focused note's, else the first looped bar.
  const finderBar = (focusId && layout?.noteMeasure.get(focusId)) || (practice.loop && timeline?.measures[Math.min(practice.loop.from, practice.loop.to)]?.id) || null;
  const finderNotes: FinderNote[] = [];
  if (finderShown && finderBar && timeline) {
    let previous: NotePlacement | undefined;
    for (const n of timeline.notes) {
      if (n.measureId !== finderBar) continue;
      const place = placements.get(n.id);
      // A tied continuation shares its note's placement: it is the same sound, not a new note to find.
      if (!place || place === previous) continue;
      previous = place;
      finderNotes.push({ id: n.id, ...place });
    }
  }
  const focusPlace = focusId ? placements.get(focusId) : undefined;
  const finderFocus: FinderNote | null = focusId && focusPlace ? { id: focusId, ...focusPlace } : null;
  const finderBarLabel = finderBar && layout ? tp("finder.bar", { n: layout.measureNumbers.get(finderBar) || String((measureIndex.get(finderBar) ?? 0) + 1) }) : null;
  // Reading drill on this piece, from the looped bar (or the one on the fingerboard). Scales are no reading quiz.
  const readable = !piano && !findCatalogEntry(score.id)?.kind;
  const readFrom = (practice.loop && timeline?.measures[Math.min(practice.loop.from, practice.loop.to)]?.id) || finderBar;
  const readHref = readable ? `/flashcards/pieces?piece=${encodeURIComponent(score.id)}&bar=${Number(readFrom?.replace("vs-m", "") ?? 0) || 0}` : undefined;
  const finderProps = {
    notes: finderNotes,
    focus: finderFocus,
    barLabel: finderBarLabel,
    live: practice.listening ? practice.live : null,
    noteName: (name: string) => toNotationFull(name, notation),
    midiName: (m: number) => toNotationFull(midiName(m), notation),
    stringName: (s: ViolinString) => stringToNotation(s, notation),
    onFocus: focusNote,
    onListen: (m: number) => void playNote(m).catch(() => {}),
    onClose: () => setFinderOpen(false),
  };
  const focusAnchor = finderShown && !practice.playing && focusId ? layout?.notes.get(focusId) : undefined;

  const popoverAnchor = popover && layout?.notes.get(popover.noteId);
  const marginNumbers = new Map(
    [...doc.margin]
      .sort((a, b) => Number(a.noteId.slice(4)) - Number(b.noteId.slice(4)))
      .map((n, i) => [n.id, i + 1])
  );

  return (
    // From lg up the workspace fills the window under the site header (see `data-score-shell` in globals.css):
    // the library, the score and the side panel each scroll on their own and the page itself never does.
    <div data-score-shell className="flex flex-1 lg:min-h-0">
      {libraryOpen && (
        <aside
          aria-label={tl("title")}
          className="hidden w-[272px] shrink-0 flex-col gap-3 border-r px-5 py-5 lg:flex lg:overflow-x-hidden lg:overflow-y-auto lg:overscroll-contain"
        >
          <div className="flex items-center gap-3">
            <h2 className="font-serif text-[26px] leading-none">{tl("title")}</h2>
            <span className="font-mono text-xs text-muted-foreground">
              {tl("count", { count: library.filter(isRepertoire).length })}
            </span>
            <span className="ml-auto">
              <ImportScoreButton compact />
            </span>
          </div>
          <LibraryList items={library} activeId={score.id} initialFilter={piano ? "piano" : "all"} compact />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        {/* One compact bar: what is open on the left, its facts and the tools on the right. */}
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 border-b py-1.5 pr-4 pl-2 sm:pr-6 sm:pl-3">
          <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLibraryOpen((v) => !v)}
              aria-pressed={libraryOpen}
              aria-label={t("toggleLibrary")}
              title={t("toggleLibrary")}
              className="hidden size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:flex"
            >
              <PanelLeft className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
            </button>
            <div className="flex min-w-0 flex-col pl-2 lg:pl-0">
              {score.composer && (
                <span className="truncate text-xs leading-4 text-muted-foreground">{score.composer}</span>
              )}
              <h1 title={score.title} className="truncate font-serif text-[26px] leading-7 tracking-tight">
                {score.title}
              </h1>
            </div>
          </div>

          {(metaLine.length > 0 || score.level) && (
            <p className="flex items-center gap-2.5 pl-2 font-mono text-xs tracking-[0.06em] whitespace-nowrap text-muted-foreground uppercase lg:pl-0">
              {metaLine.length > 0 && <span>{metaLine.join(" · ")}</span>}
              {score.level && <Difficulty level={score.level} label={tl(`level.${score.level}`)} className="[&_svg]:size-3.5" />}
            </p>
          )}

          <span aria-hidden="true" className="hidden h-7 w-px bg-border xl:block" />

          <div role="toolbar" className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-2 lg:pl-0">
          {!piano && (
            <button
              type="button"
              role="switch"
              aria-checked={showFingering}
              onClick={() => setShowFingering((v) => !v)}
              className="flex min-h-11 items-center gap-2.5 text-sm"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "relative h-6 w-10 rounded-full transition-colors",
                  showFingering ? "bg-annotation" : "bg-staff-line/50"
                )}
              >
                <span
                  className={cn(
                    "absolute top-[3px] left-0 size-[18px] rounded-full bg-sheet transition-transform duration-150",
                    showFingering ? "translate-x-[19px]" : "translate-x-[3px]"
                  )}
                />
              </span>
              {t("fingering")}
            </button>
          )}

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(MIN_SCALE, s - SCALE_STEP))}
              disabled={scale <= MIN_SCALE}
              aria-label={t("zoomOut")}
              title={t("zoomOut")}
              className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span className="w-12 text-center font-mono text-xs text-muted-foreground">
              {Math.round((scale / DEFAULT_SCALE) * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(MAX_SCALE, s + SCALE_STEP))}
              disabled={scale >= MAX_SCALE}
              aria-label={t("zoomIn")}
              title={t("zoomIn")}
              className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>

          <ScoreScan xml={current?.xml ?? null} instrument={score.instrument} onTempo={practice.setBpm} />

          {piano && <MidiThrough midi={midi} />}

          <button
            type="button"
            onClick={() => setMarginPref(!marginOpen)}
            aria-expanded={marginOpen}
            aria-controls="margin-notes"
            title={ta("marginToggle")}
            className={cn(
              "flex min-h-11 items-center gap-2 text-sm transition-colors hover:text-annotation",
              marginOpen && "text-annotation"
            )}
          >
            <PanelRight className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
            {ta("margin")}
            <span
              className={cn(
                "flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px]",
                doc.margin.length > 0 ? "bg-annotation text-sheet" : "bg-accent text-muted-foreground"
              )}
            >
              {doc.margin.length}
            </span>
          </button>

          {score.origin === "upload" && (
            <div className="flex items-center gap-2 text-sm">
              {confirmingDelete ? (
                <>
                  <span>{t("confirmDelete")}</span>
                  <button
                    type="button"
                    onClick={deleteScore}
                    disabled={deleteState === "busy"}
                    className="flex min-h-11 items-center gap-1.5 px-2 text-destructive hover:underline"
                  >
                    {deleteState === "busy" && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                    {t("confirmYes")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingDelete(false);
                      setDeleteState("idle");
                    }}
                    className="min-h-11 px-2 text-muted-foreground hover:text-foreground"
                  >
                    {t("confirmNo")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  aria-label={t("delete")}
                  title={t("delete")}
                  className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
                >
                  <Trash2 className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
              {deleteState === "error" && (
                <span role="alert" className="text-destructive">
                  {t("deleteError")}
                </span>
              )}
            </div>
          )}
          </div>
        </div>

        {/* The engraving is laid out again whenever this column changes width (ScoreViewer watches it). */}
        <div
          className={cn(
            "grid flex-1 grid-cols-[minmax(0,1fr)] content-start items-start lg:min-h-0 lg:grid-rows-[minmax(0,1fr)] lg:content-stretch lg:items-stretch",
            (marginOpen || finderShown) && "lg:grid-cols-[minmax(0,1fr)_260px] xl:grid-cols-[minmax(0,1fr)_280px]"
          )}
        >
          <div className="flex min-w-0 flex-col gap-2 px-3 pt-3 pb-8 sm:px-6 lg:overflow-y-auto">
            <div className="border bg-sheet px-2 py-1 shadow-[0_1px_0_var(--border),0_22px_44px_-30px_oklch(21%_0.012_70/0.28)] sm:px-5 dark:shadow-none">
              {failed ? (
                <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
                  {t("error")}
                </p>
              ) : engraving && annotations.ready ? (
                <div
                  onClick={onScoreClick}
                  className={cn(mode === "annotate" && pickingNotes && "score-pick", mode === "practice" && "score-loop")}
                >
                  <ScoreViewer
                    xml={engraving.xml}
                    scale={scale}
                    loadingLabel={t("loading")}
                    errorLabel={t("error")}
                    onRendered={onRendered}
                  >
                    {layout && (
                      <>
                        {practice.loop &&
                          timeline?.measures
                            .slice(Math.min(practice.loop.from, practice.loop.to), Math.max(practice.loop.from, practice.loop.to) + 1)
                            .map((m) => {
                              const staff = layout.staves.get(m.id);
                              if (!staff) return null;
                              return (
                                <span
                                  key={m.id}
                                  aria-hidden="true"
                                  className="pointer-events-none absolute bg-annotation-soft"
                                  style={{
                                    left: staff.x,
                                    top: staff.y - staff.h * loopReach.loopTop,
                                    width: staff.w,
                                    height: staff.h * loopReach.loopHeight,
                                  }}
                                />
                              );
                            })}
                        <span
                          ref={cursorRef}
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 left-0 w-0.5 rounded-full bg-annotation opacity-0 transition-transform duration-75"
                        />
                        {intonationEntries.map(([noteId, cents]) => {
                          if (Math.abs(cents) <= IN_TUNE_CENTS) return null;
                          const box = layout.notes.get(noteId);
                          const staff = box && layout.staves.get(layout.noteMeasure.get(noteId) ?? "");
                          if (!box || !staff) return null;
                          return (
                            <span
                              key={noteId}
                              className="pointer-events-none absolute -translate-x-1/2 font-mono text-[10px] whitespace-nowrap text-warn"
                              style={{ left: box.x + box.w / 2, top: staff.y + staff.h * 1.9 }}
                            >
                              {cents > 0 ? `▲ +${cents}` : `▼ −${Math.abs(cents)}`}
                            </span>
                          );
                        })}
                        {keyResults &&
                          Object.entries(keyResults.verdicts).map(([noteId, verdict]) => {
                            if (verdict !== "early" && verdict !== "late") return null;
                            const box = layout.notes.get(noteId);
                            if (!box) return null;
                            return (
                              <span
                                key={noteId}
                                aria-hidden="true"
                                className="pointer-events-none absolute -translate-y-1/2 font-mono text-[13px] leading-none font-bold text-warn"
                                style={verdict === "early" ? { left: box.x - 8, top: box.y + box.h / 2 } : { left: box.x + box.w + 1, top: box.y + box.h / 2 }}
                              >
                                {verdict === "early" ? "‹" : "›"}
                              </span>
                            );
                          })}
                        {keyResults &&
                          Object.entries(keyResults.wrong).map(([noteId, count]) => {
                            const box = layout.notes.get(noteId);
                            const staff = box && layout.staves.get(layout.noteMeasure.get(noteId) ?? "");
                            if (!box || !staff) return null;
                            return (
                              <span
                                key={noteId}
                                aria-hidden="true"
                                className="pointer-events-none absolute -translate-x-1/2 font-mono text-[10px] whitespace-nowrap text-destructive"
                                style={{ left: box.x + box.w / 2, top: staff.y + staff.h * (layout.grand ? 1.1 : 1.9) }}
                              >
                                {count > 1 ? `✕${count}` : "✕"}
                              </span>
                            );
                          })}
                        <InkLayer
                          layout={layout}
                          strokes={doc.ink}
                          tool={mode === "annotate" && (tool === "pencil" || tool === "highlighter" || tool === "eraser") ? tool : null}
                          onAdd={(stroke) => update((d) => ({ ...d, ink: [...d.ink, stroke] }))}
                          onErase={(id) => update((d) => ({ ...d, ink: d.ink.filter((s) => s.id !== id) }))}
                          newId={newId}
                        />
                        {doc.margin.map((n) => {
                          const box = layout.notes.get(n.noteId);
                          if (!box) return null;
                          return (
                            <span
                              key={n.id}
                              aria-hidden="true"
                              className="pointer-events-none absolute flex size-[18px] items-center justify-center rounded-full bg-annotation font-mono text-[10px] text-sheet"
                              style={{ left: box.x + box.w - 2, top: box.y - 20 }}
                            >
                              {marginNumbers.get(n.id)}
                            </span>
                          );
                        })}
                        {focusAnchor && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute rounded-full bg-annotation-soft ring-2 ring-annotation"
                            style={{
                              left: focusAnchor.x - 5,
                              top: focusAnchor.y - 5,
                              width: focusAnchor.w + 10,
                              height: focusAnchor.h + 10,
                            }}
                          />
                        )}
                        {popoverAnchor && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute rounded-full ring-2 ring-annotation"
                            style={{
                              left: popoverAnchor.x - 5,
                              top: popoverAnchor.y - 5,
                              width: popoverAnchor.w + 10,
                              height: popoverAnchor.h + 10,
                            }}
                          />
                        )}
                        {popover?.kind === "finger" && popoverAnchor && (
                          <FingerPopover
                            key={popover.noteId}
                            anchor={popoverAnchor}
                            containerWidth={layout.width}
                            current={doc.notes[popover.noteId]?.finger}
                            fingers={piano ? PIANO_FINGERS : undefined}
                            onPick={(finger) => {
                              update((d) => setNoteMarks(d, popover.noteId, { finger: finger ?? undefined }));
                              setPopover(null);
                            }}
                            onClose={() => setPopover(null)}
                          />
                        )}
                        {popover?.kind === "text" && popoverAnchor && (
                          <TextPopover
                            key={popover.noteId}
                            anchor={popoverAnchor}
                            containerWidth={layout.width}
                            onSubmit={(text) => {
                              const measureId = layout.noteMeasure.get(popover.noteId);
                              const measure = (measureId && layout.measureNumbers.get(measureId)) || "";
                              update((d) => ({
                                ...d,
                                margin: [
                                  ...d.margin,
                                  { id: newId(), noteId: popover.noteId, measure, text, createdAt: new Date().toISOString() },
                                ],
                              }));
                              setMarginPref(null);
                              setPopover(null);
                            }}
                            onClose={() => setPopover(null)}
                          />
                        )}
                      </>
                    )}
                  </ScoreViewer>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {t("loading")}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1 text-xs text-muted-foreground">
              {piano ? <p>{t("pianoFingers")}</p> : showFingering && <p>{t("fingeringHint")}</p>}
              {meta?.partName && <p>{t("part", { name: meta.partName })}</p>}
              {score.credit && <p>{t("credit", { credit: score.credit })}</p>}
            </div>
          </div>

          {(marginOpen || finderShown) && (
            // Below lg the fingerboard is the sheet above the ledge: this column then only holds the margin notes.
            <div className={cn("flex min-w-0 flex-col gap-4 px-3 pb-8 sm:px-6 lg:overflow-y-auto lg:overscroll-contain lg:pt-3 lg:pl-0", !marginOpen && "hidden lg:flex")}>
              {finderShown && (
                <div className="hidden lg:block">
                  <NoteFinder {...finderProps} />
                </div>
              )}
              {marginOpen && (
                <div id="margin-notes" className="min-w-0">
                  <MarginNotes
                    notes={doc.margin}
                    onRemove={(id) => update((d) => ({ ...d, margin: d.margin.filter((n) => n.id !== id) }))}
                    onClose={() => setMarginPref(false)}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* The ledge, and on narrow screens the fingerboard sheet docked on top of it, stay at the bottom of the screen. */}
        <div className="sticky bottom-0 z-10">
        {finderShown && (
          <div className="lg:hidden">
            <NoteFinder {...finderProps} variant="sheet" />
          </div>
        )}
        <div
          role="region"
          aria-label={ta("tray")}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t bg-tray px-2 py-1.5 sm:px-6"
        >
          <div role="tablist" aria-label={tp("modes")} className="flex rounded-full border p-0.5">
            {(["annotate", "practice"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => chooseMode(m)}
                className={cn(
                  "h-9 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors",
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tp(`mode.${m}`)}
              </button>
            ))}
          </div>
          {mode === "annotate" ? (
            <AnnotationTray
              tool={tool}
              onTool={chooseTool}
              onUndo={undo}
              onRedo={redo}
              canUndo={annotations.canUndo}
              canRedo={annotations.canRedo}
              status={annotations.status}
              bowing={!piano}
            />
          ) : (
            <PracticeControls
              playing={practice.playing}
              onPlay={() => void practice.play()}
              onPause={practice.pause}
              onStop={practice.stop}
              bpm={practice.bpm}
              onBpm={practice.setBpm}
              trainer={practice.trainer}
              onTrainer={practice.setTrainer}
              repetitions={practice.repetitions}
              loop={practice.loop}
              loopLabel={loopLabel(practice.loop)}
              onClearLoop={() => practice.setLoop(null)}
              metronome={practice.metronome}
              onMetronome={practice.setMetronome}
              countIn={practice.countIn}
              onCountIn={practice.setCountIn}
              count={practice.count}
              reference={practice.reference}
              onReference={practice.setReference}
              guide={piano ? guide : undefined}
              onGuide={piano ? chooseGuide : undefined}
              listening={practice.listening}
              onListen={piano ? undefined : () => void practice.toggleListening()}
              micError={practice.micError}
              live={practice.live}
              noteName={(midi) => toNotationFull(midiName(midi), notation)}
              accuracy={accuracy}
              keys={keys}
              finder={piano ? undefined : finderOpen}
              onFinder={piano ? undefined : setFinderOpen}
              readHref={readHref}
            >
              <Takes key={score.id} scoreId={score.id} bpm={practice.bpm} />
            </PracticeControls>
          )}
        </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {mode === "annotate" ? ta(`hint.${tool}`) : tp("loopHint")}
        </p>
      </div>
    </div>
  );
}
