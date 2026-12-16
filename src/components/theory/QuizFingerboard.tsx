"use client";

import type { ViolinString } from "@/types/violin";
import { findNoteByMidi } from "@/data/violinNotes";
import { OPEN_MIDI } from "@/lib/positions";
import { cn } from "@/lib/utils";

/** Highest stop drawn, in semitones above the open string (5th position, 4th finger ≈ 12). */
const SEMITONES = 13;
const STRINGS_TOP_DOWN: ViolinString[] = ["E", "A", "D", "G"];

const W = 400;
const H = 164;
const NUT = 56;
const END = W - 12;
const TOP = 26;
const GAP = 36;
const LENGTH = (END - NUT) / (1 - 2 ** (-SEMITONES / 12));
/** Distance from the nut follows the real string-length ratio, so stops get closer higher up. */
const xAt = (n: number) => NUT + LENGTH * (1 - 2 ** (-n / 12));
const stopX = (n: number) => (n === 0 ? NUT - 22 : (xAt(n - 1) + xAt(n)) / 2);
const stringY = (s: ViolinString) => TOP + STRINGS_TOP_DOWN.indexOf(s) * GAP;

/** Quiz states, then how firmly a note is known (the progress heat map). */
export type DotTone = "answer" | "wrong" | "preview" | "playing" | "solid" | "shaky" | "weak";

export interface FingerboardDot {
  key: string;
  midi: number;
  label: string;
  tone: DotTone;
  /** Small number shown next to the dot (order within a sequence). */
  index?: number;
  /** The string it is played on, when it is not the usual one for the pitch. */
  string?: ViolinString;
}

/**
 * A horizontal fingerboard (nut on the left, E string on top, as in most method books) that
 * shows where notes are stopped: answers, a preview of the note being chosen, and what's sounding.
 */
export function QuizFingerboard({
  dots,
  stringName,
  title,
}: {
  dots: FingerboardDot[];
  stringName: (s: ViolinString) => string;
  title: string;
}) {
  const placed = dots
    .map((d) => {
      const note = findNoteByMidi(d.midi, undefined, d.string);
      if (!note) return null;
      const semis = d.midi - OPEN_MIDI[note.string];
      if (semis < 0 || semis > SEMITONES) return null;
      return { ...d, string: note.string, finger: Number(note.finger), x: stopX(semis), y: stringY(note.string) };
    })
    .filter((d): d is NonNullable<typeof d> => d != null);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={title}>
      <rect x={NUT} y={TOP - 12} width={END - NUT} height={GAP * 3 + 24} rx={4} className="fill-tray" />
      {Array.from({ length: SEMITONES }, (_, i) => (
        <line key={i} x1={xAt(i + 1)} x2={xAt(i + 1)} y1={TOP - 12} y2={TOP + GAP * 3 + 12} className="stroke-border" strokeWidth={1} />
      ))}
      {/* Where the hand sits in 1st and 3rd position (finger 1). */}
      {[2, 5].map((n) => (
        <circle key={n} cx={(xAt(n - 1) + xAt(n)) / 2} cy={H - 6} r={2.5} className="fill-staff-line" />
      ))}
      <rect x={NUT - 3} y={TOP - 14} width={5} height={GAP * 3 + 28} rx={1.5} className="fill-staff-line" />

      {STRINGS_TOP_DOWN.map((s, i) => (
        <g key={s}>
          <text x={10} y={stringY(s) + 4} className="fill-muted-foreground font-mono text-[11px]">
            {stringName(s)}
          </text>
          <line x1={NUT} x2={END} y1={stringY(s)} y2={stringY(s)} strokeWidth={0.9 + i * 0.35} className="stroke-staff-line" />
        </g>
      ))}

      {placed.map((d) => (
        <g key={d.key} className={cn("transition-opacity duration-150", d.tone === "preview" && "opacity-70")}>
          <circle
            cx={d.x}
            cy={d.y}
            r={11}
            className={cn(
              d.tone === "answer" && "fill-annotation",
              d.tone === "playing" && "fill-foreground",
              d.tone === "wrong" && "fill-none stroke-destructive",
              d.tone === "preview" && "fill-none stroke-annotation",
              d.tone === "solid" && "fill-annotation-soft stroke-annotation",
              d.tone === "shaky" && "fill-sheet stroke-warn",
              d.tone === "weak" && "fill-destructive stroke-destructive"
            )}
            strokeWidth={2}
            strokeDasharray={d.tone === "preview" ? "3 3" : undefined}
          />
          <text
            x={d.x}
            y={d.y + 3.5}
            textAnchor="middle"
            className={cn(
              "text-[10px] font-medium",
              d.tone === "answer" || d.tone === "playing" || d.tone === "weak"
                ? "fill-primary-foreground"
                : d.tone === "wrong"
                  ? "fill-destructive"
                  : d.tone === "shaky"
                    ? "fill-warn"
                    : "fill-annotation"
            )}
          >
            {d.label}
          </text>
          {d.index != null && (
            <text x={d.x + 12} y={d.y - 9} className="fill-muted-foreground font-mono text-[9px]">
              {d.index}
            </text>
          )}
          <title>{`${d.label} · ${stringName(d.string)} · ${d.finger}`}</title>
        </g>
      ))}
    </svg>
  );
}
