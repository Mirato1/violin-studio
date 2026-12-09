"use client";

import { useState, type ReactNode } from "react";
import { ScanEye } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useNotation } from "@/contexts/NotationContext";
import type { Locale } from "@/i18n/config";
import type { Instrument } from "@/lib/score/instrument";
import { stringToNotation, toNotation } from "@/lib/notation";
import { keyName } from "@/lib/score/keys";
import { scanScore, type ScanPitch } from "@/lib/score/scan";
import { STRING_LETTERS } from "@/lib/violin/handShape";

/** How many repeats / bars are spelled out before "and N more". */
const SHOWN = 4;
const ACCIDENTAL: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "♮", 1: "♯", 2: "𝄪" };
const BEAT_UNITS = [1, 2, 4, 8, 16];

const span = ([a, b]: [string, string]) => (a === b ? a : `${a}–${b}`);

function Item({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="w-4 shrink-0 pt-0.5 text-right font-mono text-xs text-annotation">
        {n}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="text-xs tracking-[0.06em] text-muted-foreground uppercase">{title}</h3>
        <div className="flex flex-col gap-0.5 text-sm leading-snug">{children}</div>
      </div>
    </li>
  );
}

function ScanList({ xml, instrument, onTempo }: { xml: string; instrument: Instrument; onTempo?: (bpm: number) => void }) {
  const t = useTranslations("Scan");
  const locale = useLocale() as Locale;
  const { notation } = useNotation();
  const scan = scanScore(xml);
  // Hand shapes, strings and positions are the violin's; a piano keeps the rest.
  const violin = instrument === "violin";

  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const letter = (step: string, alter = 0) => toNotation(step, notation) + (alter ? ACCIDENTAL[alter] ?? "" : "");
  const pitch = (p: ScanPitch) => `${letter(p.step, p.alter)}${p.octave}`;
  const string = (s: number) => stringToNotation(STRING_LETTERS[s], notation);
  const more = (count: number) => (count > 0 ? [t("more", { count })] : []);

  const { key, time, tempo, repeats, accidentals, range, leap } = scan;
  const clef = scan.clef && ["G", "F", "C"].includes(scan.clef.sign) ? t(`clef.${scan.clef.sign}`) : null;
  const tonality = key ? keyName(key.fifths, key.mode, locale) : null;
  const beatUnit = time && BEAT_UNITS.includes(time.beatType) ? t(`unit.${time.beatType}`) : null;

  return (
    <ol className="flex flex-col gap-4">
      <Item n={1} title={t("key.title")}>
        {key ? (
          <>
            <p>
              {[clef, tonality].filter(Boolean).join(" · ")}
              {(clef || tonality) && ". "}
              {key.fifths === 0
                ? t("key.none")
                : t(key.fifths > 0 ? "key.sharps" : "key.flats", {
                    count: Math.abs(key.fifths),
                    notes: list.format(key.altered.map((l) => letter(l))),
                  })}
            </p>
            {violin && key.hand && key.hand.length > 0 && (
              <p>
                {t("key.hand", {
                  shapes: key.hand
                    .map(({ string: s, close }) =>
                      t("key.string", {
                        string: string(s),
                        fingers: close.length
                          ? list.format(close.map(([a, b]) => (a === 0 ? t("key.low1") : t("key.together", { a, b }))))
                          : t("key.apart"),
                      })
                    )
                    .join("; "),
                })}
              </p>
            )}
            {key.changes && <p>{t("key.changes")}</p>}
          </>
        ) : (
          <p>{clef ? `${clef}. ${t("key.unknown")}` : t("key.unknown")}</p>
        )}
      </Item>

      <Item n={2} title={t("time.title")}>
        {time ? (
          <>
            <p>
              {time.compound
                ? t("time.compound", { signature: `${time.beats}/${time.beatType}`, pulses: time.pulses })
                : beatUnit
                  ? t("time.simple", { signature: `${time.beats}/${time.beatType}`, beats: time.beats, unit: beatUnit })
                  : `${time.beats}/${time.beatType}`}
            </p>
            {time.pickup != null && beatUnit && (
              <p>{t("time.pickup", { length: t(`unitCount.${time.beatType}`, { count: time.pickup }) })}</p>
            )}
            {time.changes && <p>{t("time.changes")}</p>}
          </>
        ) : (
          <p>{t("time.unknown")}</p>
        )}
      </Item>

      <Item n={3} title={t("tempo.title")}>
        <p>
          {tempo.written
            ? t("tempo.written", { bpm: Math.round(tempo.written), slow: tempo.firstReading })
            : t("tempo.none", { slow: tempo.firstReading })}
        </p>
        {onTempo && (
          <button
            type="button"
            onClick={() => onTempo(tempo.firstReading)}
            className="min-h-9 self-start text-[13px] text-annotation underline-offset-4 hover:underline"
          >
            {t("tempo.use", { slow: tempo.firstReading })}
          </button>
        )}
      </Item>

      <Item n={4} title={t("repeats.title")}>
        {repeats.length ? (
          <>
            <p>
              {t("repeats.lead", {
                items: list.format([
                  ...repeats
                    .slice(0, SHOWN)
                    .map((r) => t("repeats.item", { count: r.bars, from: span(r.from), to: span(r.to) })),
                  ...more(repeats.length - SHOWN),
                ]),
              })}
            </p>
            <p className="text-muted-foreground">{t("repeats.tip")}</p>
          </>
        ) : (
          <p>{t("repeats.none")}</p>
        )}
      </Item>

      <Item n={5} title={t("accidentals.title")}>
        {accidentals.length ? (
          accidentals.map((a) => (
            <p key={`${a.step}${a.alter}`}>
              {t("accidentals.item", {
                note: letter(a.step) + ACCIDENTAL[a.alter],
                count: a.bars.length,
                bars: list.format([...a.bars.slice(0, SHOWN), ...more(a.bars.length - SHOWN)]),
              })}
            </p>
          ))
        ) : (
          <p>{t("accidentals.none")}</p>
        )}
      </Item>

      <Item n={6} title={t(violin ? "range.title" : "range.titlePiano")}>
        {range && !violin ? (
          <p>{t("range.piano", { low: pitch(range.low), high: pitch(range.high) })}</p>
        ) : range ? (
          <>
            <p>
              {t("range.span", { low: pitch(range.low), high: pitch(range.high) })}{" "}
              {range.firstPosition
                ? t("range.first", { count: range.strings.length, strings: list.format(range.strings.map(string)) })
                : t("range.shift", { top: `${letter("B")}5` })}
            </p>
            {range.low.midi < 55 && <p>{t("range.tooLow", { open: `${letter("G")}3` })}</p>}
          </>
        ) : (
          <p>{t("range.none")}</p>
        )}
      </Item>

      <Item n={7} title={t("leap.title")}>
        <p>
          {leap
            ? t(leap.semitones <= 12 ? (violin ? "leap.item" : "leap.piano") : violin ? "leap.wide" : "leap.pianoWide", {
                interval: leap.semitones <= 12 ? t(`interval.${leap.semitones}`) : "",
                semitones: leap.semitones,
                from: pitch(leap.from),
                to: pitch(leap.to),
                bar: leap.bar,
              })
            : t("leap.none")}
        </p>
      </Item>
    </ol>
  );
}

/** "Before you play": a button that opens a 30-second scan of the open score. */
export function ScoreScan({
  xml,
  instrument = "violin",
  onTempo,
}: {
  xml: string | null;
  instrument?: Instrument;
  onTempo?: (bpm: number) => void;
}) {
  const t = useTranslations("Scan");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={!xml}
          className="flex min-h-11 items-center gap-2 text-sm transition-colors hover:text-annotation disabled:opacity-40"
        >
          <ScanEye className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          {t("open")}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {xml && (
          <ScanList
            xml={xml}
            instrument={instrument}
            onTempo={
              onTempo &&
              ((bpm) => {
                onTempo(bpm);
                setOpen(false);
              })
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
