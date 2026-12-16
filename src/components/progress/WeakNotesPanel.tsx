"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crosshair, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import { QuizFingerboard, type DotTone, type FingerboardDot } from "@/components/theory/QuizFingerboard";
import { useNotation } from "@/contexts/NotationContext";
import { VIOLIN_NOTES } from "@/data/violinNotes";
import { stringToNotation, toNotation, toNotationFull } from "@/lib/notation";
import { cn } from "@/lib/utils";
import { Help, IconTile } from "./parts";

/** One card's record, as `/api/flashcards` returns it. */
interface CardRecord {
  noteId: string;
  easeFactor: number;
  totalReviews: number;
  correctReviews: number;
  nextReviewDate: string;
}

const NOTES = new Map(VIOLIN_NOTES.map((n) => [n.id, n]));
const START_EASE = 2.5;
const WEAKEST = 5;

/**
 * How firmly a note is known. The ease drops with every miss, slow answer or note misread in a piece
 * (SM-2), so it is the main signal; the share of right answers backs it up once there are a few.
 */
function toneOf(r: CardRecord): Exclude<DotTone, "answer" | "wrong" | "preview" | "playing"> {
  const accuracy = r.totalReviews >= 2 ? r.correctReviews / r.totalReviews : null;
  if (r.easeFactor < 1.9 || (accuracy != null && accuracy < 0.6)) return "weak";
  if (r.easeFactor < START_EASE - 0.15 || (accuracy != null && accuracy < 0.85)) return "shaky";
  return "solid";
}

/** The single-note cards seen so far: which notes are firm and which still trip the reader. */
export function WeakNotesPanel({ className }: { className?: string }) {
  const t = useTranslations("Progress.weak");
  const { notation } = useNotation();
  const [records, setRecords] = useState<CardRecord[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/flashcards")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CardRecord[]) => !cancelled && setRecords(data.filter((r) => NOTES.has(r.noteId))))
      .catch(() => !cancelled && setRecords([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const seen = (records ?? []).filter((r) => r.totalReviews > 0 || r.easeFactor < START_EASE);
  const ranked = [...seen].sort((a, b) => a.easeFactor - b.easeFactor || a.correctReviews / Math.max(1, a.totalReviews) - b.correctReviews / Math.max(1, b.totalReviews));
  const weakest = ranked.filter((r) => toneOf(r) !== "solid").slice(0, WEAKEST);
  const counts = { solid: 0, shaky: 0, weak: 0 };
  for (const r of seen) counts[toneOf(r)]++;

  const name = (id: string) => toNotationFull(NOTES.get(id)!.name, notation);
  const dots: FingerboardDot[] = seen.map((r) => {
    const note = NOTES.get(r.noteId)!;
    return { key: r.noteId, midi: note.midiNumber, string: note.string, label: toNotation(note.displayName, notation), tone: toneOf(r) };
  });

  return (
    <Panel
      aria-labelledby="progress-weak"
      className={className}
      title={
        <span id="progress-weak" className="flex items-center gap-3">
          <IconTile icon={Crosshair} />
          {t("title")}
        </span>
      }
    >
      {records == null ? (
        <p role="status" className="text-sm text-muted-foreground motion-safe:animate-pulse">{t("loading")}</p>
      ) : seen.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed px-5 py-6 text-center">
          <IconTile icon={Layers} />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{t("empty")}</p>
          <Link href="/flashcards" className="flex h-10 items-center rounded-full border px-4 text-sm hover:bg-accent">
            {t("start")}
          </Link>
        </div>
      ) : (
        <>
          <figure className="flex flex-col gap-2">
            <QuizFingerboard dots={dots} stringName={(s) => stringToNotation(s, notation)} title={t("map")} />
            <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {(["weak", "shaky", "solid"] as const).map((tone) => (
                <span key={tone} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full border",
                      tone === "weak" && "border-destructive bg-destructive",
                      tone === "shaky" && "border-warn",
                      tone === "solid" && "border-annotation bg-annotation-soft"
                    )}
                  />
                  {t(`tone.${tone}`, { count: counts[tone] })}
                </span>
              ))}
            </figcaption>
          </figure>

          {weakest.length > 0 ? (
            <div className="flex flex-col gap-1">
              <h3 className="text-[11px] tracking-wide text-muted-foreground uppercase">{t("weakest")}</h3>
              <ol className="flex flex-col">
                {weakest.map((r) => {
                  const note = NOTES.get(r.noteId)!;
                  return (
                    <li key={r.noteId} className="flex items-baseline gap-3 border-t py-2">
                      <span className={cn("w-14 shrink-0 font-serif text-2xl leading-none", toneOf(r) === "weak" ? "text-destructive" : "text-warn")}>
                        {name(r.noteId)}
                      </span>
                      <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                        {t("where", { string: stringToNotation(note.string, notation), finger: String(note.finger) })}
                      </span>
                      <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {r.totalReviews > 0 ? t("right", { right: r.correctReviews, total: r.totalReviews }) : t("fromPieces")}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("allSolid")}</p>
          )}

          <Link href="/flashcards" className="flex h-11 w-fit items-center gap-2 rounded-full bg-primary px-5 text-sm text-primary-foreground">
            {t("review")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Help summary={t("howTitle")}>{t("how")}</Help>
        </>
      )}
    </Panel>
  );
}
