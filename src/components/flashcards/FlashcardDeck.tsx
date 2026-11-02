"use client";

import { useCallback } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFlashcards, type DeckFilter } from "@/hooks/useFlashcards";
import { useNoteListener } from "@/hooks/useNoteListener";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation } from "@/lib/notation";
import type { QualityGrade } from "@/types/flashcard";
import type { ViolinString } from "@/types/violin";
import { cn } from "@/lib/utils";
import FlashcardCard from "./FlashcardCard";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const POSITIONS: DeckFilter["maxPosition"][] = [1, 3, 5];

export default function FlashcardDeck() {
  const t = useTranslations("Flashcards");
  const { notation } = useNotation();
  const { currentNote, loading, grade, stats, filter, setFilter } = useFlashcards();
  const listener = useNoteListener(currentNote?.midiNumber ?? null);
  const mode = listener.enabled ? "play" : "reveal";

  const onGrade = useCallback((g: QualityGrade) => grade(g), [grade]);

  const toggleString = (s: ViolinString) => {
    const strings = filter.strings.includes(s) ? filter.strings.filter((x) => x !== s) : [...filter.strings, s];
    if (strings.length) setFilter({ ...filter, strings: STRINGS.filter((x) => strings.includes(x)) });
  };

  const statItems = [
    { label: t("stats.deck"), value: stats.total },
    { label: t("stats.mastered"), value: stats.mastered },
    { label: t("stats.due"), value: stats.due },
    { label: t("stats.accuracy"), value: stats.accuracy == null ? "—" : `${stats.accuracy} %` },
  ];

  return (
    <div className="flex flex-wrap items-start gap-x-10 gap-y-8">
      <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4">
        <div role="tablist" aria-label={t("modeLabel")} className="flex self-start rounded-full border p-0.5">
          {(["reveal", "play"] as const).map((m) => (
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
          <p role="alert" className="text-sm text-destructive">
            {t(`micError.${listener.error}`)}
          </p>
        )}

        {loading || !currentNote ? (
          <div className="flex items-center justify-center gap-2 border border-dashed p-16 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {t("loading")}
          </div>
        ) : (
          <FlashcardCard key={currentNote.id} note={currentNote} mode={mode} listen={listener.result} onGrade={onGrade} />
        )}
      </div>

      <aside aria-label={t("settings")} className="flex w-full flex-[1_1_240px] flex-col gap-8 lg:max-w-[280px]">
        <dl className="grid grid-cols-2 gap-x-6">
          {statItems.map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5 border-t py-3">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="font-mono text-2xl">{s.value}</dd>
            </div>
          ))}
        </dl>

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 font-serif text-2xl leading-none">{t("strings")}</legend>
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

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 font-serif text-2xl leading-none">{t("positions")}</legend>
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

        <p className="text-xs leading-relaxed text-muted-foreground">{t("shortcuts")}</p>
      </aside>
    </div>
  );
}
