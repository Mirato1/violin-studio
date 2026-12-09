"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { playNote } from "@/lib/audio/preview";
import {
  FINGER_AT,
  INTERVALS,
  INTERVAL_KEY,
  STRING_LETTERS,
  intervalXml,
  nameInKey,
  spotMidi,
  type BoardSpot,
  type IntervalShape,
} from "@/lib/violin/handShape";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Panel } from "@/components/layout/Page";
import { FirstPositionBoard, type BoardDot } from "@/components/violin/FirstPositionBoard";
import { cn } from "@/lib/utils";

const STEP_MS = 800;
/** Listening goes: the lower note, the upper note, then both together. */
const STEPS = ["from", "to", "both"] as const;

/** Intervals as moves of the left hand: the same distance on paper is always the same finger pattern. */
export function Intervals() {
  const t = useTranslations("Intervals");
  const { notation } = useNotation();
  const [id, setId] = useState<IntervalShape["id"]>("fifth");
  /** Index into STEPS while the interval plays. */
  const [step, setStep] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  const interval = INTERVALS.find((i) => i.id === id) ?? INTERVALS[0];
  const sounding = step != null ? STEPS[step] : null;

  const stop = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    setStep(null);
  };
  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  }, []);

  const listen = () => {
    stop();
    const run = (i: number) => {
      if (i >= STEPS.length) {
        setStep(null);
        timer.current = null;
        return;
      }
      setStep(i);
      const last = STEPS[i] === "both";
      if (STEPS[i] !== "to") void playNote(spotMidi(interval.from), last ? 1.2 : 0.7).catch(() => {});
      if (STEPS[i] !== "from") void playNote(spotMidi(interval.to), last ? 1.2 : 0.7).catch(() => {});
      timer.current = window.setTimeout(() => run(i + 1), last ? 1300 : STEP_MS);
    };
    run(0);
  };

  const stringName = (string: number) => stringToNotation(STRING_LETTERS[string], notation);
  const noteName = (spot: BoardSpot) => toNotation(nameInKey(INTERVAL_KEY, spotMidi(spot)), notation).replace("#", "♯");
  const where = (spot: BoardSpot) =>
    spot.semitone === 0
      ? t("openString", { string: stringName(spot.string) })
      : t("fingered", { string: stringName(spot.string), finger: FINGER_AT[spot.semitone] });

  const dots: BoardDot[] = (["from", "to"] as const).map((end) => ({
    ...interval[end],
    label: String(FINGER_AT[interval[end].semitone]),
    name: noteName(interval[end]),
    tone: sounding === end || sounding === "both" ? "active" : "key",
  }));
  const name = t(`names.${interval.id}`);
  const notes = { from: noteName(interval.from), to: noteName(interval.to) };

  return (
    <Panel
      aria-labelledby="intervals"
      title={
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-section-soft text-section">
            <ArrowUpDown className="size-5" />
          </span>
          <span id="intervals">{t("title")}</span>
        </span>
      }
    >
      <div role="radiogroup" aria-label={t("choose")} className="flex flex-wrap gap-1.5">
        {INTERVALS.map((i) => (
          <button
            key={i.id}
            type="button"
            role="radio"
            aria-checked={i.id === id}
            onClick={() => {
              stop();
              setId(i.id);
            }}
            className={cn(
              "min-h-10 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors",
              i.id === id ? "border-annotation text-annotation" : "hover:bg-accent"
            )}
          >
            {t(`names.${i.id}`)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
        <div className="flex w-full max-w-[270px] flex-[1_1_220px] flex-col gap-3">
          <FirstPositionBoard
            dots={dots}
            arrow={interval}
            onPress={(string, semitone) => {
              stop();
              void playNote(spotMidi({ string, semitone })).catch(() => {});
            }}
            stringName={stringName}
            describe={(dot) => `${where(dot)}: ${dot.name ?? ""}`}
            title={t("board", { interval: name, ...notes })}
          />
          <button
            type="button"
            onClick={step != null ? stop : listen}
            className="flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm hover:bg-accent"
          >
            {step != null ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            {step != null ? t("stop") : t("listen")}
          </button>
        </div>

        <div className="flex min-w-0 flex-[1_1_150px] flex-col gap-3">
          <div>
            <span className="font-serif text-4xl leading-none text-section">{name}</span>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {t("example", { ...notes, whereFrom: where(interval.from), whereTo: where(interval.to) })}
            </p>
          </div>
          <div role="img" aria-label={t("staff", notes)} className="w-40 [&_.score-pages_svg]:mx-auto">
            <ScoreViewer key={interval.id} xml={intervalXml(interval)} scale={100} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-24" />
          </div>
        </div>
      </div>

      <dl className="flex flex-col gap-2.5 border-t pt-3 text-sm leading-relaxed">
        {(["hand", "paper"] as const).map((aspect) => (
          <div key={aspect} className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">{t(`${aspect}Title`)}</dt>
            <dd>{t(`${aspect}.${interval.id}`)}</dd>
          </div>
        ))}
      </dl>

      <details className="group mt-auto border-t pt-3 text-sm">
        <summary className="cursor-pointer rounded-sm py-2.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          {t("help")}
        </summary>
        <p className="pb-1 leading-relaxed">{t("description")}</p>
      </details>
    </Panel>
  );
}
