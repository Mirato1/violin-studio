"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flame, Target, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotation } from "@/contexts/NotationContext";
import { toNotation } from "@/lib/notation";
import { spell } from "@/lib/violin/spelling";
import { playPiano } from "@/lib/audio/piano";
import { pianoNotesXml } from "@/lib/score/pianoNote";
import { CLEF_CHOICES, RANGES, nextQuestion, type ReadingQuestion, type ReadingSettings } from "@/lib/piano/reading";
import { useMidiInput } from "@/hooks/useMidiInput";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { Keyboard, type KeyTone } from "@/components/piano/Keyboard";
import { MidiConnect } from "@/components/piano/MidiConnect";
import { PianoTabs } from "@/components/piano/PianoTabs";
import { PageHeader, Panel } from "@/components/layout/Page";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "violin-studio-piano-reading";
const NEXT_AFTER_RIGHT_MS = 800;
const NEXT_AFTER_WRONG_MS = 2600;

const DEFAULTS: ReadingSettings = { clef: "treble", range: "staff", accidentals: false };

interface Saved extends ReadingSettings {
  best: number;
}

function loadSaved(): Saved {
  const defaults: Saved = { ...DEFAULTS, best: 0 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<Saved>;
    return {
      clef: CLEF_CHOICES.find((c) => c === saved.clef) ?? defaults.clef,
      range: RANGES.find((r) => r === saved.range) ?? defaults.range,
      accidentals: saved.accidentals === true,
      best: typeof saved.best === "number" && saved.best > 0 ? Math.floor(saved.best) : 0,
    };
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

const segment = (on: boolean) =>
  cn(
    "h-10 min-w-10 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

/** A note on the staff, answered by pressing its key on the screen or on a MIDI keyboard. */
export function ReadingTrainer() {
  const t = useTranslations("PianoReading");
  const { notation } = useNotation();

  const [settings, setSettings] = useState<ReadingSettings>(DEFAULTS);
  const [question, setQuestion] = useState<ReadingQuestion | null>(null);
  const [answer, setAnswer] = useState<{ midi: number; right: boolean } | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0, best: 0 });
  const timer = useRef<number | null>(null);
  /** An answer is on screen: further keys don't count until the next note. */
  const locked = useRef(false);

  // Restore the last settings and best streak, then ask the first note (browser-only, so after mount).
  useEffect(() => {
    const { best, ...saved } = loadSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setSettings(saved);
    setStats((s) => ({ ...s, best }));
    setQuestion(nextQuestion(saved, null));
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, []);

  const ask = (forSettings: ReadingSettings, previous: ReadingQuestion | null) => {
    setQuestion(nextQuestion(forSettings, previous));
    setAnswer(null);
    locked.current = false;
  };

  const change = (patch: Partial<ReadingSettings>) => {
    if (timer.current != null) window.clearTimeout(timer.current);
    const next = { ...settings, ...patch };
    setSettings(next);
    save({ ...next, best: stats.best });
    ask(next, null);
  };

  const respond = (midi: number) => {
    if (!question || locked.current) return;
    locked.current = true;
    const right = midi === question.midi;
    setAnswer({ midi, right });
    void playPiano([question.midi]).catch(() => {});
    const streak = right ? stats.streak + 1 : 0;
    const best = Math.max(stats.best, streak);
    if (best !== stats.best) save({ ...settings, best });
    setStats({ right: stats.right + (right ? 1 : 0), total: stats.total + 1, streak, best });
    timer.current = window.setTimeout(() => ask(settings, question), right ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS);
  };

  const midi = useMidiInput((event) => {
    if (event.type === "on") respond(event.midi);
  });

  const name = (note: number, flats: boolean) => {
    const s = spell(note, flats);
    return toNotation(s.display, notation) + s.octave;
  };

  const tones: Record<number, KeyTone> = {};
  if (question && answer) {
    if (!answer.right) tones[answer.midi] = "wrong";
    tones[question.midi] = "right";
  }

  const groups: { label: string; options: { id: string; text: string; on: boolean; patch: Partial<ReadingSettings> }[] }[] = [
    { label: t("settings.clef"), options: CLEF_CHOICES.map((c) => ({ id: c, text: t(`clefs.${c}`), on: settings.clef === c, patch: { clef: c } })) },
    { label: t("settings.range"), options: RANGES.map((r) => ({ id: r, text: t(`ranges.${r}`), on: settings.range === r, patch: { range: r } })) },
    {
      label: t("settings.notes"),
      options: ([false, true] as const).map((a) => ({
        id: String(a),
        text: t(a ? "notes.accidentals" : "notes.naturals"),
        on: settings.accidentals === a,
        patch: { accidentals: a },
      })),
    },
  ];

  const result = question && answer ? answer : null;
  const howTo = (
    <>
      <p>{t("rules")}</p>
      <p>{t("hint")}</p>
    </>
  );

  return (
    <>
      <PageHeader title={t("title")} description={t("summary")}>
        <MidiConnect midi={midi} />
        <PianoTabs />
      </PageHeader>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 xl:gap-x-8">
        {groups.map((group) => (
          <div key={group.label} className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{group.label}</span>
            <div role="radiogroup" aria-label={group.label} className="flex rounded-full border bg-sheet p-0.5">
              {group.options.map((option) => (
                <button key={option.id} type="button" role="radio" aria-checked={option.on} onClick={() => change(option.patch)} className={segment(option.on)}>
                  {option.text}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,4fr)]">
        <Panel
          title={t("prompt")}
          className={cn("transition-colors duration-200", result && (result.right ? "border-annotation" : "border-destructive"))}
        >
          <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
            <div className="w-56 [&_.score-pages_svg]:mx-auto">
              {question && (
                <ScoreViewer
                  xml={pianoNotesXml([question.midi], question.flats, question.clef)}
                  scale={150}
                  fit
                  loadingLabel={t("loading")}
                  errorLabel={t("loading")}
                  className="min-h-40"
                />
              )}
            </div>
            <p role="status" className="flex min-h-12 min-w-0 flex-[1_1_220px] items-center">
              {question && result && (
                <span
                  key={`${stats.total}`}
                  className={cn(
                    "flex items-center gap-3 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in motion-safe:zoom-in-90",
                    result.right ? "font-serif text-3xl leading-tight text-annotation" : "max-w-sm text-sm leading-relaxed text-destructive"
                  )}
                >
                  {result.right && (
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-annotation text-background">
                      <Check className="size-5" strokeWidth={2.5} />
                    </span>
                  )}
                  {result.right
                    ? t("right", { note: name(question.midi, question.flats) })
                    : t("wrong", { note: name(question.midi, question.flats), played: name(result.midi, question.flats) })}
                </span>
              )}
            </p>
          </div>
        </Panel>

        <Panel className="justify-center">
          <dl className="grid grid-cols-3 gap-4 md:grid-cols-1">
            {(
              [
                ["accuracy", `${stats.right} / ${stats.total}`, Target],
                ["streak", stats.streak, Flame],
                ["best", stats.best, Trophy],
              ] as const
            ).map(([label, value, Icon]) => (
              <div key={label} className="flex items-center gap-3">
                <span aria-hidden="true" className="hidden size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section sm:flex">
                  <Icon className="size-[18px]" />
                </span>
                <div className="flex min-w-0 flex-col-reverse">
                  <dt className="text-xs text-muted-foreground">{t(`stats.${label}`)}</dt>
                  <dd className={cn("font-serif text-4xl leading-none tabular-nums", label === "streak" && "text-section")}>
                    {/* The streak gives a small jump each time it grows. */}
                    <span
                      key={label === "streak" ? `${value}` : label}
                      className={cn("inline-block", label === "streak" && stats.streak > 0 && "motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-75")}
                    >
                      {value}
                    </span>
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title={t("howTo")} className="hidden text-sm leading-relaxed text-muted-foreground xl:flex [&_h2]:text-foreground">
          {howTo}
        </Panel>
      </div>

      <Keyboard
        active={[]}
        tones={tones}
        fingers={{}}
        onPress={respond}
        // Only the Cs are named, to find the octave; naming every key would give the answer away.
        keyLabel={(note) => (note % 12 === 0 ? name(note, false) : "")}
        describe={(note) => name(note, question?.flats ?? false)}
        title={t("keyboard")}
      />

      {/* Below the desktop width the same help folds away under the keyboard. */}
      <details className="text-sm xl:hidden">
        <summary className="flex min-h-10 cursor-pointer items-center text-muted-foreground hover:text-foreground">{t("howTo")}</summary>
        <div className="flex max-w-2xl flex-col gap-2 pb-2 leading-relaxed text-muted-foreground">{howTo}</div>
      </details>
    </>
  );
}
