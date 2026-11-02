"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { extractPart, listParts, readMetadata, readScoreFile } from "@/lib/score/musicxml";

type ImportError = "invalid" | "storage" | "tooLarge";

export function ImportScoreButton() {
  const t = useTranslations("Import");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);

  async function importFile(file: File) {
    setBusy(true);
    setError(null);

    let payload: { title: string; composer: string; musicxml: string };
    try {
      const raw = await readScoreFile(await file.arrayBuffer());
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

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-dashed border-staff-line px-4 text-[13px] transition-colors hover:bg-accent disabled:opacity-70"
      >
        {busy ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Upload className="size-4" strokeWidth={1.8} aria-hidden="true" />
        )}
        {busy ? t("working") : t("button")}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {t(`errors.${error}`)}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      )}
    </div>
  );
}
