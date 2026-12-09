"use client";

import { useEffect, useState } from "react";
import { Mic, Minus, Plus, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { useTuner } from "@/hooks/useTuner";
import { stringToNotation, toNotation } from "@/lib/notation";
import {
  clampA4,
  DEFAULT_A4,
  IN_TUNE_CENTS,
  MAX_A4,
  MIN_A4,
  readTuning,
  VIOLIN_STRINGS,
  type TunerMode,
  type TunerReading,
} from "@/lib/tuner/tuner";
import { spell } from "@/lib/violin/spelling";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "violin-studio-tuner";
const MODES: TunerMode[] = ["violin", "chromatic"];
const TICKS = [-50, -25, 0, 25, 50];

function loadSaved(): { a4: number; mode: TunerMode } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    const a4 = Number(stored?.a4);
    return {
      a4: Number.isFinite(a4) && a4 > 0 ? clampA4(a4) : DEFAULT_A4,
      mode: stored?.mode === "chromatic" ? "chromatic" : "violin",
    };
  } catch {
    return { a4: DEFAULT_A4, mode: "violin" };
  }
}

function save(value: { a4: number; mode: TunerMode }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // private mode etc.
  }
}

const pill = (on: boolean) =>
  cn(
    "flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
    on ? "border-annotation text-annotation" : "hover:bg-accent"
  );

const signed = (cents: number) => `${cents > 0 ? "+" : cents < 0 ? "−" : ""}${Math.abs(cents)}`;

