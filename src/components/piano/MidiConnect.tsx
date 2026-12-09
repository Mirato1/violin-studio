"use client";

import { Cable } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MidiInput } from "@/hooks/useMidiInput";
import { preparePiano } from "@/lib/audio/piano";

/** The connect button for a MIDI keyboard and, once asked, what came of it. Compact: it sits in a page header. */
export function MidiConnect({ midi }: { midi: MidiInput }) {
  const t = useTranslations("Piano");
  const { status, inputs } = midi;

  const connect = () => {
    // The click is also what lets the browser start the sound for keys played later.
    void preparePiano().catch(() => {});
    void midi.connect();
  };

  const message =
    status === "unsupported"
      ? t("midi.unsupported")
      : status === "denied"
        ? t("midi.denied")
        : status === "requesting"
          ? t("midi.requesting")
          : status === "ready"
            ? inputs.length
              ? t("midi.connected", { names: inputs.map((input) => input.name).join(", ") })
              : t("midi.noDevices")
            : null;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {(status === "idle" || status === "denied") && (
        <button type="button" onClick={connect} className="flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] whitespace-nowrap transition-colors hover:bg-accent">
          <Cable className="size-4" aria-hidden="true" />
          {t(status === "denied" ? "midi.retry" : "midi.connect")}
        </button>
      )}
      <p role="status" className="max-w-xs text-xs leading-snug text-muted-foreground empty:hidden">
        {status === "ready" && inputs.length > 0 && <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-annotation align-middle" />}
        {message}
      </p>
    </div>
  );
}
