"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { MidiImportError, type MidiImportErrorCode } from "@/lib/midi/errors";
import { MAX_MIDI_BYTES, readMidiFile, type MidiChoice, type MidiSource } from "@/lib/midi/source";
import { midiToMusicXml } from "@/lib/midi/toMusicXml";
import { extractPart, listParts, readMetadata, readScoreFile } from "@/lib/score/musicxml";
import { cn } from "@/lib/utils";
import { MidiPartChooser } from "./MidiPartChooser";

type ImportError = "invalid" | "storage" | "tooLarge" | `midi.${MidiImportErrorCode}`;

interface ScorePayload {
  title: string;
  composer: string;
  musicxml: string;
}

/** A MIDI file read and waiting for the user to say which of its tracks to import. */
interface PendingMidi {
  source: MidiSource;
  title: string;
}

const midiError = (e: unknown): ImportError => (e instanceof MidiImportError ? `midi.${e.code}` : "midi.invalid");

/** Standard MIDI Files start with "MThd"; the extension decides for anything else (so a broken .mid gets a MIDI message). */
function isMidi(file: File, buffer: ArrayBuffer) {
  const head = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  return String.fromCharCode(...head) === "MThd" || /\.midi?$/i.test(file.name);
}

interface ImportScoreButtonProps {
  /** Just a square icon button, for the narrow sidebar beside an open score. */
  compact?: boolean;
}

export function ImportScoreButton({ compact = false }: ImportScoreButtonProps) {
  const t = useTranslations("Import");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);
  const [pendingMidi, setPendingMidi] = useState<PendingMidi | null>(null);

  async function save(payload: ScorePayload) {
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);

    if (!res?.ok) {
      setError(res?.status === 413 ? "tooLarge" : "storage");
      setBusy(false);
      return;
    }

    const { id } = (await res.json()) as { id: string };
    router.push(`/scores/${id}`);
    router.refresh();
  }

  const partLabel = (choice: MidiChoice) =>
    choice.kind === "hands"
      ? t("midi.hands")
      : choice.kind === "all"
        ? t("midi.all")
        : choice.name || t("midi.track", { number: choice.number });

  async function importMidiChoice({ source, title }: PendingMidi, choice: MidiChoice) {
    setBusy(true);
    setError(null);
    let musicxml: string;
    try {
      musicxml = midiToMusicXml(source, choice, { title, partName: partLabel(choice) }).musicxml;
    } catch (e) {
      setError(midiError(e));
      setPendingMidi(null);
      setBusy(false);
      return;
    }
    setPendingMidi(null);
    await save({ title, composer: "", musicxml });
  }

  async function importFile(file: File) {
    setBusy(true);
    setError(null);
    setPendingMidi(null);

    const buffer = await file.arrayBuffer().catch(() => null);
    if (!buffer) {
      setError("invalid");
      setBusy(false);
      return;
    }

    if (isMidi(file, buffer)) {
      let pending: PendingMidi;
      try {
        if (file.size > MAX_MIDI_BYTES) throw new MidiImportError("tooLarge");
        const source = readMidiFile(buffer);
        pending = { source, title: source.title || file.name.replace(/\.[a-z0-9]+$/i, "") || t("untitled") };
      } catch (e) {
        setError(midiError(e));
        setBusy(false);
        return;
      }
      // One part: import it. Several: the user says which.
      if (pending.source.choices.length === 1) await importMidiChoice(pending, pending.source.choices[0]);
      else {
        setPendingMidi(pending);
        setBusy(false);
      }
      return;
    }

    let payload: ScorePayload;
    try {
      const raw = await readScoreFile(buffer);
      const parts = listParts(raw);
      const best = parts.find((p) => p.isBestGuess)?.index ?? 0;
      const musicxml = extractPart(raw, best);
      const meta = readMetadata(musicxml);
      payload = {
        title: meta.title || file.name.replace(/\.(musicxml|xml|mxl)$/i, "") || t("untitled"),
        composer: meta.composer,
        musicxml,
      };
    } catch {
      setError("invalid");
      setBusy(false);
      return;
    }

    await save(payload);
  }

  const Icon = busy ? LoaderCircle : Upload;
  const icon = <Icon className={cn("size-4", busy && "animate-spin")} strokeWidth={busy ? 2 : 1.8} aria-hidden="true" />;
  const chooser = pendingMidi ? (
    <MidiPartChooser
      choices={pendingMidi.source.choices}
      busy={busy}
      floating={compact}
      onPick={(choice) => void importMidiChoice(pendingMidi, choice)}
      onCancel={() => setPendingMidi(null)}
    />
  ) : null;

  return (
    <div className={cn("flex flex-col gap-2", compact && "relative")}>
      <input
        ref={inputRef}
        type="file"
        accept=".musicxml,.xml,.mxl,.mid,.midi,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml,audio/midi,audio/x-midi"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {compact ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          title={`${t("button")}. ${t("hint")}`}
          aria-label={`${t("button")}. ${t("hint")}`}
          className="flex size-10 items-center justify-center rounded-md border transition-colors hover:bg-accent disabled:opacity-70"
        >
          {icon}
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-dashed border-staff-line px-4 text-[13px] transition-colors hover:bg-accent disabled:opacity-70"
        >
          {icon}
          {busy ? t("working") : t("button")}
        </button>
      )}
      {chooser}
      {error ? (
        <p
          role="alert"
          className={cn(
            "text-xs text-destructive",
            compact && "absolute right-0 top-full z-10 mt-1 w-56 rounded-md border bg-popover p-2 shadow-lg"
          )}
        >
          {t(`errors.${error}`)}
        </p>
      ) : compact || chooser ? null : (
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      )}
    </div>
  );
}
