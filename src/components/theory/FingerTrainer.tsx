"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-2 self-start">
        <span className="text-sm text-muted-foreground">{t("key")}</span>
        <select value={keyId} onChange={(e) => chooseKey(e.target.value)} className="h-10 rounded-md border bg-sheet px-3 text-sm">
          {HAND_KEYS.map((k) => (
            <option key={k.id} value={k.id}>
              {keyName(k.fifths, "major", locale)}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap items-start gap-x-12 gap-y-6">
        <div className="w-full max-w-[340px] flex-[1_1_280px]">
          <FirstPositionBoard
            dots={dots}
            onPress={press}
            stringName={stringName}
            describe={(dot) => where(dot)}
            title={t("board")}
          />
        </div>

        <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-4">
          <span className="text-sm text-muted-foreground">{t("prompt")}</span>
          <div className="w-44 [&_.score-pages_svg]:mx-auto">
            {target != null && (
              <ScoreViewer xml={noteInKeyXml(key, target)} scale={130} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-36" />
            )}
          </div>
          <p role="status" className={cn("min-h-12 max-w-sm text-sm leading-relaxed", answer && !answer.right && "text-destructive")}>
            {target != null && answer
              ? answer.right
                ? t("right", { note: noteName(target) })
                : t("wrong", { note: noteName(target), where: spotsFor(target).map(where).join(t("or")) })
              : ""}
          </p>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm">
            {(
              [
                ["accuracy", `${stats.right} / ${stats.total}`],
                ["streak", stats.streak],
                ["best", stats.best],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="font-sans text-xs text-muted-foreground">{t(`stats.${label}`)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
