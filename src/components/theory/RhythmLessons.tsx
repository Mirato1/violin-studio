"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Link2, MessageCircle, Music2, Play, Square, Timer, type LucideIcon } from "lucide-react";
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
import { Panel } from "@/components/layout/Page";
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

/** A panel title with the icon tile of its lesson; `id` names the panel for assistive tech. */
function Heading({ id, icon: Icon, children }: { id: string; icon: LucideIcon; children: string }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-section-soft text-section">
        <Icon className="size-[18px]" />
      </span>
      <span id={id}>{children}</span>
    </span>
  );
}

function Example({
  example,
  playback,
  title,
  text,
  className,
}: {
  example: RhythmExample;
  playback: RhythmPlayback;
  title: string;
  text: string;
  className?: string;
}) {
  return (
    <article className={cn("flex min-w-0 flex-col gap-2", className)}>
      <h3 className="font-serif text-xl leading-tight">{title}</h3>
      <Staff example={example} playback={playback} />
      <p className="max-w-xl text-sm leading-relaxed">{text}</p>
      <div className="mt-auto pt-1">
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
    <div className="flex flex-col gap-4">
      {/* Wide desktop: the table of figures with the time signatures beside it. */}
      <div className="grid gap-4 min-[106rem]:grid-cols-[minmax(0,1fr)_minmax(0,38%)]">
        <Panel
          aria-labelledby="rhythm-figures"
          title={<Heading id="rhythm-figures" icon={Music2}>{t("figures.title")}</Heading>}
          aside={<p className="hidden max-w-xl text-sm leading-snug text-muted-foreground lg:block">{t("figures.description")}</p>}
        >
          <p className="text-sm leading-relaxed text-muted-foreground lg:hidden">{t("figures.description")}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  {(["figure", "name", "beats", "perBar", "bar"] as const).map((column) => (
                    <th key={column} scope="col" className="px-2 py-2 font-normal first:pl-0">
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
                      <td className="py-0 pr-2">
                        <Staff example={figure.glyph} label={t("figures.glyph", { name })} className="h-28 w-48 overflow-hidden" />
                      </td>
                      <th scope="row" className="px-2 font-serif text-xl font-normal">{name}</th>
                      <td className="px-2 font-serif text-2xl text-section">{figure.beats}</td>
                      <td className="px-2 font-mono">{figure.perBar}</td>
                      <td className="px-2 py-0">
                        <Staff
                          example={figure.bar}
                          playback={playback}
                          label={t("figures.barOf", { count: figure.perBar, name })}
                          className="h-28 w-[352px] overflow-hidden"
                        />
                      </td>
                      <td className="pl-2">
                        <Listen example={figure.bar} playback={playback} label={t("figures.listenTo", { name })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          aria-labelledby="rhythm-meters"
          title={<Heading id="rhythm-meters" icon={Timer}>{t("meters.title")}</Heading>}
          aside={
            <div role="radiogroup" aria-label={t("meters.label")} className="flex rounded-full border p-0.5">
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
                    "h-10 min-w-11 rounded-full px-3 text-[13px] transition-colors",
                    m.id === meter.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          }
          className="[&>div:first-child]:flex-wrap"
        >
          <p className="text-sm leading-relaxed text-muted-foreground">{t("meters.description")}</p>
          <div className="flex flex-1 items-center">
            <Staff key={meter.id} example={meter} playback={playback} />
          </div>
          <p className="max-w-2xl text-sm leading-relaxed">{t(`meters.explain.${meter.id}`)}</p>
          <Listen example={meter} playback={playback} />
        </Panel>
      </div>

      {/* Desktop: dot and tie in a narrow column, the four counting patterns two by two beside them. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Panel
          aria-labelledby="rhythm-dot-tie"
          title={<Heading id="rhythm-dot-tie" icon={Link2}>{t("dotTie.title")}</Heading>}
          aside={<p className="hidden text-sm text-muted-foreground sm:block">{t("dotTie.description")}</p>}
        >
          <p className="text-sm text-muted-foreground sm:hidden">{t("dotTie.description")}</p>
          <div className="grid flex-1 gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-1">
            <Example example={DOT} playback={playback} title={t("dotTie.dot.title")} text={t("dotTie.dot.text")} />
            <Example
              example={TIE}
              playback={playback}
              title={t("dotTie.tie.title")}
              text={t("dotTie.tie.text")}
              className="border-t pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6 xl:border-t xl:border-l-0 xl:pt-5 xl:pl-0"
            />
          </div>
        </Panel>

        <Panel aria-labelledby="rhythm-counting" title={<Heading id="rhythm-counting" icon={MessageCircle}>{t("counting.title")}</Heading>}>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{t("counting.description")}</p>
          <div className="grid flex-1 gap-x-8 gap-y-6 md:grid-cols-2">
            {COUNTING.map((example, i) => (
              <Example
                key={example.id}
                example={example}
                playback={playback}
                title={t(`counting.cards.${example.id}.title`)}
                text={t(`counting.cards.${example.id}.tip`)}
                className={cn("border-t pt-5", i < 2 && "md:border-t-0 md:pt-0", i === 0 && "border-t-0 pt-0")}
              />
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
