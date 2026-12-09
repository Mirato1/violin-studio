"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PLAN, ROUTINE } from "@/lib/journal/plan";
import type { Instrument, JournalChange, JournalDoc, PracticeSession } from "@/lib/journal/types";
import { cn } from "@/lib/utils";

const CHART_DAYS = 14;
const RECENT_SESSIONS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Local calendar day as YYYY-MM-DD. */
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

const segment = (on: boolean) =>
  cn(
    "h-9 min-w-9 rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );
const field = "h-11 min-w-0 rounded-md border bg-sheet px-3 text-sm";

export function ProgressBoard() {
  const t = useTranslations("Progress");
  const tp = useTranslations("Plan");
  const locale = useLocale();

  const [doc, setDoc] = useState<JournalDoc | null>(null);
  /** Start of today, read once the page is in the browser so server and client agree. */
  const [today, setToday] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [focusDay, setFocusDay] = useState<number | null>(null);
  const [instrument, setInstrument] = useState<Instrument>("violin");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/journal")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("unavailable"))))
      .then((loaded: JournalDoc) => {
        if (cancelled) return;
        const now = new Date();
        setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime());
        setDoc(loaded);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const change = async (c: JournalChange, optimistic?: (d: JournalDoc) => JournalDoc) => {
    if (optimistic) setDoc((d) => (d ? optimistic(d) : d));
    try {
      const res = await fetch("/api/journal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
      if (!res.ok) throw new Error("unavailable");
      setDoc((await res.json()) as JournalDoc);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  if (!doc || today == null) {
    return <p className={cn("text-sm", failed ? "text-destructive" : "text-muted-foreground")}>{failed ? t("unavailable") : t("loading")}</p>;
  }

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

  const stages = PLAN[instrument];
  const planTotal = stages.reduce((sum, s) => sum + s.items.length, 0);
  const planDone = stages.reduce((sum, s) => sum + s.items.filter((id) => doc.checks[id]).length, 0);

  const addRecording = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const piece = String(data.get("piece") ?? "").trim();
    const date = String(data.get("date") ?? "");
    if (!piece || !date) return;
    void change({
      type: "recording",
      recording: {
        id: crypto.randomUUID(),
        date,
        instrument: data.get("instrument") === "piano" ? "piano" : "violin",
        piece,
        improved: String(data.get("improved") ?? ""),
        todo: String(data.get("todo") ?? ""),
      },
    });
    form.reset();
  };

  return (
    <div className="flex flex-col gap-12">
      {failed && <p role="alert" className="text-sm text-destructive">{t("saveFailed")}</p>}

      <section aria-labelledby="progress-diary" className="flex flex-col gap-6">
        <div className="max-w-2xl">
          <h2 id="progress-diary" className="font-serif text-3xl">{t("diary.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("diary.description")}</p>
        </div>

        <dl className="flex flex-wrap gap-x-12 gap-y-4">
          {(
            [
              ["week", t("minutes", { count: Math.round(weekSeconds / 60) })],
              ["days", t("daysOfSeven", { count: weekDays })],
              ["streak", t("days", { count: streak })],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t(`stats.${label}`)}</dt>
              <dd className="font-serif text-4xl leading-none">{value}</dd>
            </div>
          ))}
        </dl>

        <figure className="flex max-w-xl flex-col gap-2">
          <figcaption className="text-sm text-muted-foreground">{t("chart.title", { days: CHART_DAYS })}</figcaption>
          <div className="flex h-28 items-end gap-0.5 border-b" onMouseLeave={() => setFocusDay(null)}>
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
          <div aria-hidden="true" className="flex gap-0.5 font-mono text-[10px] text-muted-foreground">
            {days.map((d, i) => (
              <span key={i} className={cn("flex-1 text-center", i === CHART_DAYS - 1 && "text-foreground")}>
                {weekday.format(d.date)}
              </span>
            ))}
          </div>
          <p className="text-sm">
            <span className="inline-block first-letter:uppercase">{longDay.format(shown.date)}</span>
            <span className="text-muted-foreground"> · {shown.seconds > 0 ? t("minutes", { count: minutesOf(shown.seconds) }) : t("chart.none")}</span>
          </p>
        </figure>

        {byDay.length === 0 ? (
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{t("diary.empty")}</p>
        ) : (
          <div className="flex max-w-3xl flex-col gap-5">
            {byDay.map((group) => (
              <div key={group.key} className="flex flex-col gap-1">
                <h3 className="text-sm text-muted-foreground first-letter:uppercase">{longDay.format(group.date)}</h3>
                <ul className="flex flex-col">
                  {group.sessions.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t py-2">
                      <span className="w-12 font-mono text-xs text-muted-foreground">{clock.format(new Date(s.startedAt))}</span>
                      <Link href={`/scores/${s.scoreId}`} className="min-w-0 flex-1 basis-48 font-serif text-xl leading-tight hover:underline">
                        {s.title || t("untitled")}
                      </Link>
                      <span className="font-mono text-xs">{t("minutes", { count: minutesOf(s.seconds) })}</span>
                      <span className="font-mono text-xs text-muted-foreground">♩ = {s.bpm}</span>
                      <span className="w-28 font-mono text-xs text-muted-foreground">
                        {s.judged ? t("accurate", { percent: Math.round(((s.inTune ?? 0) / s.judged) * 100) }) : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => void change({ type: "removeSession", id: s.id }, (d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== s.id) }))}
                        aria-label={t("removeSession", { title: s.title })}
                        title={t("remove")}
                        className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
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
      </section>

      <section aria-labelledby="progress-plan" className="flex flex-col gap-6 border-t pt-8">
        <div className="max-w-2xl">
          <h2 id="progress-plan" className="font-serif text-3xl">{tp("title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{tp("description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div role="radiogroup" aria-label={tp("instrument")} className="flex rounded-full border p-0.5">
            {(["violin", "piano"] as const).map((i) => (
              <button key={i} type="button" role="radio" aria-checked={instrument === i} onClick={() => setInstrument(i)} className={segment(instrument === i)}>
                {tp(`instruments.${i}`)}
              </button>
            ))}
          </div>
          <span className="font-mono text-sm text-muted-foreground">{tp("done", { done: planDone, total: planTotal })}</span>
        </div>

        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div className="flex flex-col gap-6">
            {stages.map((stage) => (
              <div key={stage.id} className="flex flex-col gap-2">
                <h3 className="font-serif text-xl">{tp(`stages.${stage.id}`)}</h3>
                <ul className="flex flex-col">
                  {stage.items.map((id) => {
                    const done = !!doc.checks[id];
                    return (
                      <li key={id}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-sm leading-snug">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={(e) => {
                              const next = e.target.checked;
                              void change({ type: "check", key: id, done: next }, (d) => {
                                const checks = { ...d.checks };
                                if (next) checks[id] = true;
                                else delete checks[id];
                                return { ...d, checks };
                              });
                            }}
                            className="size-[18px] shrink-0 accent-[var(--annotation)]"
                          />
                          <span className={cn(done && "text-muted-foreground line-through")}>{tp(`items.${id}`)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-serif text-xl">{tp("routine.title")}</h3>
            <table className="text-sm">
              <tbody>
                {ROUTINE[instrument].map((block) => (
                  <tr key={block.id} className="border-t align-top">
                    <td className="py-2 pr-4">
                      {tp(`routine.blocks.${block.id}.name`)}
                      <span className="block text-muted-foreground">{tp(`routine.blocks.${block.id}.what`)}</span>
                    </td>
                    <td className="py-2 text-right font-mono whitespace-nowrap">{tp("routine.minutes", { minutes: block.minutes })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{tp(`routine.note.${instrument}`)}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="progress-recordings" className="flex flex-col gap-5 border-t pt-8">
        <div className="max-w-2xl">
          <h2 id="progress-recordings" className="font-serif text-3xl">{t("recordings.title")}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("recordings.description")}</p>
        </div>

        <form onSubmit={addRecording} className="grid max-w-4xl gap-2 sm:grid-cols-[auto_auto_minmax(0,1fr)] lg:grid-cols-[auto_auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input type="date" name="date" required defaultValue={dayKey(new Date(today))} aria-label={t("recordings.date")} className={field} />
          <select name="instrument" aria-label={tp("instrument")} className={field}>
            <option value="violin">{tp("instruments.violin")}</option>
            <option value="piano">{tp("instruments.piano")}</option>
          </select>
          <input name="piece" required maxLength={200} placeholder={t("recordings.piece")} aria-label={t("recordings.piece")} className={field} />
          <input name="improved" maxLength={500} placeholder={t("recordings.improved")} aria-label={t("recordings.improved")} className={field} />
          <input name="todo" maxLength={500} placeholder={t("recordings.todo")} aria-label={t("recordings.todo")} className={field} />
          <button type="submit" className="h-11 rounded-full bg-primary px-5 text-sm text-primary-foreground">{t("recordings.add")}</button>
        </form>

        {doc.recordings.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("recordings.empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full max-w-4xl text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  {(["date", "instrument", "piece", "improved", "todo"] as const).map((column) => (
                    <th key={column} scope="col" className="py-2 pr-5 font-normal">{column === "instrument" ? tp("instrument") : t(`recordings.${column}`)}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {doc.recordings.map((r) => (
                  <tr key={r.id} className="border-t align-top">
                    <td className="py-2 pr-5 font-mono text-xs whitespace-nowrap">{r.date}</td>
                    <td className="py-2 pr-5">{tp(`instruments.${r.instrument}`)}</td>
                    <td className="py-2 pr-5 font-serif text-lg leading-tight">{r.piece}</td>
                    <td className="py-2 pr-5">{r.improved}</td>
                    <td className="py-2 pr-5">{r.todo}</td>
                    <td className="py-0.5">
                      <button
                        type="button"
                        onClick={() => void change({ type: "removeRecording", id: r.id }, (d) => ({ ...d, recordings: d.recordings.filter((x) => x.id !== r.id) }))}
                        aria-label={t("recordings.remove", { piece: r.piece })}
                        title={t("remove")}
                        className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