export function Tuner() {
  const t = useTranslations("Tuner");
  const tMic = useTranslations("Practice");
  const { notation } = useNotation();
  const { listening, error, frequency, announced, toggle } = useTuner();
  const [a4, setA4] = useState(DEFAULT_A4);
  const [mode, setMode] = useState<TunerMode>("violin");

  // Restore the reference pitch and mode (browser-only, so after mount).
  useEffect(() => {
    const saved = loadSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setA4(saved.a4);
    setMode(saved.mode);
  }, []);

  const chooseA4 = (hz: number) => {
    const next = clampA4(hz);
    setA4(next);
    save({ a4: next, mode });
  };

  const chooseMode = (next: TunerMode) => {
    setMode(next);
    save({ a4, mode: next });
  };

  const stringName = (index: number) => stringToNotation(VIOLIN_STRINGS[index].letter, notation);
  const noteName = (midi: number) => toNotation(spell(midi, null).display, notation);

  const guidance = (r: TunerReading) => {
    const cents = Math.abs(r.cents);
    if (r.string == null) {
      if (cents <= IN_TUNE_CENTS) return t("inTune");
      return r.cents < 0 ? t("flat", { cents }) : t("sharp", { cents });
    }
    const string = stringName(r.string);
    if (!r.onString) return r.midi < VIOLIN_STRINGS[r.string].midi ? t("farBelow", { string }) : t("farAbove", { string });
    if (cents <= IN_TUNE_CENTS) return t("stringInTune", { string });
    return r.cents < 0 ? t("tighten", { string, cents }) : t("loosen", { string, cents });
  };

  const reading = frequency == null ? null : readTuning(frequency, a4, mode);
  // In violin mode only an open string counts as "in tune", not whatever semitone is nearest.
  const inTune = !!reading && Math.abs(reading.cents) <= IN_TUNE_CENTS && (mode === "chromatic" || reading.onString);
  const spoken = announced == null ? null : readTuning(announced, a4, mode);
  const needle = reading ? Math.max(-50, Math.min(50, reading.cents)) : 0;

  return (
    <section aria-labelledby="tools-tuner" className="flex flex-col gap-4 border-t pt-6">
      <div className="max-w-2xl">
        <h2 id="tools-tuner" className="font-serif text-3xl">{t("title")}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          aria-pressed={listening}
          onClick={() => void toggle()}
          className={cn(
            "flex min-h-11 items-center gap-2 self-start rounded-full px-5 text-sm transition-colors",
            listening ? "border border-annotation text-annotation" : "bg-primary text-primary-foreground"
          )}
        >
          {listening ? <Square className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
          {listening ? t("stop") : t("start")}
        </button>

        <div role="radiogroup" aria-label={t("mode")} className="flex rounded-full border p-0.5">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => chooseMode(m)}
              className={cn(
                "h-9 min-w-11 rounded-full px-3 text-[13px] transition-colors",
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t(m)}
            </button>
          ))}
        </div>

        <div role="group" aria-label={t("reference")} className="flex items-center gap-2">
          <button type="button" onClick={() => chooseA4(a4 - 1)} disabled={a4 <= MIN_A4} aria-label={t("referenceLower")} title={t("referenceLower")} className={cn(pill(false), "disabled:opacity-40")}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="min-w-[11ch] text-center font-mono text-sm tabular-nums">
            {stringToNotation("A", notation)} = {a4} Hz
          </span>
          <button type="button" onClick={() => chooseA4(a4 + 1)} disabled={a4 >= MAX_A4} aria-label={t("referenceHigher")} title={t("referenceHigher")} className={cn(pill(false), "disabled:opacity-40")}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{tMic(`micError.${error}`)}</p>}

      {listening && (
        <div className="flex max-w-2xl flex-col gap-4 rounded-lg border bg-sheet p-4 sm:p-6">
          {mode === "violin" && (
            <div aria-hidden="true" className="flex gap-2">
              {VIOLIN_STRINGS.map((s, i) => {
                const on = reading?.string === i;
                return (
                  <span
                    key={s.midi}
                    className={cn(
                      "flex h-11 min-w-14 items-center justify-center rounded-full border px-3 font-serif text-2xl transition-colors",
                      !on && "text-muted-foreground",
                      on && (inTune ? "border-annotation bg-annotation/10 text-annotation" : "border-warn text-warn")
                    )}
                  >
                    {stringName(i)}
                  </span>
                );
              })}
            </div>
          )}

          <div aria-hidden="true" className="flex items-end justify-between gap-4">
            <span className={cn("font-serif text-7xl leading-none", reading ? (inTune ? "text-annotation" : "text-warn") : "text-muted-foreground")}>
              {reading ? noteName(reading.midi) : "—"}
              {reading && <span className="ml-1 text-3xl">{spell(reading.midi, null).octave}</span>}
            </span>
            <span className="flex flex-col items-end gap-1 font-mono tabular-nums">
              <span className={cn("text-2xl", reading ? (inTune ? "text-annotation" : "text-warn") : "text-muted-foreground")}>
                {reading ? `${signed(reading.cents)} ¢` : "— ¢"}
              </span>
              <span className="text-sm text-muted-foreground">{frequency != null ? `${frequency.toFixed(1)} Hz` : "— Hz"}</span>
            </span>
          </div>

          <div aria-hidden="true" className="flex flex-col gap-1.5">
            <div className="relative h-14 rounded-md bg-tray">
              <div className="absolute inset-y-0 left-[45%] w-[10%] bg-annotation/20" />
              {TICKS.map((tick) => (
                <div
                  key={tick}
                  className={cn("absolute w-px -translate-x-1/2 bg-muted-foreground", tick === 0 ? "inset-y-0 w-0.5" : "inset-y-4 opacity-50")}
                  style={{ left: `${50 + tick}%` }}
                />
              ))}
              {reading && (
                <div
                  className={cn("absolute inset-y-1 w-1.5 -translate-x-1/2 rounded-full transition-[left] duration-100 ease-linear", inTune ? "bg-annotation" : "bg-warn")}
                  style={{ left: `${50 + needle}%` }}
                />
              )}
            </div>
            <div className="flex justify-between font-mono text-xs text-muted-foreground">
              <span>−50 · {t("low")}</span>
              <span>0</span>
              <span>{t("high")} · +50</span>
            </div>
          </div>

          <p aria-hidden="true" className={cn("min-h-6 text-sm", reading ? (inTune ? "text-annotation" : "text-warn") : "text-muted-foreground")}>
            {reading ? guidance(reading) : t("listening")}
          </p>

          <p role="status" className="sr-only">
            {spoken ? `${noteName(spoken.midi)} ${spell(spoken.midi, null).octave}. ${guidance(spoken)}` : t("listening")}
          </p>
        </div>
      )}

      <p className="max-w-2xl text-sm leading-relaxed">{t("how")}</p>
    </section>
  );
}
