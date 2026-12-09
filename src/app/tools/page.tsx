"use client";

import { useRef, useSyncExternalStore } from "react";
import { Minus, Play, Plus, Square } from "lucide-react";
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
import { Tuner } from "@/components/tools/Tuner";
import { cn } from "@/lib/utils";

/** G3 up to F#4: one of each pitch class, starting on the violin's lowest note. */
const DRONE_NOTES = Array.from({ length: 12 }, (_, i) => 55 + i);
const OPEN_STRINGS = [
  { letter: "G", midi: 55 },
  { letter: "D", midi: 62 },
  { letter: "A", midi: 69 },
  { letter: "E", midi: 76 },
];

const pill = (on: boolean) =>
  cn(
    "flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
    on ? "border-annotation text-annotation" : "hover:bg-accent"
  );

const startButton = (on: boolean) =>
  cn(
    "flex min-h-11 items-center gap-2 self-start rounded-full px-5 text-sm transition-colors",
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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>

      <section aria-labelledby="tools-drone" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="tools-drone" className="font-serif text-3xl">{t("drone.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("drone.description")}</p>
        </div>
        <div role="radiogroup" aria-label={t("drone.note")} className="flex flex-wrap gap-1.5">
          {DRONE_NOTES.map((midi) => (
            <button key={midi} type="button" role="radio" aria-checked={drone.midi === midi} onClick={() => setDroneNote(midi)} className={pill(drone.midi === midi)}>
              {noteName(midi)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" aria-pressed={drone.on} onClick={() => void toggleDrone()} className={startButton(drone.on)}>
            {drone.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
            {drone.on ? t("drone.stop") : t("drone.start")}
          </button>
          <label className="flex items-center gap-2.5 text-sm text-muted-foreground">
            {t("drone.level")}
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(drone.level * 100)}
              onChange={(e) => setDroneLevel(Number(e.target.value) / 100)}
              className="h-11 w-36 accent-[var(--annotation)]"
            />
          </label>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed">{t("drone.how")}</p>
      </section>

      <section aria-labelledby="tools-metronome" className="flex flex-col gap-4 border-t pt-6">
        <h2 id="tools-metronome" className="font-serif text-3xl">{t("metronome.title")}</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={() => setMetronomeBpm(metronome.bpm - 4)} aria-label={t("metronome.slower")} title={t("metronome.slower")} className={pill(false)}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="flex items-baseline gap-2">
            <span className="w-[3ch] text-center font-serif text-6xl leading-none tabular-nums">{metronome.bpm}</span>
            <span className="text-sm text-muted-foreground">{t("metronome.bpm")}</span>
          </span>
          <button type="button" onClick={() => setMetronomeBpm(metronome.bpm + 4)} aria-label={t("metronome.faster")} title={t("metronome.faster")} className={pill(false)}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
          <div aria-hidden="true" className="flex items-center gap-2 pl-2">
            {Array.from({ length: metronome.beats }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "size-4 rounded-full border-2",
                  metronome.beat === i ? "border-annotation bg-annotation" : "border-border",
                  metronome.beat === i && i === 0 && "scale-125"
                )}
              />
            ))}
          </div>
        </div>
        <input
          type="range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={metronome.bpm}
          onChange={(e) => setMetronomeBpm(Number(e.target.value))}
          aria-label={t("metronome.tempo")}
          className="h-11 w-full max-w-sm accent-[var(--annotation)]"
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" aria-pressed={metronome.on} onClick={() => void toggleMetronome()} className={startButton(metronome.on)}>
            {metronome.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
            {metronome.on ? t("metronome.stop") : t("metronome.start")}
          </button>
          <div role="radiogroup" aria-label={t("metronome.meter")} className="flex rounded-full border p-0.5">
            {METERS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={metronome.beats === m}
                onClick={() => setMetronomeBeats(m)}
                className={cn(
                  "h-9 min-w-11 rounded-full px-3 text-[13px] transition-colors",
                  metronome.beats === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {m === 6 ? "6/8" : `${m}/4`}
              </button>
            ))}
          </div>
          <button type="button" onClick={tap} className={pill(false)}>
            {t("metronome.tap")}
          </button>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed">{t("metronome.how")}</p>
      </section>

      <Tuner />

      <section aria-labelledby="tools-strings" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="tools-strings" className="font-serif text-3xl">{t("strings.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("strings.description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {OPEN_STRINGS.map((s) => {
            const on = strings.includes(s.midi);
            return (
              <button key={s.midi} type="button" aria-pressed={on} onClick={() => void toggleString(s.midi)} className={cn(pill(on), "min-w-16 font-serif text-2xl")}>
                {stringToNotation(s.letter, notation)}
              </button>
            );
          })}
        </div>
        <p className="max-w-2xl text-sm leading-relaxed">{t("strings.how")}</p>
      </section>
    </div>
  );
}
