"use client";

import { Cable } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MidiInput } from "@/hooks/useMidiInput";
import { pianoAttack, pianoRelease, preparePiano } from "@/lib/audio/piano";
import type { MidiNoteEvent } from "@/lib/piano/midi";

/** What is played on the keyboard sounds through the piano voice, alongside the guide. */
export const soundMidiNote = (event: MidiNoteEvent) => {
  if (event.type === "on") pianoAttack(event.midi, event.velocity);
  else pianoRelease(event.midi);
};

/**
 * The MIDI keyboard of the score workspace: the button that connects it and what is plugged in.
 * The workspace owns the connection, since it also checks the keys against the score.
 */
export function MidiThrough({ midi }: { midi: MidiInput }) {
  const t = useTranslations("Piano");
  const { status, inputs, connect } = midi;

  if (status === "idle" || status === "denied") {
    return (
      <button
        type="button"
        title={status === "denied" ? t("midi.denied") : undefined}
        onClick={() => {
          // The click is also what lets the browser start the sound for keys played later.
          void preparePiano().catch(() => {});
          void connect();
        }}
        className="flex min-h-11 items-center gap-2 text-sm transition-colors hover:text-annotation"
      >
        <Cable className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
        {t(status === "denied" ? "midi.retry" : "midi.connect")}
      </button>
    );
  }

  const connected = status === "ready" && inputs.length > 0;
  const message =
    status === "unsupported"
      ? t("midi.unsupported")
      : status === "requesting"
        ? t("midi.requesting")
        : connected
          ? t("midi.connected", { names: inputs.map((input) => input.name).join(", ") })
          : t("midi.noDevices");

  return (
    <p role="status" title={message} className="flex min-h-11 max-w-72 items-center gap-2 text-xs leading-snug text-muted-foreground">
      {connected ? (
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-annotation" />
      ) : (
        <Cable className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
      )}
      <span className="line-clamp-2">{message}</span>
    </p>
  );
}
