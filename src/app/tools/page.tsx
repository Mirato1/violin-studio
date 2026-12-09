"use client";

import { useRef, useSyncExternalStore } from "react";
import { AudioLines, AudioWaveform, Metronome, Minus, Play, Plus, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import {
  getServerToolsState,
  getToolsState,
  MAX_BPM,
  METERS,
  MIN_BPM,
  setDroneLevel,
  setDroneNote,
  setMetronomeBeats,
  setMetronomeBpm,
  subscribeTools,
  toggleDrone,
  toggleMetronome,
  toggleString,
} from "@/lib/audio/tools";
import { PageHeader, PageShell, Panel } from "@/components/layout/Page";
import { HowTo, ToolTitle } from "@/components/tools/ToolPanel";
import { Tuner } from "@/components/tools/Tuner";
import { cn } from "@/lib/utils";

/** G3 up to F#4: one of each pitch class, starting on the violin's lowest note. */
const DRONE_NOTES = Array.from({ length: 12 }, (_, i) => 55 + i);
/** `gauge` draws each string's thickness on its key, lowest string thickest. */
const OPEN_STRINGS = [
  { letter: "G", midi: 55, gauge: "h-1.5" },
  { letter: "D", midi: 62, gauge: "h-1" },
  { letter: "A", midi: 69, gauge: "h-0.5" },
  { letter: "E", midi: 76, gauge: "h-px" },
];

const roundButton = "flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-accent";

const startButton = (on: boolean) =>
  cn(
    "flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm whitespace-nowrap transition-colors",
    on ? "border border-annotation text-annotation" : "bg-primary text-primary-foreground"
  );

export default function ToolsPage() {
  const t = useTranslations("Tools");
  const { notation } = useNotation();
  const { drone, strings, metronome } = useSyncExternalStore(subscribeTools, getToolsState, getServerToolsState);
  const taps = useRef<number[]>([]);

  const noteName = (midi: number) => toNotation(spell(midi, null).display, notation);

  const tap = () => {
    const now = performance.now();
    const recent = taps.current.filter((time) => now - time < 2500).slice(-5);
    recent.push(now);
    taps.current = recent;
    if (recent.length < 2) return;
    const interval = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
    setMetronomeBpm(60000 / interval);
  };

  return (
    <PageShell section="tools">
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-[1fr_1fr_1.3fr_0.9fr]">
        <Panel aria-labelledby="tools-drone" title={<ToolTitle id="tools-drone" icon={<AudioWaveform />}>{t("drone.title")}</ToolTitle>} className="@container">
          <p className="text-sm text-muted-foreground">{t("drone.description")}</p>
          <div role="radiogroup" aria-label={t("drone.note")} className="grid grid-cols-4 gap-1.5 @sm:grid-cols-6">
            {DRONE_NOTES.map((midi) => {
              const on = drone.midi === midi;
              return (
                <button
                  key={midi}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setDroneNote(midi)}
                  className={cn(
                    "flex h-12 items-center justify-center rounded-md border font-serif text-xl whitespace-nowrap transition-colors",
                    on ? "border-annotation bg-annotation/10 text-annotation" : "hover:bg-accent"
                  )}
                >
                  {noteName(midi)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" aria-pressed={drone.on} onClick={() => void toggleDrone()} className={startButton(drone.on)}>
              {drone.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
              {drone.on ? t("drone.stop") : t("drone.start")}
            </button>
            <label className="flex min-w-40 flex-1 items-center gap-2.5 text-sm text-muted-foreground">
              {t("drone.level")}
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(drone.level * 100)}
                onChange={(e) => setDroneLevel(Number(e.target.value) / 100)}
                className="h-11 min-w-0 flex-1 accent-[var(--annotation)]"
              />
            </label>
          </div>
          <HowTo label={t("howTo")}>{t("drone.how")}</HowTo>
        </Panel>

        <Panel aria-labelledby="tools-metronome" title={<ToolTitle id="tools-metronome" icon={<Metronome />}>{t("metronome.title")}</ToolTitle>}>
          <div className="flex flex-1 flex-col justify-center gap-3">
            <div className="flex items-center justify-center gap-4">
              <button type="button" onClick={() => setMetronomeBpm(metronome.bpm - 4)} aria-label={t("metronome.slower")} title={t("metronome.slower")} className={roundButton}>
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <span className="flex flex-col items-center">
                <span className="w-[3ch] text-center font-serif text-8xl leading-none text-section tabular-nums">{metronome.bpm}</span>
                <span className="text-sm text-muted-foreground">{t("metronome.bpm")}</span>
              </span>
              <button type="button" onClick={() => setMetronomeBpm(metronome.bpm + 4)} aria-label={t("metronome.faster")} title={t("metronome.faster")} className={roundButton}>
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div aria-hidden="true" className="flex h-7 items-center justify-center gap-3">
              {Array.from({ length: metronome.beats }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-4 rounded-full border-2 motion-safe:transition-transform motion-safe:duration-100",
                    metronome.beat === i ? "border-annotation bg-annotation" : "border-border",
                    metronome.beat === i && i === 0 && "scale-125"
                  )}
                />
              ))}
            </div>
            <input
              type="range"
              min={MIN_BPM}
              max={MAX_BPM}
              value={metronome.bpm}
              onChange={(e) => setMetronomeBpm(Number(e.target.value))}
              aria-label={t("metronome.tempo")}
              className="h-11 w-full accent-[var(--annotation)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" aria-pressed={metronome.on} onClick={() => void toggleMetronome()} className={cn(startButton(metronome.on), "flex-1")}>
              {metronome.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
              {metronome.on ? t("metronome.stop") : t("metronome.start")}
            </button>
            <button
              type="button"
              onClick={tap}
              className={cn("flex min-h-11 flex-1 items-center justify-center rounded-full border px-4 text-sm whitespace-nowrap transition-colors hover:bg-accent")}
            >
              {t("metronome.tap")}
            </button>
          </div>
          <div role="radiogroup" aria-label={t("metronome.meter")} className="flex rounded-full border p-0.5">
            {METERS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={metronome.beats === m}
                onClick={() => setMetronomeBeats(m)}
                className={cn(
                  "h-10 min-w-11 flex-1 rounded-full px-3 text-[13px] transition-colors",
                  metronome.beats === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {m === 6 ? "6/8" : `${m}/4`}
              </button>
            ))}
          </div>
          <HowTo label={t("howTo")}>{t("metronome.how")}</HowTo>
        </Panel>

        <Tuner />

        <Panel aria-labelledby="tools-strings" title={<ToolTitle id="tools-strings" icon={<AudioLines />}>{t("strings.title")}</ToolTitle>}>
          <p className="text-sm text-muted-foreground">{t("strings.description")}</p>
          <div className="grid flex-1 auto-rows-fr grid-cols-4 gap-2 2xl:grid-cols-2">
            {OPEN_STRINGS.map((s) => {
              const on = strings.includes(s.midi);
              return (
                <button
                  key={s.midi}
                  type="button"
                  aria-pressed={on}
                  onClick={() => void toggleString(s.midi)}
                  className={cn(
                    "flex min-h-24 flex-col items-center justify-center gap-3 rounded-md border px-3 transition-colors",
                    on ? "border-annotation bg-annotation/10 text-annotation" : "hover:bg-accent"
                  )}
                >
                  <span className="font-serif text-4xl leading-none 2xl:text-5xl">{stringToNotation(s.letter, notation)}</span>
                  <span aria-hidden="true" className={cn("w-3/5 rounded-full bg-current", s.gauge, !on && "opacity-40")} />
                </button>
              );
            })}
          </div>
          <HowTo label={t("howTo")}>{t("strings.how")}</HowTo>
        </Panel>
      </div>
    </PageShell>
  );
}
