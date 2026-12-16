"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpenText, ChevronDown, Columns4, Ellipsis, Mic, MicOff, Pause, Play, Repeat, Square, Timer, TrendingUp, Volume2, VolumeX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LivePitch, LoopRange, Trainer } from "@/hooks/usePractice";
import type { MicError } from "@/lib/practice/pitch";
import { cn } from "@/lib/utils";

const MIN_BPM = 30;
const MAX_BPM = 220;

function MetronomeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M6 21 9.5 3h5L18 21z" />
      <path d="m12 16 5-8" />
      <path d="M6.8 17h10.4" />
    </svg>
  );
}

/** What the guide plays on a piano score; the player takes whatever it leaves out. */
export type Guide = "both" | "right" | "left" | "none";
const GUIDES: Guide[] = ["both", "right", "left", "none"];

/** A hairline between the groups of the ledge, only where they sit on one row. */
const divider = "hidden h-7 w-px shrink-0 bg-border min-[1800px]:block";

export const chip = (on: boolean) =>
  cn(
    "flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] transition-colors",
    on ? "border-annotation text-annotation" : "border-border text-foreground hover:bg-accent"
  );

export function PracticeControls({
  playing,
  onPlay,
  onPause,
  onStop,
  bpm,
  onBpm,
  trainer,
  onTrainer,
  repetitions,
  loop,
  loopLabel,
  onClearLoop,
  metronome,
  onMetronome,
  reference,
  onReference,
  guide,
  onGuide,
  countIn,
  onCountIn,
  count,
  listening,
  onListen,
  micError,
  live,
  noteName,
  accuracy,
  keys,
  finder,
  onFinder,
  readHref,
  children,
}: {
  playing: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  bpm: number;
  onBpm: (bpm: number) => void;
  trainer: Trainer;
  onTrainer: (t: Trainer) => void;
  repetitions: number;
  loop: LoopRange | null;
  loopLabel: string | null;
  onClearLoop: () => void;
  metronome: boolean;
  onMetronome: (on: boolean) => void;
  reference: boolean;
  onReference: (on: boolean) => void;
  /** Piano scores: a hand selector takes the place of the on/off guide. */
  guide?: Guide;
  onGuide?: (guide: Guide) => void;
  countIn: boolean;
  onCountIn: (on: boolean) => void;
  /** Beat being counted before the music starts, or null. */
  count: number | null;
  listening: boolean;
  /** Left out where intonation means nothing (a piano): the microphone controls are not shown. */
  onListen?: () => void;
  micError: MicError | null;
  live: LivePitch | null;
  noteName: (midi: number) => string;
  accuracy: { inTune: number; total: number } | null;
  /** Piano with a MIDI keyboard: notes judged, how many were right on time, and wrong keys. */
  keys?: { right: number; total: number; wrong: number } | null;
  /** Violin scores: the panel that shows where a note is played. */
  finder?: boolean;
  onFinder?: (on: boolean) => void;
  /** Violin pieces: the reading drill on this piece, from the looped bar. */
  readHref?: string;
  /** Extra controls at the end of the ledge (the recorder). */
  children?: ReactNode;
}) {
  const t = useTranslations("Practice");
  /** Phones: whether the secondary controls are unfolded. */
  const [more, setMore] = useState(false);
  const sharp = live && live.cents > 10;
  const flat = live && live.cents < -10;
  // A piano ledge also holds the hand selector: two well-known toggles go down to their icon to keep one row.
  const dense = !!(guide && onGuide);
  const label = dense ? "hidden min-[2100px]:inline" : undefined;

  return (
    // Left to right: transport and tempo, what shapes the run-through, and (pushed to the end) listening back.
    // On a phone they take their own row under the mode switch.
    <div className="flex min-w-0 grow basis-full flex-wrap items-center gap-x-2 gap-y-1.5 py-1 sm:basis-0">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={playing ? onPause : onPlay}
          aria-label={playing ? t("pause") : t("play")}
          title={playing ? t("pause") : t("play")}
          className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          {playing ? <Pause className="size-5" fill="currentColor" aria-hidden="true" /> : <Play className="size-5 translate-x-px" fill="currentColor" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={onStop}
          aria-label={t("stop")}
          title={t("stop")}
          className="flex size-11 items-center justify-center rounded-full hover:bg-accent"
        >
          <Square className="size-4" aria-hidden="true" />
        </button>
      </div>

      {count != null && (
        <span role="status" aria-label={t("counting", { beat: count })} className="w-6 text-center font-serif text-[28px] leading-none text-annotation">
          {count}
        </span>
      )}

      <label className="flex items-center gap-2.5">
        <span className="min-w-16 font-mono text-sm">♩ = {bpm}</span>
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={bpm}
          onChange={(e) => onBpm(Number(e.target.value))}
          aria-label={t("tempo")}
          className="h-11 w-28 accent-[var(--annotation)]"
        />
      </label>

      <span aria-hidden="true" className={divider} />

      <div className="flex items-center">
        <span className={chip(!!loop)} title={t("loopHint")}>
          <Repeat className="size-4" aria-hidden="true" />
          {loop && loopLabel ? loopLabel : t("loopIdle")}
          {loop && repetitions > 0 && <span className="font-mono text-xs">×{repetitions}</span>}
        </span>
        {loop && (
          <button
            type="button"
            onClick={onClearLoop}
            aria-label={t("clearLoop")}
            title={t("clearLoop")}
            className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* On a phone only the transport, the tempo and the loop stay out; the rest folds behind "More". */}
      <button
        type="button"
        onClick={() => setMore((v) => !v)}
        aria-expanded={more}
        aria-controls="ledge-more"
        className={cn(chip(more), "sm:hidden")}
      >
        {more ? <ChevronDown className="size-4" aria-hidden="true" /> : <Ellipsis className="size-4" aria-hidden="true" />}
        {t(more ? "less" : "more")}
      </button>

      <div id="ledge-more" className={cn("contents", !more && "max-sm:hidden")}>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-pressed={trainer.enabled}
          onClick={() => onTrainer({ ...trainer, enabled: !trainer.enabled })}
          title={t("trainerHint", { step: trainer.step, target: trainer.target })}
          className={chip(trainer.enabled)}
        >
          <TrendingUp className="size-4" aria-hidden="true" />
          {t("trainer")}
        </button>
        {trainer.enabled && (
          <label className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
            →
            <input
              type="number"
              min={MIN_BPM}
              max={MAX_BPM}
              value={trainer.target}
              onChange={(e) => onTrainer({ ...trainer, target: Math.max(MIN_BPM, Math.min(MAX_BPM, Number(e.target.value) || MIN_BPM)) })}
              aria-label={t("trainerTarget")}
              className="h-9 w-14 rounded-md border bg-sheet px-1.5 text-center text-sm text-foreground"
            />
          </label>
        )}
      </div>

      <button
        type="button"
        aria-pressed={countIn}
        onClick={() => onCountIn(!countIn)}
        aria-label={t("countIn")}
        title={dense ? `${t("countIn")}: ${t("countInHint")}` : t("countInHint")}
        className={chip(countIn)}
      >
        <Timer className="size-4" aria-hidden="true" />
        <span className={label}>{t("countIn")}</span>
      </button>

      <button
        type="button"
        aria-pressed={metronome}
        onClick={() => onMetronome(!metronome)}
        aria-label={t("metronome")}
        title={dense ? t("metronome") : undefined}
        className={chip(metronome)}
      >
        <MetronomeIcon className="size-4" />
        <span className={label}>{t("metronome")}</span>
      </button>

      {guide && onGuide ? (
        <div role="group" aria-label={t("guide.label")} title={t("guide.hint")} className="flex h-11 items-center gap-0.5 rounded-full border p-0.5 pl-3 text-[13px]">
          {guide === "none" ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
          <span className="mr-1.5 ml-1 hidden whitespace-nowrap min-[2100px]:inline">{t("guide.label")}</span>
          <span aria-hidden="true" className="w-1 min-[2100px]:hidden" />
          {GUIDES.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={guide === g}
              onClick={() => onGuide(g)}
              className={cn(
                "h-9 rounded-full px-2.5 whitespace-nowrap transition-colors",
                guide === g ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`guide.${g}`)}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" aria-pressed={reference} onClick={() => onReference(!reference)} className={chip(reference)}>
          {reference ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
          {t("reference")}
        </button>
      )}

      {readHref && (
        <Link href={readHref} title={t("readHint")} className={chip(false)}>
          <BookOpenText className="size-4" aria-hidden="true" />
          {t("read")}
        </Link>
      )}

      {onFinder && (
        <button type="button" aria-pressed={!!finder} onClick={() => onFinder(!finder)} title={t("finder.toggleHint")} className={chip(!!finder)}>
          <Columns4 className="size-4" aria-hidden="true" />
          {t("finder.toggle")}
        </button>
      )}
      </div>

      {/* Listening back; while the microphone listens its reading stays in sight on a phone too. */}
      <div className={cn("ml-auto flex flex-wrap items-center gap-x-2 gap-y-1.5", !more && !listening && "max-sm:hidden")}>
        {onListen && (
          <div className="flex items-center gap-3">
            <button type="button" aria-pressed={listening} onClick={onListen} className={chip(listening)}>
              {listening ? <Mic className="size-4" aria-hidden="true" /> : <MicOff className="size-4" aria-hidden="true" />}
              {t("intonation")}
            </button>
            {listening && (
              <div role="status" aria-live="off" className="flex items-center gap-3">
                <span className="w-12 font-serif text-[26px] leading-none">{live ? noteName(live.note) : "—"}</span>
                <div className="flex flex-col gap-1">
                  <span className={cn("font-mono text-xs", sharp || flat ? "text-warn" : "text-muted-foreground")}>
                    {live ? `${live.cents > 0 ? "▲ +" : live.cents < 0 ? "▼ −" : ""}${Math.abs(live.cents)} ¢` : t("listening")}
                  </span>
                  <div aria-hidden="true" className="relative h-2.5 w-24">
                    <div className="absolute inset-x-0 top-1 h-0.5 bg-border" />
                    <div className="absolute top-0 left-1/2 h-2.5 w-px bg-muted-foreground" />
                    {live && (
                      <div
                        className={cn("absolute -top-0.5 h-3.5 w-[3px] rounded-full", sharp || flat ? "bg-warn" : "bg-annotation")}
                        style={{ left: `calc(${50 + Math.max(-50, Math.min(50, live.cents))}% - 1.5px)` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
            {micError && <span role="alert" className="max-w-56 text-xs text-destructive">{t(`micError.${micError}`)}</span>}
            {accuracy && accuracy.total > 0 && (
              <span className="font-mono text-xs text-muted-foreground">
                {t("accuracy", { percent: Math.round((accuracy.inTune / accuracy.total) * 100), total: accuracy.total })}
              </span>
            )}
          </div>
        )}

        {keys && (keys.total > 0 || keys.wrong > 0) && (
          <span role="status" aria-live="off" title={t("keys.legend")} className="font-mono text-xs whitespace-nowrap text-muted-foreground">
            {t("keys.summary", { percent: keys.total ? Math.round((keys.right / keys.total) * 100) : 0, total: keys.total, wrong: keys.wrong })}
          </span>
        )}

        {children}
      </div>
    </div>
  );
}
