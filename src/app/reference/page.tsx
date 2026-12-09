"use client";

import { useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ViolinNote, ViolinString } from "@/types/violin";
import { useNotation } from "@/contexts/NotationContext";
import { stringToNotation, toNotation } from "@/lib/notation";
import { POSITIONS, fingeringsOnString, getPositionNotes, OPEN_MIDI, type PositionNumber } from "@/lib/positions";
import { KEYS, scalePitchClasses, spell } from "@/lib/violin/spelling";
import { singleNoteXml } from "@/lib/score/singleNote";
import { playNote } from "@/lib/audio/preview";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { HandShape } from "@/components/reference/HandShape";
import { Intervals } from "@/components/reference/Intervals";
import { VerticalFingerboard, type FingerboardSelection } from "@/components/reference/VerticalFingerboard";
import { cn } from "@/lib/utils";

const STRINGS: ViolinString[] = ["G", "D", "A", "E"];
const MIN_MIDI = OPEN_MIDI.G;
const MAX_MIDI = OPEN_MIDI.E + 16;

const segment = (on: boolean) =>
  cn(
    "h-9 min-w-9 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors",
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>

      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="w-full max-w-[420px] flex-[1_1_320px]">
          <VerticalFingerboard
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

        <div className="flex min-w-0 flex-[999_1_360px] flex-col gap-8 lg:sticky lg:top-6">
          <section aria-label={t("controls")} className="flex flex-col gap-5">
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

            <div className="flex flex-wrap gap-x-8 gap-y-5">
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
                  className="h-10 rounded-md border bg-sheet px-3 text-sm"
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

          <section aria-label={t("detail")} aria-live="polite" className="flex flex-col gap-4 border-t pt-6">
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
                  <div className="w-48 [&_.score-pages_svg]:mx-auto">
                    <ScoreViewer xml={detail.xml} scale={120} fit loadingLabel={t("loading")} errorLabel={t("loading")} className="min-h-32" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-serif text-6xl leading-none">{fullName(selected!.midi)}</span>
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
                      className="mt-2 flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm hover:bg-accent"
                    >
                      <Volume2 className="size-4" aria-hidden="true" />
                      {t("listen")}
                    </button>
                  </div>
                </div>

                {detail.ways.length > 1 && (
                  <div className="flex flex-col gap-2">
                    <h2 className="font-serif text-2xl">{t("otherWays")}</h2>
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
                                "min-h-11 rounded-full border px-3.5 text-[13px] transition-colors",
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
        </div>
      </div>

      <HandShape />
      <Intervals />
    </div>
  );
}
