"use client";

import { MAX_SEMITONE } from "@/lib/violin/handShape";
import { cn } from "@/lib/utils";

const W = 300;
const NUT = 50;
const ROW = 30;
const H = NUT + MAX_SEMITONE * ROW + 14;
const X = [66, 126, 186, 246];
/** Every row is one semitone; the open string sits above the nut. */
const y = (semitone: number) => (semitone === 0 ? 28 : NUT + semitone * ROW - ROW / 2);

export interface BoardDot {
  string: number;
  semitone: number;
  label: string;
  /** Small text beside the dot, e.g. the note name. */
  name?: string;
  tone?: "plain" | "key" | "active" | "right" | "wrong";
  /** A lowered finger placement, drawn dashed. */
  low?: boolean;
}

const CIRCLE: Record<NonNullable<BoardDot["tone"]>, string> = {
  plain: "fill-sheet stroke-foreground",
  key: "fill-annotation-soft stroke-annotation",
  active: "fill-annotation stroke-annotation",
  right: "fill-annotation stroke-annotation",
  wrong: "fill-destructive stroke-destructive",
};
const TEXT: Record<NonNullable<BoardDot["tone"]>, string> = {
  plain: "fill-foreground",
  key: "fill-annotation",
  active: "fill-sheet",
  right: "fill-sheet",
  wrong: "fill-sheet",
};

/** The fingerboard in first position, one row per semitone, for hand shapes and tap-to-answer drills. */
export function FirstPositionBoard({
  dots,
  close = [],
  onPress,
  stringName,
  describe,
  title,
}: {
  dots: BoardDot[];
  /** Brackets joining two fingers a half step apart: [string, from semitone, to semitone]. */
  close?: [number, number, number][];
  onPress?: (string: number, semitone: number) => void;
  stringName: (string: number) => string;
  describe: (dot: BoardDot) => string;
  title: string;
}) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={title} className="block h-auto w-full max-w-[340px] select-none">
      <path d={`M40 ${NUT} L272 ${NUT} L278 ${H - 4} L34 ${H - 4} Z`} className="fill-tray stroke-border" />
      {X.map((x, i) => (
        <g key={i}>
          <text x={x} y={11} textAnchor="middle" className="fill-muted-foreground font-mono text-[11px]">
            {stringName(i)}
          </text>
          <line x1={x} x2={x} y1={NUT} y2={H - 4} strokeWidth={2.6 - i * 0.5} className="stroke-staff-line" />
        </g>
      ))}
      <line x1={40} x2={272} y1={NUT} y2={NUT} strokeWidth={4} className="stroke-foreground" />

      {close.map(([string, from, to]) => (
        <line
          key={`${string}-${from}`}
          x1={X[string] - 18}
          x2={X[string] - 18}
          y1={y(from)}
          y2={y(to)}
          strokeWidth={4}
          strokeLinecap="round"
          className="stroke-annotation"
        />
      ))}

      {dots.map((dot) => {
        const tone = dot.tone ?? "plain";
        const cx = X[dot.string];
        const cy = y(dot.semitone);
        const label = describe(dot);
        const interactive = !!onPress;
        return (
          <g
            key={`${dot.string}-${dot.semitone}`}
            role={interactive ? "button" : "img"}
            tabIndex={interactive ? 0 : undefined}
            aria-label={label}
            onClick={interactive ? () => onPress(dot.string, dot.semitone) : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onPress(dot.string, dot.semitone);
                    }
                  }
                : undefined
            }
            className={cn(interactive && "cursor-pointer outline-none [&:focus-visible>circle]:stroke-ring [&:focus-visible>circle]:[stroke-width:3]")}
          >
            <circle cx={cx} cy={cy} r={14} className="fill-transparent stroke-transparent" />
            <circle cx={cx} cy={cy} r={dot.semitone === 0 ? 10 : 11.5} strokeWidth={1.6} strokeDasharray={dot.low && tone === "plain" ? "3 2" : undefined} className={CIRCLE[tone]} />
            <text x={cx} y={cy + 4} textAnchor="middle" className={cn("pointer-events-none font-mono text-[11px] font-medium", TEXT[tone])}>
              {dot.label}
            </text>
            {dot.name && (
              <text x={cx + 16} y={cy + 4} className="pointer-events-none fill-muted-foreground text-[10px]">
                {dot.name}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
