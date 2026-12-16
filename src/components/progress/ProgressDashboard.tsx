"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, CalendarCheck, ChartColumn, Clock, Flame, History, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import type { Instrument, JournalDoc, PracticeSession } from "@/lib/journal/types";
import { cn } from "@/lib/utils";
import { PlanPanel } from "./PlanPanel";
import { RecordingsPanel } from "./RecordingsPanel";
import { RoutinePanel } from "./RoutinePanel";
import { WeakNotesPanel } from "./WeakNotesPanel";
import { Help, IconTile, dayKey, type Change } from "./parts";

const CHART_DAYS = 14;
const RECENT_SESSIONS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/**
 * The journal laid out as a dashboard: figures, chart and recent sessions; the plan; the routine and the recordings.
 * `today` is the start of the local day, read in the browser.
 */
export function ProgressDashboard({ doc, today, change }: { doc: JournalDoc; today: number; change: Change }) {
  const t = useTranslations("Progress");
  const locale = useLocale();

  const [focusDay, setFocusDay] = useState<number | null>(null);
  const [instrument, setInstrument] = useState<Instrument>("violin");

  // Seconds practised per local day.
  const perDay = new Map<string, number>();
  for (const s of doc.sessions) {
    const key = dayKey(new Date(s.startedAt));
    perDay.set(key, (perDay.get(key) ?? 0) + s.seconds);
  }
  const days = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = new Date(today - (CHART_DAYS - 1 - i) * DAY_MS);
    return { date, seconds: perDay.get(dayKey(date)) ?? 0 };
  });
  const weekSeconds = days.slice(-7).reduce((sum, d) => sum + d.seconds, 0);
  const weekDays = days.slice(-7).filter((d) => d.seconds > 0).length;
  // Consecutive days practised, counting back from today (or yesterday if today is still empty).
  let streak = 0;
  for (let back = perDay.has(dayKey(new Date(today))) ? 0 : 1; perDay.has(dayKey(new Date(today - back * DAY_MS))); back++) streak++;
  const peak = Math.max(...days.map((d) => d.seconds), 60);
  const shown = days[focusDay ?? CHART_DAYS - 1];

  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

  const recent = [...doc.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, RECENT_SESSIONS);
  const byDay: { key: string; date: Date; sessions: PracticeSession[] }[] = [];
  for (const s of recent) {
    const date = new Date(s.startedAt);
    const key = dayKey(date);
    const last = byDay[byDay.length - 1];
    if (last?.key === key) last.sessions.push(s);
    else byDay.push({ key, date, sessions: [s] });
  }

  const figures = [
    { label: "week", icon: Clock, value: t("minutes", { count: Math.round(weekSeconds / 60) }) },
    { label: "days", icon: CalendarCheck, value: t("daysOfSeven", { count: weekDays }) },
    { label: "streak", icon: Flame, value: t("days", { count: streak }) },
  ] as const;

  return (
    <div className="grid items-stretch gap-5 md:grid-cols-2 md:grid-rows-[auto_1fr] xl:grid-rows-none xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.15fr)_minmax(0,0.8fr)]">
      <div className="flex min-w-0 flex-col gap-4 md:row-span-2 xl:row-span-1">
        <dl className="grid grid-cols-3 gap-3 sm:gap-4">
          {figures.map(({ label, icon, value }) => (
            <div key={label} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-sheet p-3 sm:p-4 xl:flex-row xl:items-center xl:gap-4">
              <IconTile icon={icon} />
              <div className="flex min-w-0 flex-col-reverse gap-1">
                <dd className="font-serif text-3xl leading-none whitespace-nowrap sm:text-4xl">{value}</dd>
                <dt className="text-xs leading-tight text-muted-foreground sm:text-sm">{t(`stats.${label}`)}</dt>
              </div>
            </div>
          ))}
        </dl>

        <Panel
          aria-labelledby="progress-diary"
          title={
            <span id="progress-diary" className="flex items-center gap-3">
              <IconTile icon={ChartColumn} />
              {t("diary.title")}
            </span>
          }
        >
          <figure className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm">
              <figcaption className="text-muted-foreground">{t("chart.title", { days: CHART_DAYS })}</figcaption>
              <p>
                <span className="inline-block first-letter:uppercase">{longDay.format(shown.date)}</span>
                <span className="text-muted-foreground"> · {shown.seconds > 0 ? t("minutes", { count: minutesOf(shown.seconds) }) : t("chart.none")}</span>
              </p>
            </div>
            <div className="flex h-24 items-end gap-1 border-b" onMouseLeave={() => setFocusDay(null)}>
              {days.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  onMouseEnter={() => setFocusDay(i)}
                  onFocus={() => setFocusDay(i)}
                  onBlur={() => setFocusDay(null)}
                  aria-label={`${longDay.format(d.date)}: ${t("minutes", { count: Math.round(d.seconds / 60) })}`}
                  className="group flex h-full flex-1 items-end outline-none"
                >
                  <span
                    style={{ height: d.seconds > 0 ? `${Math.max(4, (d.seconds / peak) * 100)}%` : "2px" }}
                    className={cn(
                      "w-full rounded-t transition-opacity group-focus-visible:ring-2 group-focus-visible:ring-ring",
                      d.seconds > 0 ? "bg-annotation" : "bg-border",
                      focusDay != null && focusDay !== i && "opacity-45"
                    )}
                  />
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="flex gap-1 font-mono text-[10px] text-muted-foreground">
              {days.map((d, i) => (
                <span key={i} className={cn("flex-1 text-center", i === CHART_DAYS - 1 && "text-foreground")}>
                  {weekday.format(d.date)}
                </span>
              ))}
            </div>
          </figure>
          <Help summary={t("howItCounts")}>{t("diary.description")}</Help>
        </Panel>

        <Panel
          aria-labelledby="progress-recent"
          className="xl:min-h-72 xl:flex-1"
          title={
            <span id="progress-recent" className="flex items-center gap-3">
              <IconTile icon={History} />
              {t("diary.recent")}
            </span>
          }
          aside={recent.length > 0 && <span className="font-mono text-xs text-muted-foreground">{t("diary.sessions", { count: recent.length })}</span>}
        >
          {byDay.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border border-dashed px-5 py-8 text-center">
              <IconTile icon={BookOpen} />
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{t("diary.empty")}</p>
              <Link href="/library" className="flex h-10 items-center rounded-full border px-4 text-sm hover:bg-accent">
                {t("diary.openLibrary")}
              </Link>
            </div>
          ) : (
            // On desktop the list takes the height the other columns leave and scrolls inside the panel.
            <div className="-mr-2 flex flex-col gap-3 pr-2 xl:h-0 xl:flex-auto xl:overflow-y-auto">
              {byDay.map((group) => (
                <div key={group.key} className="flex flex-col">
                  <h3 className="pb-1 text-sm text-muted-foreground first-letter:uppercase">{longDay.format(group.date)}</h3>
                  <ul className="flex flex-col">
                    {group.sessions.map((s) => (
                      <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 border-t py-0.5">
                        <span className="w-11 font-mono text-xs text-muted-foreground">{clock.format(new Date(s.startedAt))}</span>
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5">
                          <Link href={`/scores/${s.scoreId}`} className="min-w-0 flex-1 basis-40 truncate font-serif text-lg leading-tight hover:underline">
                            {s.title || t("untitled")}
                          </Link>
                          <span className="font-mono text-xs">{t("minutes", { count: minutesOf(s.seconds) })}</span>
                          <span className="font-mono text-xs text-muted-foreground">♩ = {s.bpm}</span>
                          {s.judged ? (
                            <span className="font-mono text-xs text-muted-foreground">
                              {t("accurate", { percent: Math.round(((s.inTune ?? 0) / s.judged) * 100) })}
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void change({ type: "removeSession", id: s.id }, (d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== s.id) }))}
                          aria-label={t("removeSession", { title: s.title })}
                          title={t("remove")}
                          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <PlanPanel doc={doc} change={change} instrument={instrument} onInstrument={setInstrument} className="self-start" />

      <div className="grid min-w-0 content-start gap-4">
        <WeakNotesPanel className="self-start" />
        <RoutinePanel instrument={instrument} className="self-start" />
        <RecordingsPanel doc={doc} change={change} today={today} className="self-start" />
      </div>
    </div>
  );
}
