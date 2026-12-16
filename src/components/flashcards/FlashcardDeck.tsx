"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Keyboard, Layers, LoaderCircle, Target, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFlashcards, type DeckFilter } from "@/hooks/useFlashcards";
import { useNoteListener } from "@/hooks/useNoteListener";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation } from "@/lib/notation";
import type { QualityGrade } from "@/types/flashcard";
import type { ViolinString } from "@/types/violin";
import { Panel } from "@/components/layout/Page";
import { cn } from "@/lib/utils";
import FlashcardCard, { type CardOutcome } from "./FlashcardCard";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const POSITIONS: DeckFilter["maxPosition"][] = [1, 3, 5];

export default function FlashcardDeck() {
  const t = useTranslations("Flashcards");
  const { notation } = useNotation();
  const { currentNote, loading, offline, grade, stats, filter, setFilter } = useFlashcards();
  const listener = useNoteListener(currentNote?.midiNumber ?? null);
  const mode = listener.enabled ? "play" : "name";

  const [cardCount, setCardCount] = useState(0);
  const onNext = useCallback(
    (g: QualityGrade) => {
      setCardCount((c) => c + 1);
      grade(g);
    },
    [grade]
  );
  // This sitting only: how many, how many right, the run of right answers and how quickly they came.
  const [session, setSession] = useState({ answered: 0, right: 0, streak: 0, best: 0, rightMs: 0 });
  const onAnswer = useCallback(
    ({ correct, ms }: CardOutcome) =>
      setSession((s) => {
        const streak = correct ? s.streak + 1 : 0;
        return {
          answered: s.answered + 1,
          right: s.right + (correct ? 1 : 0),
          streak,
          best: Math.max(s.best, streak),
          rightMs: s.rightMs + (correct && ms != null ? ms : 0),
        };
      }),
    []
  );
  const sessionItems = [
    { label: t("session.accuracy"), value: session.answered ? `${Math.round((session.right / session.answered) * 100)} %` : "—" },
    { label: t("session.streak"), value: session.streak },
    { label: t("session.best"), value: session.best },
    { label: t("session.time"), value: session.right ? t("seconds", { n: (session.rightMs / session.right / 1000).toFixed(1) }) : "—" },
  ];

  const toggleString = (s: ViolinString) => {
    const strings = filter.strings.includes(s) ? filter.strings.filter((x) => x !== s) : [...filter.strings, s];
    if (strings.length) setFilter({ ...filter, strings: STRINGS.filter((x) => strings.includes(x)) });
  };

  const statItems = [
    { label: t("stats.due"), value: stats.due },
    { label: t("stats.mastered"), value: stats.mastered },
    { label: t("stats.deck"), value: stats.total },
    { label: t("stats.accuracy"), value: stats.accuracy == null ? "—" : `${stats.accuracy} %` },
  ];
  const masteredShare = stats.total ? Math.round((stats.mastered / stats.total) * 100) : 0;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
      <Panel className="gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="tablist" aria-label={t("modeLabel")} className="flex rounded-full border p-0.5">
            {(["name", "play"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => (m === "play" ? void listener.enable() : listener.disable())}
                className={cn(
                  "h-9 rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(`mode.${m}`)}
              </button>
            ))}
          </div>
          {listener.error && (
            <p role="alert" className="min-w-0 text-sm text-destructive">
              {t(`micError.${listener.error}`)}
            </p>
          )}
        </div>

        {loading || !currentNote ? (
          <div className="flex min-h-72 items-center justify-center gap-2 border-t text-sm text-muted-foreground xl:min-h-[560px]">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {t("loading")}
          </div>
        ) : (
          // Keyed by a counter too, so the same note coming back still starts a fresh card.
          <FlashcardCard key={`${currentNote.id}-${cardCount}`} note={currentNote} mode={mode} listen={listener.result} onAnswer={onAnswer} onNext={onNext} />
        )}
      </Panel>

      <aside aria-label={t("settings")} className="flex min-w-0 flex-col gap-4">
        <Panel title={<PanelTitle icon={Target}>{t("session.title")}</PanelTitle>}>
          <dl className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 lg:grid-cols-2">
            {sessionItems.map((s, i) => (
              <div key={s.label} className="flex flex-col gap-1 border-t pt-2.5 pb-2">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className={cn("font-serif text-3xl leading-none", i === 0 && "text-section")}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title={<PanelTitle icon={TrendingUp}>{t("progress")}</PanelTitle>}>
          <dl className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 lg:grid-cols-2">
            {statItems.map((s, i) => (
              <div key={s.label} className="flex flex-col gap-1 border-t pt-2.5 pb-2">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className={cn("font-serif text-3xl leading-none", i === 0 && "text-section")}>{s.value}</dd>
              </div>
            ))}
          </dl>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-section-soft">
            <div className="h-full rounded-full bg-section transition-[width] duration-200" style={{ width: `${masteredShare}%` }} />
          </div>
          {offline && (
            <p role="status" className="text-xs leading-relaxed text-warn">
              {t("offline")}
            </p>
          )}
        </Panel>

        <Panel title={<PanelTitle icon={Layers}>{t("deck")}</PanelTitle>}>
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3">
            <legend className="sr-only">{t("strings")}</legend>
            <span aria-hidden="true" className="w-20 text-xs text-muted-foreground">
              {t("strings")}
            </span>
            <div className="flex gap-1.5">
              {STRINGS.map((s) => {
                const on = filter.strings.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleString(s)}
                    className={cn(
                      "flex h-11 min-w-11 items-center justify-center rounded-full border px-3 font-mono text-sm transition-colors",
                      on ? "border-annotation bg-annotation-soft text-annotation" : "text-muted-foreground hover:bg-accent"
                    )}
                  >
                    {stringToNotation(s, notation)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col">
            <legend className="sr-only">{t("positions")}</legend>
            <div role="radiogroup" aria-label={t("positions")} className="flex flex-col">
              {POSITIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={filter.maxPosition === p}
                  onClick={() => setFilter({ ...filter, maxPosition: p })}
                  className="flex min-h-11 items-center gap-3 border-t text-left text-sm"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full border",
                      filter.maxPosition === p && "border-annotation"
                    )}
                  >
                    {filter.maxPosition === p && <span className="size-2 rounded-full bg-annotation" />}
                  </span>
                  {t(`upTo.${p}`)}
                </button>
              ))}
            </div>
          </fieldset>
        </Panel>

        <p className="flex gap-2 px-1 text-xs leading-relaxed text-muted-foreground">
          <Keyboard className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t("shortcuts")}
        </p>
      </aside>
    </div>
  );
}

/** A panel title with the section's small icon tile. */
function PanelTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section">
        <Icon className="size-[18px]" />
      </span>
      {children}
    </span>
  );
}
