"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { keyName } from "@/lib/score/keys";
import { playNote } from "@/lib/audio/preview";
import {
  FINGER_AT,
  HAND_KEYS,
  MAX_SEMITONE,
  OPEN_STRINGS,
  STRING_LETTERS,
  keyNotes,
  nameInKey,
  noteInKeyXml,
  spellInKey,
  spotsFor,
  type BoardSpot,
} from "@/lib/violin/handShape";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Panel } from "@/components/layout/Page";
import { FirstPositionBoard, type BoardDot } from "@/components/violin/FirstPositionBoard";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "violin-studio-fingers";
const NEXT_AFTER_RIGHT_MS = 900;
const NEXT_AFTER_WRONG_MS = 2400;
/** Lowered placements, drawn dashed: low 1, low 2 and the shared high 3 / low 4. */
const LOW = [1, 3, 6];

interface Saved {
  keyId: string;
  best: number;
}

function loadSaved(): Saved {
  const defaults: Saved = { keyId: "d-major", best: 0 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    return HAND_KEYS.some((k) => k.id === saved.keyId) ? saved : defaults;
  } catch {
    return defaults;
  }
}

function save(saved: Saved) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Storage blocked: the choice just won't be remembered.
  }
}

export function FingerTrainer() {
  const t = useTranslations("Fingers");
  const locale = useLocale() as Locale;
  const { notation } = useNotation();

  const [keyId, setKeyId] = useState("d-major");
  const [target, setTarget] = useState<number | null>(null);
  const [answer, setAnswer] = useState<(BoardSpot & { right: boolean }) | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0, best: 0 });
  const timer = useRef<number | null>(null);

  const key = HAND_KEYS.find((k) => k.id === keyId) ?? HAND_KEYS[0];

  const next = useCallback((forKey: string, previous: number | null) => {
    const k = HAND_KEYS.find((x) => x.id === forKey) ?? HAND_KEYS[0];
    const pool = keyNotes(k).filter((m) => m !== previous);
    setTarget(pool[Math.floor(Math.random() * pool.length)]);
    setAnswer(null);
  }, []);

  // Restore the last key and best streak, then ask the first note (browser-only, so after mount).
  useEffect(() => {
    const saved = loadSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setKeyId(saved.keyId);
    setStats((s) => ({ ...s, best: saved.best }));
    next(saved.keyId, null);
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, [next]);

  const chooseKey = (id: string) => {
    if (timer.current != null) window.clearTimeout(timer.current);
    setKeyId(id);
    save({ keyId: id, best: stats.best });
    next(id, null);
  };

  const press = (string: number, semitone: number) => {
    if (target == null || answer) return;
    const right = OPEN_STRINGS[string] + semitone === target;
    setAnswer({ string, semitone, right });
    void playNote(target).catch(() => {});
    setStats((s) => {
      const streak = right ? s.streak + 1 : 0;
      const best = Math.max(s.best, streak);
      if (best !== s.best) save({ keyId, best });
      return { right: s.right + (right ? 1 : 0), total: s.total + 1, streak, best };
    });
    timer.current = window.setTimeout(() => next(keyId, target), right ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS);
  };

  const stringName = (string: number) => stringToNotation(STRING_LETTERS[string], notation);
  const where = (spot: BoardSpot) => t("where", { string: stringName(spot.string), finger: t(`placement.${spot.semitone}`) });
  const noteName = (midi: number) => toNotation(nameInKey(key, midi), notation) + spellInKey(key, midi).octave;

  const correct = target != null && answer ? spotsFor(target) : [];
  const dots: BoardDot[] = [];
  for (let string = 0; string < 4; string++) {
    for (let semitone = 0; semitone <= MAX_SEMITONE; semitone++) {
      const isRight = correct.some((c) => c.string === string && c.semitone === semitone);
      const isWrong = !!answer && !answer.right && answer.string === string && answer.semitone === semitone;
      dots.push({
        string,
        semitone,
        label: String(FINGER_AT[semitone]),
        low: LOW.includes(semitone),
        tone: isRight ? "right" : isWrong ? "wrong" : "plain",
      });
    }
  }

  const right = !!answer && answer.right;
  const wrong = !!answer && !answer.right;

  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(280px,0.6fr)]">
      <Panel
        title={t("prompt")}
        aside={
          <label className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{t("key")}</span>
            <select value={keyId} onChange={(e) => chooseKey(e.target.value)} className="h-10 rounded-md border bg-sheet px-2.5 text-sm">
              {HAND_KEYS.map((k) => (
                <option key={k.id} value={k.id}>
                  {keyName(k.fifths, "major", locale)}
                </option>
              ))}
            </select>
          </label>
        }
        className={cn("transition-colors duration-200 lg:row-span-2 xl:row-span-1", right && "border-annotation", wrong && "border-destructive")}
      >
        <div className="flex flex-1 items-center justify-center">
          <div className="min-h-48 w-full max-w-96 [&_.score-pages_svg]:mx-auto">
            {target != null && (
              <ScoreViewer xml={noteInKeyXml(key, target)} scale={250} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-48" />
            )}
          </div>
        </div>
        <p role="status" className={cn("flex min-h-12 items-start gap-2.5 border-t pt-3 text-sm leading-relaxed", wrong && "text-destructive")}>
          {target != null && answer && (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-px grid size-6 shrink-0 place-items-center rounded-full text-sheet motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in motion-safe:zoom-in-50",
                  right ? "bg-annotation" : "bg-destructive"
                )}
              >
                {right ? <Check className="size-4" /> : <X className="size-4" />}
              </span>
              <span className={cn(right && "font-serif text-xl leading-6")}>
                {right
                  ? t("right", { note: noteName(target) })
                  : t("wrong", { note: noteName(target), where: spotsFor(target).map(where).join(t("or")) })}
              </span>
            </>
          )}
        </p>
      </Panel>

      {/* Tablet: the note takes the left column; the board and the results share the right one. */}
      <Panel title={t("boardTitle")}>
        <div className="mx-auto w-full max-w-[600px] lg:max-xl:max-w-[400px] [&>svg]:max-w-none">
          <FirstPositionBoard dots={dots} onPress={press} stringName={stringName} describe={(dot) => where(dot)} title={t("board")} />
        </div>
      </Panel>

      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 xl:col-start-3">
        <Panel title={t("results")} className="lg:max-xl:flex-row lg:max-xl:items-center lg:max-xl:justify-between lg:max-xl:gap-6">
          <dl className="grid grid-cols-3 gap-3 lg:max-xl:max-w-xs lg:max-xl:flex-1">
            {(
              [
                ["accuracy", `${stats.right} / ${stats.total}`],
                ["streak", stats.streak],
                ["best", stats.best],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex min-w-0 flex-col-reverse gap-1">
                <dt className="text-xs text-muted-foreground">{t(`stats.${label}`)}</dt>
                <dd
                  // Remounting on a new streak replays the pop.
                  key={label === "streak" ? value : undefined}
                  className={cn(
                    "origin-left font-serif text-4xl leading-none whitespace-nowrap",
                    label === "streak" && "text-section",
                    label === "streak" && stats.streak > 0 && "motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-75"
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        <details className="rounded-lg border bg-sheet px-4 text-sm sm:px-5">
          <summary className="cursor-pointer py-2.5 text-muted-foreground hover:text-foreground">{t("howTo")}</summary>
          <p className="pb-4 leading-relaxed">{t("description")}</p>
        </details>
      </div>
    </div>
  );
}
