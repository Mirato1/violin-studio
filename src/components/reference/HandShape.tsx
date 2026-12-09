"use client";

import { useEffect, useRef, useState } from "react";
import { Hand, Play, Square } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { keyName } from "@/lib/score/keys";
import { keySignatureLetters } from "@/lib/score/melody";
import { playNote } from "@/lib/audio/preview";
import { HAND_KEYS, OPEN_STRINGS, STRING_LETTERS, nameInKey, scalePath, stringShape } from "@/lib/violin/handShape";
import { Panel } from "@/components/layout/Page";
import { FirstPositionBoard, type BoardDot } from "@/components/violin/FirstPositionBoard";
import { cn } from "@/lib/utils";

const STEP_MS = 600;

/** How a key signature shapes the left hand in first position: which fingers touch on each string. */
export function HandShape() {
  const t = useTranslations("HandShape");
  const locale = useLocale() as Locale;
  const { notation } = useNotation();
  const [keyId, setKeyId] = useState("d-major");
  /** Index into the scale path while it plays. */
  const [step, setStep] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  const key = HAND_KEYS.find((k) => k.id === keyId) ?? HAND_KEYS[0];
  const shapes = [0, 1, 2, 3].map((string) => stringShape(key, string));
  const path = scalePath(key);
  const order = [...path.keys(), ...[...path.keys()].reverse().slice(1)];
  const sounding = step != null ? path[order[step]] : null;

  const stop = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    setStep(null);
  };
  useEffect(() => () => {
    if (timer.current != null) window.clearTimeout(timer.current);
  }, []);

  const playScale = () => {
    stop();
    const run = (i: number) => {
      if (i >= order.length) {
        setStep(null);
        timer.current = null;
        return;
      }
      const spot = path[order[i]];
      setStep(i);
      void playNote(OPEN_STRINGS[spot.string] + spot.semitone, 0.55).catch(() => {});
      timer.current = window.setTimeout(() => run(i + 1), STEP_MS);
    };
    run(0);
  };

  const stringName = (string: number) => stringToNotation(STRING_LETTERS[string], notation);
  const noteName = (midi: number) => toNotation(nameInKey(key, midi), notation);

  const dots: BoardDot[] = [];
  const close: [number, number, number][] = [];
  shapes.forEach((shape, string) => {
    const seen = new Set<number>();
    shape.fingers.forEach((semitone, finger) => {
      if (seen.has(semitone)) return;
      seen.add(semitone);
      const inScale = path.some((p) => p.string === string && p.semitone === semitone);
      const active = sounding?.string === string && sounding.semitone === semitone;
      dots.push({
        string,
        semitone,
        label: String(finger),
        name: noteName(OPEN_STRINGS[string] + semitone),
        tone: active ? "active" : inScale ? "key" : "plain",
      });
    });
    shape.close.forEach(([a, b]) => close.push([string, shape.fingers[a], shape.fingers[b]]));
  });

  const signature = keySignatureLetters(key.fifths).map((letter) => toNotation(letter, notation) + (key.fifths > 0 ? "♯" : "♭"));

  const name = keyName(key.fifths, "major", locale);

  return (
    <Panel
      aria-labelledby="hand-shape"
      title={
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-section-soft text-section">
            <Hand className="size-5" />
          </span>
          <span id="hand-shape">{t("title")}</span>
        </span>
      }
    >
      <div role="radiogroup" aria-label={t("key")} className="flex flex-wrap gap-1.5">
        {HAND_KEYS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={k.id === keyId}
            onClick={() => {
              stop();
              setKeyId(k.id);
            }}
            className={cn(
              "min-h-10 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors",
              k.id === keyId ? "border-annotation text-annotation" : "hover:bg-accent"
            )}
          >
            {keyName(k.fifths, "major", locale)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
        <div className="flex w-full max-w-[270px] flex-[1_1_220px] flex-col gap-3">
          <FirstPositionBoard
            dots={dots}
            close={close}
            onPress={(string, semitone) => {
              stop();
              void playNote(OPEN_STRINGS[string] + semitone).catch(() => {});
            }}
            stringName={stringName}
            describe={(dot) => t("dot", { string: stringName(dot.string), finger: dot.label, note: dot.name ?? "" })}
            title={t("board", { key: name ?? "" })}
          />
          <button
            type="button"
            onClick={step != null ? stop : playScale}
            className="flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm hover:bg-accent"
          >
            {step != null ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            {step != null ? t("stop") : t("playScale")}
          </button>
        </div>

        <div className="flex min-w-0 flex-[1_1_150px] flex-col gap-3">
          <div>
            <span className="font-serif text-4xl leading-none text-section">{name}</span>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {signature.length ? t("signature", { count: signature.length, notes: signature.join(", ") }) : t("noSignature")}
            </p>
          </div>
          <div className="flex flex-col gap-1.5 border-t pt-3">
            <h3 className="text-sm text-muted-foreground">{t("closeTitle")}</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {shapes.map((shape, string) => (
                <li key={string} className="flex items-baseline gap-2">
                  <span className="w-9 shrink-0 font-serif text-lg leading-tight">{stringName(string)}</span>
                  <span>
                    {shape.close.length
                      ? shape.close.map(([a, b]) => (a === 0 ? t("lowFirst") : t("pair", { a, b }))).join(" · ")
                      : t("noPair")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <details className="group mt-auto border-t pt-3 text-sm">
        <summary className="cursor-pointer rounded-sm py-2.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          {t("help")}
        </summary>
        <div className="flex flex-col gap-2 pb-1 leading-relaxed">
          <p>{t("description")}</p>
          <p>{t("how")}</p>
        </div>
      </details>
    </Panel>
  );
}
