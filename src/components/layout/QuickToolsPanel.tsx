"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Minus, Play, Plus, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import {
  getServerToolsState,
  getToolsState,
  setDroneNote,
  setMetronomeBpm,
  subscribeTools,
  toggleDrone,
  toggleMetronome,
} from "@/lib/audio/tools";
import { cn } from "@/lib/utils";

const DRONE_NOTES = Array.from({ length: 12 }, (_, i) => 55 + i);

const toggle = (on: boolean) =>
  cn(
    "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors",
    on ? "border border-annotation text-annotation" : "bg-primary text-primary-foreground"
  );
const stepper = "flex size-9 shrink-0 items-center justify-center rounded-full border hover:bg-accent";

/** The drone and the metronome, reachable from any page. Loaded on demand: it pulls in the audio engine. */
export default function QuickToolsPanel({ onNavigate }: { onNavigate: () => void }) {
  const t = useTranslations("Tools");
  const { notation } = useNotation();
  const { drone, metronome } = useSyncExternalStore(subscribeTools, getToolsState, getServerToolsState);

  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="text-sm">{t("drone.title")}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleDrone()}
            aria-pressed={drone.on}
            aria-label={drone.on ? t("drone.stop") : t("drone.start")}
            title={drone.on ? t("drone.stop") : t("drone.start")}
            className={toggle(drone.on)}
          >
            {drone.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
          </button>
          <select
            value={drone.midi}
            onChange={(e) => setDroneNote(Number(e.target.value))}
            aria-label={t("drone.note")}
            className="h-11 min-w-0 flex-1 rounded-md border bg-sheet px-3 text-sm"
          >
            {DRONE_NOTES.map((midi) => (
              <option key={midi} value={midi}>
                {toNotation(spell(midi, null).display, notation)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t pt-3">
        <span className="text-sm">{t("metronome.title")}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleMetronome()}
            aria-pressed={metronome.on}
            aria-label={metronome.on ? t("metronome.stop") : t("metronome.start")}
            title={metronome.on ? t("metronome.stop") : t("metronome.start")}
            className={toggle(metronome.on)}
          >
            {metronome.on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" fill="currentColor" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => setMetronomeBpm(metronome.bpm - 4)} aria-label={t("metronome.slower")} title={t("metronome.slower")} className={stepper}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="flex-1 text-center font-mono text-sm">
            {metronome.bpm} {t("metronome.bpm")}
          </span>
          <button type="button" onClick={() => setMetronomeBpm(metronome.bpm + 4)} aria-label={t("metronome.faster")} title={t("metronome.faster")} className={stepper}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Link href="/tools" onClick={onNavigate} className="border-t pt-3 text-xs text-muted-foreground hover:text-foreground">
        {t("allTools")}
      </Link>
    </>
  );
}
