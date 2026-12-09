"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Shuffle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Difficulty } from "@/components/library/Difficulty";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { findCatalogEntry } from "@/data/catalog";
import { COMPOSER_PORTRAITS } from "@/data/composerPortraits";
import { COMPOSERS } from "@/data/composers";
import type { Locale } from "@/i18n/config";
import { PLAN } from "@/lib/journal/plan";
import type { JournalDoc } from "@/lib/journal/types";
import { melodyToMusicXml } from "@/lib/score/melody";
import { extractPart, readScoreFile } from "@/lib/score/musicxml";
import { composerKey } from "@/lib/scores/composers";
import { cn } from "@/lib/utils";

export interface HomePiece {
  id: string;
  title: string;
  composer: string;
  level?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const INCIPIT_BARS = 5;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** The opening bars only: enough to recognise the piece, light enough to engrave at once. */
function firstBars(xml: string, bars: number): string {
  const chunks = xml.split(/(?=<measure[\s>])/);
  if (chunks.length <= bars + 1) return xml;
  return chunks.slice(0, bars + 1).join("") + "</part></score-partwise>";
}

async function loadIncipit(id: string): Promise<string | null> {
  const entry = findCatalogEntry(id);
  if (!entry) return null;
  if ("melody" in entry.source) return firstBars(melodyToMusicXml(entry.source.melody), INCIPIT_BARS);
  const res = await fetch(`/catalog/${entry.source.file}`);
  if (!res.ok) return null;
  return firstBars(extractPart(await readScoreFile(await res.arrayBuffer()), entry.source.partIndex), INCIPIT_BARS);
}

/**
 * The week drawn as music: one note per day on a staff, higher the longer you practised.
 * A day off is a small open mark on the middle line.
 */
function WeekStaff({ days, label }: { days: { date: Date; seconds: number; today: boolean }[]; label: (d: Date, minutes: number) => string }) {
  const locale = useLocale();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const LINES = [26, 38, 50, 62, 74];
  const x = (i: number) => 34 + i * 58;
  // Half a staff step per ten minutes, from the bottom line up to just above the top one.
  const y = (seconds: number) => 74 - Math.min(9, Math.max(1, Math.round(seconds / 600))) * 6;

  return (
    <svg viewBox="0 0 416 112" role="group" className="h-auto w-full max-w-[460px]">
      {LINES.map((line) => (
        <line key={line} x1={0} x2={416} y1={line} y2={line} strokeWidth={1} className="stroke-staff-line" />
      ))}
      {days.map((d, i) => {
        const minutes = Math.round(d.seconds / 60);
        const cy = y(d.seconds);
        const up = cy > 50;
        return (
          <g key={i} role="img" aria-label={label(d.date, minutes)}>
            <title>{label(d.date, minutes)}</title>
            {d.seconds > 0 ? (
              <g className={cn(d.today ? "fill-section stroke-section" : "fill-foreground stroke-foreground")}>
                <ellipse cx={x(i)} cy={cy} rx={7.5} ry={5.5} transform={`rotate(-20 ${x(i)} ${cy})`} strokeWidth={0} />
                <line x1={x(i) + (up ? 6.8 : -6.8)} x2={x(i) + (up ? 6.8 : -6.8)} y1={cy} y2={cy + (up ? -32 : 32)} strokeWidth={1.6} />
              </g>
            ) : (
              <circle cx={x(i)} cy={50} r={3.5} strokeWidth={1.4} className={cn("fill-background", d.today ? "stroke-section" : "stroke-staff-line")} />
            )}
            <text x={x(i)} y={98} textAnchor="middle" className={cn("text-[11px] capitalize", d.today ? "fill-foreground font-semibold" : "fill-muted-foreground")}>
              {weekday.format(d.date).replace(".", "")}
            </text>
            {d.seconds > 0 && (
              <text x={x(i)} y={110} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
                {minutes}′
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Everything on the home page that depends on today's date and on the journal.
 * It loads in the browser, so "today" is the player's day and not the server's.
 */
export function HomeBoard({ pieces }: { pieces: HomePiece[] }) {
  const t = useTranslations("Home");
  const tl = useTranslations("Library");
  const tp = useTranslations("Plan");
  const locale = useLocale() as Locale;
  const [doc, setDoc] = useState<JournalDoc | null>(null);
  /** Start of today in the browser; null until mounted. */
  const [today, setToday] = useState<number | null>(null);
  /** How many times "another piece" was pressed. */
  const [skip, setSkip] = useState(0);
  const [incipit, setIncipit] = useState<{ id: string; xml: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    // Today's piece must not wait for the journal: the date is set at once, the journal fills in after.
    void Promise.resolve().then(() => !cancelled && setToday(start));
    fetch("/api/journal")
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((loaded: JournalDoc | null) => !cancelled && setDoc(loaded));
    return () => {
      cancelled = true;
    };
  }, []);

  // One piece a day, the same all day, from the easier half of the shelf: something to read at sight.
  const pool = pieces.filter((p) => p.level === "beginner" || p.level === "intermediate");
  const pick = today != null && pool.length ? pool[(Math.floor(today / DAY_MS) + skip * 7) % pool.length] : null;
  const pickId = pick?.id;

  useEffect(() => {
    if (!pickId) return;
    let cancelled = false;
    loadIncipit(pickId)
      .catch(() => null)
      .then((xml) => !cancelled && setIncipit({ id: pickId, xml }));
    return () => {
      cancelled = true;
    };
  }, [pickId]);

  const sessions = doc?.sessions ?? [];
  const perDay = new Map<string, number>();
  for (const s of sessions) {
    const key = dayKey(new Date(s.startedAt));
    perDay.set(key, (perDay.get(key) ?? 0) + s.seconds);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date((today ?? 0) - (6 - i) * DAY_MS);
    return { date, seconds: perDay.get(dayKey(date)) ?? 0, today: i === 6 };
  });
  const weekMinutes = Math.round(week.reduce((sum, d) => sum + d.seconds, 0) / 60);
  const weekDays = week.filter((d) => d.seconds > 0).length;
  let streak = 0;
  if (today != null) {
    const has = (back: number) => perDay.has(dayKey(new Date(today - back * DAY_MS)));
    for (let back = has(0) ? 0 : 1; has(back); back++) streak++;
  }

  // The last few different scores practised, newest first.
  const recent: { id: string; title: string; at: string; seconds: number }[] = [];
  for (const s of [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))) {
    const seen = recent.find((r) => r.id === s.scoreId);
    if (seen) seen.seconds += s.seconds;
    else if (recent.length < 3) recent.push({ id: s.scoreId, title: s.title, at: s.startedAt, seconds: s.seconds });
  }

  const nextMilestones = (["violin", "piano"] as const).flatMap((instrument) =>
    PLAN[instrument]
      .flatMap((stage) => stage.items)
      .filter((id) => !doc?.checks[id])
      .slice(0, instrument === "violin" ? 2 : 1)
      .map((id) => ({ id, instrument }))
  );
  const totalMilestones = (["violin", "piano"] as const).reduce((sum, i) => sum + PLAN[i].reduce((n, s) => n + s.items.length, 0), 0);
  const doneMilestones = Object.keys(doc?.checks ?? {}).length;

  const longDay = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const key = pick ? composerKey(pick.composer) : "";
  const portrait = COMPOSER_PORTRAITS[key];
  const info = COMPOSERS[key];
  const reveal = "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:fill-mode-both";

  return (
    <>
      {/* Today's piece: the page opens on music, not on a row of tiles. */}
      <section aria-labelledby="home-piece" className="grid gap-x-12 gap-y-8 lg:grid-cols-12 lg:items-start">
        {!pick ? (
          <div aria-hidden="true" className="flex flex-col gap-5 lg:col-span-12">
            <div className="h-4 w-48 rounded bg-accent motion-safe:animate-pulse" />
            <div className="h-16 w-2/3 rounded bg-accent motion-safe:animate-pulse" />
            <div className="h-44 w-full rounded-lg bg-accent motion-safe:animate-pulse" />
          </div>
        ) : (
          <>
            <div key={pick.id} className="flex min-w-0 flex-col gap-5 lg:col-span-8">
              <p className={cn("text-sm text-muted-foreground first-letter:uppercase", reveal)}>
                {longDay.format(new Date(today ?? 0))}. {t("pieceOfDay")}
              </p>
              <h1 id="home-piece" className={cn("font-serif text-5xl leading-[0.98] tracking-tight text-balance xl:text-6xl", reveal, "motion-safe:delay-75")}>
                {pick.title}
              </h1>
              <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-2 text-sm", reveal, "motion-safe:delay-100")}>
                <Link href={`/composers/${key}`} className="font-serif text-2xl leading-none hover:text-annotation">
                  {pick.composer}
                </Link>
                {info && <span className="font-mono text-xs text-muted-foreground">{info.years}</span>}
                {pick.level && <Difficulty level={pick.level} label={tl(`level.${pick.level}`)} className="[&_svg]:size-4" />}
              </div>

              {/* The real opening bars, engraved: the piece itself is the picture. */}
              <Link
                href={`/scores/${pick.id}`}
                aria-label={t("openPiece", { title: pick.title })}
                className={cn(
                  "group relative block max-h-40 overflow-hidden rounded-lg border bg-sheet px-4 transition-colors hover:border-annotation",
                  reveal,
                  "motion-safe:delay-150"
                )}
              >
                {incipit?.id === pick.id && incipit.xml ? (
                  <ScoreViewer xml={incipit.xml} scale={64} loadingLabel={t("loading")} errorLabel={t("loading")} className="pointer-events-none -mt-3 min-h-40" />
                ) : (
                  <div aria-hidden="true" className="h-40 motion-safe:animate-pulse" />
                )}
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-sheet to-transparent" />
              </Link>

              <div className={cn("flex flex-wrap items-center gap-5", reveal, "motion-safe:delay-200")}>
                <Link
                  href={`/scores/${pick.id}`}
                  className="group flex h-12 items-center gap-2.5 rounded-full bg-primary pr-5 pl-6 text-primary-foreground transition-transform active:scale-[0.98]"
                >
                  {t("practise")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSkip((n) => n + 1)}
                  className="flex h-12 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Shuffle className="size-4" aria-hidden="true" />
                  {t("another")}
                </button>
              </div>
            </div>

            <figure key={`${pick.id}-portrait`} className={cn("flex min-w-0 flex-col gap-3 lg:col-span-4", reveal, "motion-safe:delay-150")}>
              {portrait ? (
                <Image
                  src={`/composers/${portrait.file}`}
                  alt={t("portraitOf", { name: pick.composer })}
                  width={320}
                  height={400}
                  priority
                  className="h-56 w-full rounded-lg border object-cover object-[50%_18%] lg:h-80"
                />
              ) : (
                <div aria-hidden="true" className="flex h-56 w-full items-center justify-center rounded-lg bg-section-soft font-serif text-[9rem] leading-none text-section lg:h-80">
                  {(pick.composer.split(/\s+/).pop() ?? "?").charAt(0)}
                </div>
              )}
              {info && <figcaption className="text-sm leading-relaxed text-muted-foreground">{info.bio[locale].split(/(?<=\.)\s/)[0]}</figcaption>}
            </figure>
          </>
        )}
      </section>

      <div className="grid gap-x-12 gap-y-8 border-t pt-6 lg:grid-cols-12">
        <section aria-labelledby="home-week" className="flex flex-col gap-3 lg:col-span-5">
          <h2 id="home-week" className="font-serif text-2xl">{t("weekTitle")}</h2>
          <WeekStaff days={week} label={(d, minutes) => `${longDay.format(d)}: ${t("minutes", { count: minutes })}`} />
          <dl className="flex flex-wrap gap-x-10 gap-y-2">
            {(
              [
                ["week", t("minutes", { count: weekMinutes })],
                ["days", t("daysOfSeven", { count: weekDays })],
                ["streak", t("streakDays", { count: streak })],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dd className="font-serif text-3xl leading-none">{today == null ? "…" : value}</dd>
                <dt className="mt-1 text-xs text-muted-foreground">{t(label)}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="home-continue" className="flex flex-col gap-2 lg:col-span-4">
          <h2 id="home-continue" className="font-serif text-2xl">{t("continue")}</h2>
          {recent.length === 0 ? (
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{today == null ? t("loading") : t("continueEmpty")}</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/scores/${r.id}`} className="group flex items-center gap-3 py-2.5">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-serif text-xl leading-tight group-hover:text-annotation">{r.title || tl("uploaded")}</span>
                      <span className="text-xs text-muted-foreground first-letter:uppercase">
                        {longDay.format(new Date(r.at))}, {t("minutes", { count: Math.max(1, Math.round(r.seconds / 60)) })}
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-annotation" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="home-plan" className="flex flex-col gap-2 lg:col-span-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="home-plan" className="font-serif text-2xl">{t("plan")}</h2>
            <span className="font-mono text-xs text-muted-foreground">{tp("done", { done: doneMilestones, total: totalMilestones })}</span>
          </div>
          <ul className="flex flex-col divide-y">
            {nextMilestones.map((m) => (
              <li key={m.id} className="flex flex-col gap-0.5 py-2 text-sm leading-snug">
                <span className="text-xs text-muted-foreground">{tp(`instruments.${m.instrument}`)}</span>
                {tp(`items.${m.id}`)}
              </li>
            ))}
          </ul>
          <Link href="/progress" className="group flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
            {t("openProgress")}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </>
  );
}
