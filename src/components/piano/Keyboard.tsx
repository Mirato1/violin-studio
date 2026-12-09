"use client";

import { cn } from "@/lib/utils";

/** The keys drawn: C3 to C6. */
export const KEYBOARD_LOW = 48;
export const KEYBOARD_HIGH = 84;
const WHITE_W = 32;
const WHITE_H = 136;
const BLACK_W = 20;
const BLACK_H = 86;

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);

const WHITES: number[] = [];
const BLACKS: number[] = [];
for (let m = KEYBOARD_LOW; m <= KEYBOARD_HIGH; m++) (isBlack(m) ? BLACKS : WHITES).push(m);

/** "target": the key to play next; "right" / "wrong": the answer to a question. */
export type KeyTone = "target" | "right" | "wrong";

const WHITE_TONE: Record<KeyTone, string> = {
  target: "fill-[color-mix(in_oklab,var(--annotation)_14%,#fbfaf6)] stroke-annotation stroke-2",
  right: "fill-[color-mix(in_oklab,var(--annotation)_50%,#fbfaf6)] stroke-annotation stroke-2",
  wrong: "fill-[color-mix(in_oklab,var(--destructive)_45%,#fbfaf6)] stroke-destructive stroke-2",
};
const BLACK_TONE: Record<KeyTone, string> = {
  target: "fill-[color-mix(in_oklab,var(--annotation)_45%,#1c1b19)] stroke-annotation stroke-2",
  right: "fill-annotation stroke-annotation stroke-2",
  wrong: "fill-destructive stroke-destructive stroke-2",
};

/**
 * Three octaves of keys, C3 to C6. Middle C carries a mark; `fingers` are drawn on their keys.
 * `tones` colours single keys on top of `active`: the next key of an exercise, or a right / wrong answer.
 */
export function Keyboard({
  active,
  tones,
  fingers,
  onPress,
  keyLabel,
  describe,
  title,
}: {
  /** Keys shown as pressed. */
  active: number[];
  tones?: Record<number, KeyTone>;
  fingers: Record<number, number>;
  onPress: (midi: number) => void;
  /** Short name printed on a white key. */
  keyLabel: (midi: number) => string;
  /** Accessible name of a key. */
  describe: (midi: number) => string;
  title: string;
}) {
  const width = WHITES.length * WHITE_W + 2;

  return (
    <div className="overflow-x-auto pb-1">
      <svg viewBox={`0 0 ${width} ${WHITE_H + 2}`} role="group" aria-label={title} className="block h-auto w-full min-w-[680px] select-none">
        {WHITES.map((midi, i) => {
          const x = 1 + i * WHITE_W;
          const on = active.includes(midi);
          const tone = tones?.[midi];
          return (
            <g key={midi}>
              <rect
                x={x}
                y={1}
                width={WHITE_W}
                height={WHITE_H}
                rx={3}
                role="button"
                tabIndex={0}
                aria-label={describe(midi)}
                aria-pressed={on}
                onPointerDown={() => onPress(midi)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPress(midi);
                  }
                }}
                className={cn(
                  "cursor-pointer outline-none focus-visible:stroke-annotation focus-visible:stroke-2",
                  tone ? WHITE_TONE[tone] : "stroke-[#b9b6ad]",
                  !tone && (on ? "fill-[color-mix(in_oklab,var(--annotation)_30%,#fbfaf6)]" : "fill-[#fbfaf6]")
                )}
              />
              <text
                x={x + WHITE_W / 2}
                y={WHITE_H - 8}
                textAnchor="middle"
                className={cn("pointer-events-none text-[10px]", midi === 60 ? "fill-annotation font-semibold" : "fill-[#77746c]")}
              >
                {keyLabel(midi)}
              </text>
              {fingers[midi] != null && (
                <text x={x + WHITE_W / 2} y={WHITE_H - 28} textAnchor="middle" className="pointer-events-none fill-annotation font-serif text-[17px]">
                  {fingers[midi]}
                </text>
              )}
            </g>
          );
        })}
        {BLACKS.map((midi) => {
          const x = 1 + (WHITES.indexOf(midi - 1) + 1) * WHITE_W - BLACK_W / 2;
          const on = active.includes(midi);
          const tone = tones?.[midi];
          return (
            <g key={midi}>
              <rect
                x={x}
                y={1}
                width={BLACK_W}
                height={BLACK_H}
                rx={2}
                role="button"
                tabIndex={0}
                aria-label={describe(midi)}
                aria-pressed={on}
                onPointerDown={() => onPress(midi)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPress(midi);
                  }
                }}
                className={cn(
                  "cursor-pointer outline-none focus-visible:stroke-annotation focus-visible:stroke-2",
                  tone ? BLACK_TONE[tone] : on ? "fill-annotation" : "fill-[#1c1b19]"
                )}
              />
              {fingers[midi] != null && (
                <text x={x + BLACK_W / 2} y={BLACK_H - 10} textAnchor="middle" className="pointer-events-none fill-white font-serif text-[15px]">
                  {fingers[midi]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
