"use client";

import { useMemo, useState } from "react";
import { Columns4, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ViolinNote, ViolinString } from "@/types/violin";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { POSITIONS, fingeringsOnString, getPositionNotes, OPEN_MIDI, type PositionNumber } from "@/lib/positions";
import { KEYS, scalePitchClasses, spell } from "@/lib/violin/spelling";
import { singleNoteXml } from "@/lib/score/singleNote";
import { playNote } from "@/lib/audio/preview";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { HandShape } from "@/components/reference/HandShape";
import { Intervals } from "@/components/reference/Intervals";
import { VerticalFingerboard, type FingerboardSelection } from "@/components/reference/VerticalFingerboard";
import { cn } from "@/lib/utils";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const MIN_MIDI = OPEN_MIDI.G;
const MAX_MIDI = OPEN_MIDI.E + 16;

const segment = (on: boolean) =>
  cn(
    "h-10 min-w-10 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

export default function ReferencePage() {
  const t = useTranslations("Reference");
  const { notation } = useNotation();
  const [position, setPosition] = useState<PositionNumber>(1);
  const [labels, setLabels] = useState<"notes" | "fingers">("notes");
  const [keyId, setKeyId] = useState<string>("");
  const [selected, setSelected] = useState<FingerboardSelection | null>(null);

  const key = KEYS.find((k) => k.id === keyId) ?? null;
  const scale = useMemo(() => {
    if (!key) return null;
    const pcs = scalePitchClasses(key);
    const set = new Set<number>();
    for (let m = MIN_MIDI; m <= MAX_MIDI; m++) if (pcs.has(m % 12)) set.add(m);
    return set;
  }, [key]);

  const flats = key ? key.flats : null;
  const noteName = (midi: number) => toNotation(spell(midi, flats).display, notation);
  const fullName = (midi: number) => {
    const s = spell(midi, flats);
    return `${toNotation(s.display, notation)}${s.octave}`;
  };
  const stringName = (s: ViolinString) => stringToNotation(s, notation);
  const keyLabel = (k: (typeof KEYS)[number]) =>
    t("keyName", { tonic: toNotation(spell(k.tonic + 60, k.flats).display, notation), mode: k.mode });

  const fingerIn = (string: ViolinString, midi: number, p: PositionNumber) =>
    midi === OPEN_MIDI[string] ? 0 : getPositionNotes(string, p).find((n) => n.midiNumber === midi)?.finger;

  const describe = (midi: number, string: ViolinString, finger: number | null) =>
    [
      fullName(midi),
      t("onString", { string: stringName(string) }),
      finger == null ? t("otherPosition") : finger === 0 ? t("open") : t("finger", { n: finger }),
    ].join(", ");

  // Details of the selected note.
  const detail = useMemo(() => {
    if (!selected) return null;
    const s = spell(selected.midi, flats);
    const note: ViolinNote = {
      id: "ref",
      name: `${s.display}${s.octave}`,
      displayName: s.display,
      midiNumber: selected.midi,
      string: selected.string,
      finger: 0,
      staffPosition: 0,
      accidental: s.accidental,
    };
    const here = fingerIn(selected.string, selected.midi, position);
    const ways = STRINGS.flatMap((str) =>
      fingeringsOnString(str, selected.midi).map((w) => ({ string: str, ...w }))
    );
    return { note, xml: singleNoteXml(note), here, ways };
  }, [selected, flats, position]);

  return (
    <PageShell section="reference">
      <PageHeader title={t("title")} description={t("description")} />

      {/* Three tools side by side on desktop; on tablet the fingerboard spans the row above the other two. */}
      <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] xl:gap-5">
        <section
          aria-labelledby="fingerboard-title"
          className="grid min-w-0 gap-x-6 gap-y-4 rounded-lg border bg-sheet p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:grid-rows-[auto_auto_1fr] sm:p-5 md:col-span-2 xl:col-span-1"
        >
          <div className="flex items-center gap-3 sm:col-start-2">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md bg-section-soft text-section">
              <Columns4 className="size-5" />
            </span>
            <h2 id="fingerboard-title" className="font-serif text-2xl leading-tight">{t("fingerboard")}</h2>
          </div>

          {/* On desktop the drawing takes the height the viewport leaves, so the page does not scroll. */}
          <div className="mx-auto w-full max-w-[400px] sm:col-start-1 sm:row-span-3 sm:row-start-1 sm:w-[300px] md:w-[340px] xl:w-auto xl:max-w-none">
            <VerticalFingerboard
              className="h-auto w-full xl:h-[max(30rem,calc(100dvh-15.25rem))] xl:w-auto"
              position={position}
              onPosition={setPosition}
              labels={labels}
              scale={scale}
              selected={selected}
              onSelect={(s) => {
                setSelected(s);
                void playNote(s.midi).catch(() => {});
              }}
              noteName={noteName}
              stringName={stringName}
              describe={describe}
              positionLabel={(p) => t("positionShort", { position: p })}
              title={t("fingerboard")}
            />
          </div>

          <section aria-label={t("controls")} className="flex min-w-0 flex-col gap-4 sm:col-start-2">
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">{t("position")}</span>
              <div role="radiogroup" aria-label={t("position")} className="flex self-start rounded-full border p-0.5">
                {POSITIONS.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={position === p} onClick={() => setPosition(p)} className={segment(position === p)}>
                    {t("positionShort", { position: p })}
                  </button>
                ))}
              </div>
              <p className="max-w-md text-sm leading-relaxed">{t(`positionInfo.${position}`)}</p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-4">
              <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">{t("show")}</span>
                <div role="radiogroup" aria-label={t("show")} className="flex self-start rounded-full border p-0.5">
                  {(["notes", "fingers"] as const).map((l) => (
                    <button key={l} type="button" role="radio" aria-checked={labels === l} onClick={() => setLabels(l)} className={segment(labels === l)}>
                      {t(`labels.${l}`)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">{t("key")}</span>
                <select
                  value={keyId}
                  onChange={(e) => setKeyId(e.target.value)}
                  className="h-11 rounded-md border bg-sheet px-3 text-sm"
                >
                  <option value="">{t("noKey")}</option>
                  {KEYS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {keyLabel(k)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section aria-label={t("detail")} aria-live="polite" className="flex min-w-0 flex-col gap-4 border-t pt-4 sm:col-start-2">
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="w-36 shrink-0 [&_.score-pages_svg]:mx-auto">
                    <ScoreViewer xml={detail.xml} scale={110} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-28" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span
                      key={`${selected!.string}-${selected!.midi}`}
                      className="font-serif text-5xl leading-none text-section motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
                    >
                      {fullName(selected!.midi)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {[
                        t("onString", { string: stringName(selected!.string) }),
                        detail.here == null ? t("otherPosition") : detail.here === 0 ? t("open") : t("finger", { n: detail.here }),
                        detail.here != null && detail.here !== 0 ? t("positionShort", { position }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => void playNote(selected!.midi).catch(() => {})}
                      className="mt-1 flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm hover:bg-accent"
                    >
                      <Volume2 className="size-4" aria-hidden="true" />
                      {t("listen")}
                    </button>
                  </div>
                </div>

                {detail.ways.length > 1 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-sm text-muted-foreground">{t("otherWays")}</h3>
                    <ul className="flex flex-wrap gap-1.5">
                      {detail.ways.map((w) => {
                        const current = w.string === selected!.string && (w.finger === 0 || w.position === position);
                        return (
                          <li key={`${w.string}-${w.position}-${w.finger}`}>
                            <button
                              type="button"
                              aria-pressed={current}
                              onClick={() => {
                                setSelected({ string: w.string, midi: selected!.midi });
                                if (w.finger !== 0) setPosition(w.position);
                              }}
                              className={cn(
                                "min-h-10 rounded-full border px-3 text-[13px] transition-colors",
                                current ? "border-annotation text-annotation" : "hover:bg-accent"
                              )}
                            >
                              {[
                                t("onString", { string: stringName(w.string) }),
                                w.finger === 0 ? t("open") : t("finger", { n: w.finger }),
                                w.finger === 0 ? null : t("positionShort", { position: w.position }),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{t("pickHint")}</p>
            )}
          </section>
        </section>

        <HandShape />
        <Intervals />
      </div>
    </PageShell>
  );
}
