import type { ViolinString } from "@/types/violin";
import { OPEN_MIDI } from "@/data/violinNotes";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];

/**
 * A small fingerboard seen from the player: where one note is stopped.
 * Distances follow the real string-length ratio, so higher positions get closer together.
 */
export function Fingerboard({
  string,
  midi,
  finger,
  label,
  stringLabel,
}: {
  string: ViolinString;
  midi: number;
  finger: number;
  label: string;
  stringLabel: (s: ViolinString) => string;
}) {
  const W = 112;
  const H = 196;
  const NUT = 22;
  const LABELS = 16;
  const semitones = midi - OPEN_MIDI[string];
  const span = Math.max(7, semitones + 2);
  const scale = (H - NUT - 10) / (1 - 2 ** (-span / 12));
  const yAt = (n: number) => NUT + scale * (1 - 2 ** (-n / 12));
  const xAt = (i: number) => 18 + i * ((W - 36) / 3);
  const si = STRINGS.indexOf(string);
  const open = semitones === 0;
  const y = open ? NUT - 11 : (yAt(semitones - 1) + yAt(semitones)) / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H + LABELS}`} width={W} height={H + LABELS} role="img" aria-label={label} className="shrink-0">
      <rect x={8} y={NUT} width={W - 16} height={H - NUT} rx={3} className="fill-tray" />
      <rect x={8} y={NUT - 3} width={W - 16} height={4} rx={1} className="fill-staff-line" />
      {STRINGS.map((s, i) => (
        <g key={s}>
          <text
            x={xAt(i)}
            y={H + 12}
            textAnchor="middle"
            className={`font-mono text-[10px] ${i === si ? "fill-foreground" : "fill-muted-foreground"}`}
          >
            {stringLabel(s)}
          </text>
          <line
            x1={xAt(i)}
            x2={xAt(i)}
            y1={NUT}
            y2={H}
            strokeWidth={2.2 - i * 0.4}
            className={i === si ? "stroke-foreground" : "stroke-staff-line"}
          />
        </g>
      ))}
      {open ? (
        <circle cx={xAt(si)} cy={y} r={7} strokeWidth={2} className="fill-none stroke-annotation" />
      ) : (
        <g>
          <circle cx={xAt(si)} cy={y} r={10} className="fill-annotation" />
          <text x={xAt(si)} y={y + 4} textAnchor="middle" className="fill-sheet font-mono text-[11px] font-semibold">
            {finger}
          </text>
        </g>
      )}
    </svg>
  );
}
