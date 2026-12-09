"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { COUNTING, DOT, FIGURES, METERS, TIE } from "@/lib/rhythm/examples";
import { parseRhythm, rhythmNoteId, rhythmToMusicXml, sayCount, type RhythmExample } from "@/lib/rhythm/notation";
import {
  getRhythmPlayback,
  getServerRhythmPlayback,
  playRhythm,
  stopRhythm,
  subscribeRhythm,
  type RhythmPlayback,
} from "@/lib/rhythm/player";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { cn } from "@/lib/utils";

/**
 * ScoreViewer engraves at 65% of this in containers narrower than 640px. Every staff here sits in
 * one (see the max widths below), so the notation comes out the same size all over the page.
 */
const STAFF_SCALE = 75;

/** An example engraved on one pitch, with the figure that is sounding drawn in the annotation colour. */
function Staff({
  example,
  playback,
  label,
  className,
}: {
  example: RhythmExample;
  playback?: RhythmPlayback;
  /** Read out instead of the counts, for staves that have none. */
  label?: string;
  className?: string;
}) {
  const t = useTranslations("Rhythm");
  const and = t("and");
  const [engraving, setEngraving] = useState<{ container: HTMLDivElement } | null>(null);
  const activeId = playback?.id === example.id && playback.note != null ? rhythmNoteId(example.id, playback.note) : null;

  useEffect(() => {
    const note = engraving && activeId ? engraving.container.querySelector(`[id="${activeId}"]`) : null;
    note?.classList.add("is-playing");
    return () => note?.classList.remove("is-playing");
  }, [engraving, activeId]);

  const counts = parseRhythm(example)
    .notes.map((n) => sayCount(n.count, and))
    .filter(Boolean)
    .join(" ");

  return (
    <div role="img" aria-label={label ?? t("notation", { counts })} className={cn("w-full max-w-xl", className)}>
      <ScoreViewer
        xml={rhythmToMusicXml(example, and)}
        scale={STAFF_SCALE}
        fit
        loadingLabel={t("loading")}
        errorLabel={t("error")}
        onRendered={(container) => setEngraving({ container })}
        className="min-h-28"
      />
    </div>
  );
}

function Listen({
  example,
  playback,
  countIn = false,
  label,
}: {
  example: RhythmExample;
  playback: RhythmPlayback;
  countIn?: boolean;
  label?: string;
}) {
  const t = useTranslations("Rhythm");
  const on = playback.id === example.id;
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-pressed={on}
        aria-label={on || !label ? undefined : label}
        onClick={() => (on ? stopRhythm() : void playRhythm(example, { countIn }))}
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm whitespace-nowrap transition-colors",
          on ? "border-annotation text-annotation" : "hover:bg-accent"
        )}
      >
        {on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
        {on ? t("stop") : t("listen")}
      </button>
      <span className="text-sm whitespace-nowrap text-muted-foreground">
        {on && playback.countIn != null ? (
          <span className="text-annotation">{t("countIn", { beat: playback.countIn + 1 })}</span>
        ) : (
          `${example.time[1] === 8 ? "♩." : "♩"} = ${example.bpm}`
        )}
      </span>
    </div>
  );
}

function Example({
  example,
  playback,
  title,
  text,
}: {
  example: RhythmExample;
  playback: RhythmPlayback;
  title: string;
  text: string;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-sheet p-4">
      <h3 className="font-serif text-2xl">{title}</h3>
      <Staff example={example} playback={playback} />
      <p className="max-w-xl text-sm leading-relaxed">{text}</p>
      <div className="mt-1">
        <Listen example={example} playback={playback} countIn />
      </div>
    </article>
  );
}

/** Reading rhythm: the figures, time signatures, dot and tie, and how to count out loud. */
export function RhythmLessons() {
  const t = useTranslations("Rhythm");
  const playback = useSyncExternalStore(subscribeRhythm, getRhythmPlayback, getServerRhythmPlayback);
  const [meterId, setMeterId] = useState("meter-4-4");
  const meter = METERS.find((m) => m.id === meterId) ?? METERS[0];

  // Leaving the page stops whatever is sounding.
  useEffect(() => () => stopRhythm(), []);

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="rhythm-figures" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="rhythm-figures" className="font-serif text-3xl">{t("figures.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("figures.description")}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                {(["figure", "name", "beats", "perBar", "bar"] as const).map((column) => (
                  <th key={column} scope="col" className="px-3 py-2 font-normal first:pl-0">
                    {t(`figures.columns.${column}`)}
                  </th>
                ))}
                <td />
              </tr>
            </thead>
            <tbody>
              {FIGURES.map((figure) => {
                const name = t(`figures.names.${figure.id}`);
                return (
                  <tr key={figure.id} className="border-b last:border-b-0">
                    <td className="py-0 pr-3">
                      <Staff example={figure.glyph} label={t("figures.glyph", { name })} className="h-28 w-48 overflow-hidden" />
                    </td>
                    <th scope="row" className="px-3 font-serif text-xl font-normal">{name}</th>
                    <td className="px-3 font-mono">{figure.beats}</td>
                    <td className="px-3 font-mono">{figure.perBar}</td>
                    <td className="px-3 py-0">
                      <Staff
                        example={figure.bar}
                        playback={playback}
                        label={t("figures.barOf", { count: figure.perBar, name })}
                        className="h-28 w-[352px] overflow-hidden"
                      />
                    </td>
                    <td className="pl-3">
                      <Listen example={figure.bar} playback={playback} label={t("figures.listenTo", { name })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="rhythm-meters" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="rhythm-meters" className="font-serif text-3xl">{t("meters.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("meters.description")}</p>
        </div>
        <div role="radiogroup" aria-label={t("meters.label")} className="flex self-start rounded-full border p-0.5">
          {METERS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={m.id === meter.id}
              onClick={() => {
                stopRhythm();
                setMeterId(m.id);
              }}
              className={cn(
                "h-10 min-w-12 rounded-full px-3.5 text-[13px] transition-colors",
                m.id === meter.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <Staff key={meter.id} example={meter} playback={playback} />
        <p className="max-w-2xl text-sm leading-relaxed">{t(`meters.explain.${meter.id}`)}</p>
        <Listen example={meter} playback={playback} />
      </section>

      <section aria-labelledby="rhythm-dot-tie" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="rhythm-dot-tie" className="font-serif text-3xl">{t("dotTie.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("dotTie.description")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Example example={DOT} playback={playback} title={t("dotTie.dot.title")} text={t("dotTie.dot.text")} />
          <Example example={TIE} playback={playback} title={t("dotTie.tie.title")} text={t("dotTie.tie.text")} />
        </div>
      </section>

      <section aria-labelledby="rhythm-counting" className="flex flex-col gap-4 border-t pt-6">
        <div className="max-w-2xl">
          <h2 id="rhythm-counting" className="font-serif text-3xl">{t("counting.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("counting.description")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {COUNTING.map((example) => (
            <Example
              key={example.id}
              example={example}
              playback={playback}
              title={t(`counting.cards.${example.id}.title`)}
              text={t(`counting.cards.${example.id}.tip`)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
