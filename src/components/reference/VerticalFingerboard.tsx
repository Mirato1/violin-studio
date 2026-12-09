"use client";

import type { KeyboardEvent } from "react";
import type { ViolinString } from "@/types/violin";
import {
  OPEN_MIDI,
  POSITION_BASE,
  POSITIONS,
  getPositionNotes,
  type PositionNumber,
} from "@/lib/positions";
import { cn } from "@/lib/utils";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const MAX_SEMITONES = 16;

const W = 380;
const NUT = 76;
const BOTTOM = 860;
const BOARD_LEFT = 92;
const BOARD_RIGHT = 336;
const stringX = (i: number) => 122 + i * 62;
const LENGTH = (BOTTOM - NUT) / (1 - 2 ** (-MAX_SEMITONES / 12));
/** Distance from the nut follows the real string-length ratio, so positions get closer higher up. */
const yAt = (n: number) => NUT + LENGTH * (1 - 2 ** (-n / 12));
const noteY = (n: number) => (n === 0 ? 50 : (yAt(n - 1) + yAt(n)) / 2);

export interface FingerboardSelection {
  string: ViolinString;
  midi: number;
}

export function VerticalFingerboard({
  position,
  onPosition,
  labels,
  scale,
  selected,
  onSelect,
  noteName,
  stringName,
  describe,
  positionLabel,
  title,
  className,
}: {
  /** Sizing of the drawing; by default it fills the width of its container. */
  className?: string;
  position: PositionNumber;
  onPosition: (p: PositionNumber) => void;
  labels: "notes" | "fingers";
  scale: Set<number> | null;
  selected: FingerboardSelection | null;
  onSelect: (s: FingerboardSelection) => void;
  noteName: (midi: number) => string;
  stringName: (s: ViolinString) => string;
  describe: (midi: number, string: ViolinString, finger: number | null) => string;
  positionLabel: (p: PositionNumber) => string;
  title: string;
}) {
  const base = POSITION_BASE[position];
  const bandTop = yAt(base - 2);
  const bandBottom = yAt(base + 5);

  const keyActivate = (e: KeyboardEvent, sel: FingerboardSelection) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(sel);
    }
  };

  return (
    <svg viewBox={`0 0 ${W} ${BOTTOM + 24}`} className={cn("aspect-[380/884] select-none", className ?? "h-auto w-full")} role="group" aria-label={title}>
      {/* Board */}
      <rect x={BOARD_LEFT} y={NUT} width={BOARD_RIGHT - BOARD_LEFT} height={BOTTOM - NUT} rx={6} className="fill-tray" />
      <rect x={BOARD_LEFT} y={bandTop} width={BOARD_RIGHT - BOARD_LEFT} height={bandBottom - bandTop} className="fill-annotation-soft" />
      {Array.from({ length: MAX_SEMITONES }, (_, i) => (
        <line key={i} x1={BOARD_LEFT} x2={BOARD_RIGHT} y1={yAt(i + 1)} y2={yAt(i + 1)} className="stroke-border" strokeWidth={1} />
      ))}
      <rect x={BOARD_LEFT - 4} y={NUT - 5} width={BOARD_RIGHT - BOARD_LEFT + 8} height={6} rx={2} className="fill-staff-line" />

      {/* Position markers on the left: where finger 1 sits in each position */}
      {POSITIONS.map((p) => {
        const y = noteY(POSITION_BASE[p]);
        const active = p === position;
        return (
          <g
            key={p}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={positionLabel(p)}
            onClick={() => onPosition(p)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPosition(p))}
            className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-ring"
          >
            <rect x={6} y={y - 15} width={74} height={30} rx={15} strokeWidth={2} className={active ? "fill-annotation stroke-transparent" : "fill-transparent stroke-transparent"} />
            <text x={43} y={y + 4} textAnchor="middle" className={cn("font-mono text-[13px] transition-colors motion-reduce:transition-none", active ? "fill-sheet" : "fill-muted-foreground")}>
              {positionLabel(p)}
            </text>
          </g>
        );
      })}

      {/* Strings */}
      {STRINGS.map((s, i) => (
        <g key={s}>
          <text x={stringX(i)} y={18} textAnchor="middle" className="fill-muted-foreground font-mono text-[13px]">
            {stringName(s)}
          </text>
          <line x1={stringX(i)} x2={stringX(i)} y1={NUT} y2={BOTTOM} strokeWidth={3 - i * 0.55} className="stroke-staff-line" />
        </g>
      ))}

      {/* Notes */}
      {STRINGS.map((s, i) => {
        const inPosition = new Map(getPositionNotes(s, position).map((n) => [n.midiNumber, n.finger]));
        return Array.from({ length: MAX_SEMITONES + 1 }, (_, n) => {
          const midi = OPEN_MIDI[s] + n;
          const finger = n === 0 ? 0 : inPosition.get(midi);
          const playable = finger != null;
          const isSelected = selected?.string === s && selected.midi === midi;
          const inScale = scale ? scale.has(midi) : true;
          const x = stringX(i);
          const y = noteY(n);
          const label = labels === "fingers" && finger != null ? String(finger) : noteName(midi);
          const sel = { string: s, midi };

          if (!playable && !isSelected) {
            return (
              <g
                key={midi}
                role="button"
                tabIndex={-1}
                aria-label={describe(midi, s, null)}
                onClick={() => onSelect(sel)}
                className="cursor-pointer"
              >
                <circle cx={x} cy={y} r={12} className="fill-transparent" />
                <circle cx={x} cy={y} r={3.5} className={scale && inScale ? "fill-annotation" : "fill-staff-line"} />
              </g>
            );
          }

          return (
            <g
              key={midi}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={describe(midi, s, finger ?? null)}
              onClick={() => onSelect(sel)}
              onKeyDown={(e) => keyActivate(e, sel)}
              className={cn("cursor-pointer outline-none [&:focus-visible>circle]:stroke-ring [&:focus-visible>circle]:[stroke-width:3]", !inScale && "opacity-30")}
            >
              <circle
                cx={x}
                cy={y}
                r={16}
                strokeWidth={1.5}
                className={cn(
                  isSelected ? "fill-annotation stroke-annotation" : "fill-sheet",
                  !isSelected && (scale && inScale ? "stroke-annotation" : "stroke-foreground")
                )}
              />
              <text
                x={x}
                y={y + 4}
                textAnchor="middle"
                className={cn(
                  "font-mono text-[12px] font-medium",
                  isSelected ? "fill-sheet" : scale && inScale ? "fill-annotation" : "fill-foreground"
                )}
              >
                {label}
              </text>
            </g>
          );
        });
      })}
    </svg>
  );
}

