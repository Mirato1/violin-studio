"use client";

import { useState } from "react";
import { ChevronUp, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { QuizFingerboard, type FingerboardDot } from "@/components/theory/QuizFingerboard";
import type { ViolinString } from "@/types/violin";
import type { LivePitch } from "@/hooks/usePractice";
import { OPEN_MIDI, POSITION_BASE, type PositionNumber } from "@/lib/positions";
import type { NotePlacement } from "@/lib/score/musicxml";
import { cn } from "@/lib/utils";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const MAX_SEMITONES = 16;
/** The board is drawn only as far down as the bar needs, but never shorter than first position. */
const MIN_SEMITONES = 8;

const W = 220;
const NUT = 40;
/** Where the board would end at MAX_SEMITONES: it fixes the scale, so a short board is a cut-off long one. */
const FULL_BOTTOM = 420;
const BOARD_LEFT = 44;
const BOARD_RIGHT = 204;
const stringX = (i: number) => 64 + i * 40;
const LENGTH = (FULL_BOTTOM - NUT) / (1 - 2 ** (-MAX_SEMITONES / 12));
/** Distance from the nut follows the real string-length ratio, as on the reference fingerboard. */
const yAt = (n: number) => NUT + LENGTH * (1 - 2 ** (-n / 12));
const noteY = (n: number) => (n === 0 ? NUT - 14 : (yAt(n - 1) + yAt(n)) / 2);

export interface FinderNote extends NotePlacement {
  id: string;
}

/** Where a placed note sits on the drawing, or null when it is off the board. */
function spot(n: { string: ViolinString | null; midi: number }) {
  if (!n.string) return null;
  const semis = n.midi - OPEN_MIDI[n.string];
  if (semis < 0 || semis > MAX_SEMITONES) return null;
  return { x: stringX(STRINGS.indexOf(n.string)), y: noteY(semis), semis };
}

/**
 * Practice aid for a violin score: the focused note (the one tapped, or the one playing) on the fingerboard,
 * with the rest of its bar around it, so a note that is hard to read can be found by where the hand goes.
 */
export function NoteFinder({
  notes,
  focus,
  barLabel,
  live,
  noteName,
  midiName,
  stringName,
  onFocus,
  onListen,
  onClose,
  variant = "panel",
}: {
  /** "panel" for the side column on wide screens; "sheet" docked above the ledge on narrow ones. */
  variant?: "panel" | "sheet";
  /** The notes of the bar being looked at, in playing order. */
  notes: FinderNote[];
  focus: FinderNote | null;
  barLabel: string | null;
  /** What the microphone hears, drawn on the focused note's string. */
  live: LivePitch | null;
  /** A spelled name ("F#5") in the chosen notation. */
  noteName: (name: string) => string;
  /** A MIDI pitch in the chosen notation, for what the microphone hears. */
  midiName: (midi: number) => string;
  stringName: (s: ViolinString) => string;
  onFocus: (id: string) => void;
  onListen: (midi: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Practice.finder");
  const tr = useTranslations("Reference");
  /**
   * The sheet starts open on a tablet (the fingerboard is what it is for) but folded on a phone,
   * where the ledge already takes much of the screen and an open sheet would hide the score.
   * It only appears after switching to practice, in the browser, so reading the width here is safe.
   */
  const [open, setOpen] = useState(() => typeof window === "undefined" || window.matchMedia("(min-width: 640px)").matches);

  const focusSpot = focus && spot(focus);
  const position = (focus?.finger ? focus.position : 1) as PositionNumber;
  const base = POSITION_BASE[position] ?? POSITION_BASE[1];
  const bandTop = yAt(Math.max(0, base - 2));
  const bandBottom = yAt(base + 5);

  // One dot per place on the board, linked to the first note of the bar that stops there.
  const dots = new Map<string, { x: number; y: number; semis: number; finger: number | null; id: string }>();
  for (const n of notes) {
    const s = spot(n);
    const key = `${n.string}-${n.midi}`;
    if (s && !dots.has(key)) dots.set(key, { ...s, finger: n.finger, id: n.id });
  }

  const liveSpot = live && focus?.string ? spot({ string: focus.string, midi: live.note }) : null;

  // Down to the lowest place in use, with a step to spare, and the whole hand band of the focused note.
  const deepest = Math.max(0, ...[...dots.values()].map((d) => d.semis), focusSpot?.semis ?? 0, liveSpot?.semis ?? 0);
  const span = Math.min(MAX_SEMITONES, Math.max(MIN_SEMITONES, deepest + 2, focusSpot && focus?.finger ? base + 5 : 0));
  const bottom = yAt(span);
  const liveOff = live && focus && (live.note !== focus.midi || Math.abs(live.cents) > 10);

  const describe = (n: FinderNote) =>
    n.string
      ? [
          tr("onString", { string: stringName(n.string) }),
          n.finger === 0 ? tr("open") : tr("finger", { n: n.finger ?? "?" }),
          n.finger ? tr("positionShort", { position: n.position }) : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : t("unplaced");

  // The bar's notes as small two-line tiles, like columns of tablature: the note, then the finger that plays it.
  const tiles = (
    <ul className={cn("flex gap-1", variant === "sheet" ? "overflow-x-auto pb-1" : "flex-wrap")}>
      {notes.map((n) => (
        <li key={n.id} className="shrink-0">
          <button
            type="button"
            aria-pressed={focus?.id === n.id}
            onClick={() => onFocus(n.id)}
            className={cn(
              "flex min-h-11 min-w-10 flex-col items-center justify-center gap-0.5 rounded-md border px-1.5 py-1 transition-colors",
              focus?.id === n.id ? "border-annotation bg-annotation-soft text-annotation" : "hover:bg-accent"
            )}
          >
            <span className="text-[13px] leading-none whitespace-nowrap">{noteName(n.name)}</span>
            <span className={cn("font-mono text-[10px] leading-none", focus?.id === n.id ? "text-annotation" : "text-muted-foreground")}>
              {n.finger ?? "·"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  if (variant === "sheet") {
    // Narrow screens: a sheet docked above the practice ledge, so the note stays in sight while the score scrolls.
    // Folded it is one line; open, the bar's notes sit beside a horizontal fingerboard, which fits the width.
    const boardDots: FingerboardDot[] = [];
    for (const n of notes) {
      if (!n.string || n.id === focus?.id || boardDots.some((d) => d.key === `${n.string}-${n.midi}`)) continue;
      boardDots.push({ key: `${n.string}-${n.midi}`, midi: n.midi, string: n.string, label: n.finger == null ? "" : String(n.finger), tone: "solid" });
    }
    if (live && focus?.string) boardDots.push({ key: "live", midi: live.note, string: focus.string, label: "", tone: liveOff ? "shaky" : "playing" });
    if (focus?.string) boardDots.push({ key: "focus", midi: focus.midi, string: focus.string, label: focus.finger == null ? "" : String(focus.finger), tone: "answer" });

    return (
      <section aria-label={t("title")} className="border-t bg-sheet px-3 py-1.5 sm:px-6">
        <div className="flex min-h-11 items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? t("fold") : t("unfold")}
            title={open ? t("fold") : t("unfold")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ChevronUp className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
          </button>
          {focus ? (
            <p aria-live="polite" className="flex min-w-0 items-baseline gap-2.5">
              <span key={focus.id} className="font-serif text-3xl leading-none text-annotation">
                {noteName(focus.name)}
              </span>
              <span className="truncate text-sm text-muted-foreground">{describe(focus)}</span>
            </p>
          ) : (
            <p className="min-w-0 truncate text-sm text-muted-foreground">{t("emptyShort")}</p>
          )}
          {live && (
            <span className={cn("hidden font-mono text-xs whitespace-nowrap sm:inline", liveOff ? "text-warn" : "text-annotation")}>
              {t("heard", { note: midiName(live.note) })}
            </span>
          )}
          <span className="ml-auto hidden font-mono text-xs whitespace-nowrap text-muted-foreground sm:inline">{barLabel}</span>
          {focus && (
            <button
              type="button"
              onClick={() => onListen(focus.midi)}
              aria-label={tr("listen")}
              title={tr("listen")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full border hover:bg-accent max-sm:ml-auto"
            >
              <Volume2 className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            title={t("close")}
            className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground", !focus && "max-sm:ml-auto")}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        {open && (
          <div className="grid items-center gap-x-6 gap-y-2 pb-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="flex min-w-0 flex-col gap-1.5">
              {notes.length > 0 && tiles}
              <p className="text-xs leading-relaxed text-muted-foreground">{t("hint")}</p>
            </div>
            <div className="mx-auto w-full max-w-md">
              <QuizFingerboard dots={boardDots} stringName={stringName} title={focus ? `${noteName(focus.name)}, ${describe(focus)}` : tr("fingerboard")} />
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3 rounded-lg border bg-sheet p-4">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="font-serif text-xl leading-tight">{t("title")}</h2>
          {barLabel && <span className="font-mono text-xs text-muted-foreground">{barLabel}</span>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          title={t("close")}
          className="-mt-1 -mr-2 ml-auto flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {focus ? (
        <div aria-live="polite" className="flex items-center gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span key={focus.id} className="font-serif text-4xl leading-none text-annotation motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150">
              {noteName(focus.name)}
            </span>
            <span className="text-sm text-muted-foreground">{describe(focus)}</span>
          </div>
          <button
            type="button"
            onClick={() => onListen(focus.midi)}
            aria-label={tr("listen")}
            title={tr("listen")}
            className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full border hover:bg-accent"
          >
            <Volume2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">{t("empty")}</p>
      )}

      <svg viewBox={`0 0 ${W} ${bottom + 8}`} className="mx-auto h-auto w-full max-w-[220px] select-none" role="img" aria-label={focus ? `${noteName(focus.name)}, ${describe(focus)}` : tr("fingerboard")}>
        <rect x={BOARD_LEFT} y={NUT} width={BOARD_RIGHT - BOARD_LEFT} height={bottom - NUT} rx={5} className="fill-tray" />
        {focusSpot && focus?.finger ? (
          <>
            <rect x={BOARD_LEFT} y={bandTop} width={BOARD_RIGHT - BOARD_LEFT} height={bandBottom - bandTop} className="fill-annotation-soft" />
            <text x={BOARD_LEFT - 6} y={noteY(base) + 4} textAnchor="end" className="fill-annotation font-mono text-[11px]">
              {tr("positionShort", { position })}
            </text>
          </>
        ) : null}
        {Array.from({ length: span }, (_, i) => (
          <line key={i} x1={BOARD_LEFT} x2={BOARD_RIGHT} y1={yAt(i + 1)} y2={yAt(i + 1)} className="stroke-border" strokeWidth={1} />
        ))}
        <rect x={BOARD_LEFT - 3} y={NUT - 4} width={BOARD_RIGHT - BOARD_LEFT + 6} height={5} rx={2} className="fill-staff-line" />
        {STRINGS.map((s, i) => (
          <g key={s}>
            <text x={stringX(i)} y={12} textAnchor="middle" className={cn("font-mono text-[11px]", focus?.string === s ? "fill-foreground" : "fill-muted-foreground")}>
              {stringName(s)}
            </text>
            <line x1={stringX(i)} x2={stringX(i)} y1={NUT} y2={bottom} strokeWidth={2.6 - i * 0.45} className={focus?.string === s ? "stroke-foreground" : "stroke-staff-line"} />
          </g>
        ))}

        {[...dots.values()].map((d) => {
          const isFocus = focusSpot && d.x === focusSpot.x && d.y === focusSpot.y;
          if (isFocus) return null;
          return (
            <g key={`${d.x}-${d.y}`} onClick={() => onFocus(d.id)} className="cursor-pointer">
              <circle cx={d.x} cy={d.y} r={10} strokeWidth={1.25} className={d.semis === 0 ? "fill-background stroke-staff-line" : "fill-sheet stroke-staff-line"} />
              <text x={d.x} y={d.y + 3.5} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">
                {d.finger ?? ""}
              </text>
            </g>
          );
        })}

        {liveSpot && (
          <circle cx={liveSpot.x} cy={liveSpot.y} r={15} fill="none" strokeWidth={2.5} strokeDasharray={liveOff ? "4 3" : undefined} className={liveOff ? "stroke-warn" : "stroke-annotation"} />
        )}

        {focusSpot && focus && (
          <g>
            {focusSpot.semis === 0 ? (
              <circle cx={focusSpot.x} cy={focusSpot.y} r={11} strokeWidth={2.5} className="fill-sheet stroke-annotation" />
            ) : (
              <circle cx={focusSpot.x} cy={focusSpot.y} r={12} className="fill-annotation" />
            )}
            <text x={focusSpot.x} y={focusSpot.y + 4} textAnchor="middle" className={cn("font-mono text-[12px] font-semibold", focusSpot.semis === 0 ? "fill-annotation" : "fill-sheet")}>
              {focus.finger ?? ""}
            </text>
          </g>
        )}
      </svg>

      {live && (
        <p className={cn("text-center font-mono text-xs", liveOff ? "text-warn" : "text-annotation")}>
          {t("heard", { note: midiName(live.note) })}
        </p>
      )}

      {notes.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t pt-3">
          <h3 className="text-xs text-muted-foreground">{t("notes")}</h3>
          {tiles}
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">{t("hint")}</p>
    </section>
  );
}
