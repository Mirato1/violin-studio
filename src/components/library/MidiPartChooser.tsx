"use client";

import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import type { MidiChoice } from "@/lib/midi/source";
import { toNotationFull } from "@/lib/notation";
import { cn } from "@/lib/utils";

const PITCH_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const pitchName = (midi: number) => `${PITCH_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

interface MidiPartChooserProps {
  choices: MidiChoice[];
  busy: boolean;
  /** Float below the compact import button instead of sitting in the page. */
  floating?: boolean;
  onPick: (choice: MidiChoice) => void;
  onCancel: () => void;
}

/** A MIDI file with several tracks: which one becomes the score. */
export function MidiPartChooser({ choices, busy, floating = false, onPick, onCancel }: MidiPartChooserProps) {
  const t = useTranslations("Import.midi");
  const { notation } = useNotation();

  const label = (choice: MidiChoice) =>
    choice.kind === "hands" ? t("hands") : choice.kind === "all" ? t("all") : choice.name || t("track", { number: choice.number });

  return (
    <div
      role="group"
      aria-label={t("choose")}
      className={cn(
        "flex flex-col gap-2 rounded-md border bg-popover p-2 text-popover-foreground",
        floating && "absolute right-0 top-full z-10 mt-1 w-64 shadow-lg"
      )}
    >
      <p className="text-xs text-muted-foreground">{t("choose")}</p>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        {choices.map((choice) => (
          <li key={choice.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(choice)}
              className="flex min-h-11 w-full flex-col items-start justify-center rounded-md border px-3 py-1.5 text-left transition-colors hover:bg-accent disabled:opacity-70"
            >
              <span className="text-[13px]">{label(choice)}</span>
              <span className="text-xs text-muted-foreground">
                {t("details", {
                  count: choice.noteCount,
                  low: toNotationFull(pitchName(choice.low), notation),
                  high: toNotationFull(pitchName(choice.high), notation),
                })}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="min-h-9 self-end rounded-md px-3 text-xs text-muted-foreground transition-colors hover:bg-accent disabled:opacity-70"
      >
        {t("cancel")}
      </button>
    </div>
  );
}
