"use client";

import type { FormEvent } from "react";
import { Mic, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import type { JournalDoc } from "@/lib/journal/types";
import { cn } from "@/lib/utils";
import { Help, IconTile, dayKey, type Change } from "./parts";

const field = "h-11 min-w-0 rounded-md border bg-background px-3 text-sm";

/** Notes about the recordings made every couple of weeks: a short form and the log. */
export function RecordingsPanel({ doc, change, today, className }: { doc: JournalDoc; change: Change; today: number; className?: string }) {
  const t = useTranslations("Progress");
  const tp = useTranslations("Plan");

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
    <Panel
      aria-labelledby="progress-recordings"
      className={className}
      title={
        <span id="progress-recordings" className="flex items-center gap-3">
          <IconTile icon={Mic} />
          {t("recordings.title")}
        </span>
      }
      aside={
        doc.recordings.length > 0 && (
          <span className="font-mono text-xs text-muted-foreground">{t("recordings.count", { count: doc.recordings.length })}</span>
        )
      }
    >
      <form onSubmit={addRecording} className="grid grid-cols-2 gap-2">
        <input type="date" name="date" required defaultValue={dayKey(new Date(today))} aria-label={t("recordings.date")} className={field} />
        <select name="instrument" aria-label={tp("instrument")} className={field}>
          <option value="violin">{tp("instruments.violin")}</option>
          <option value="piano">{tp("instruments.piano")}</option>
        </select>
        <input name="piece" required maxLength={200} placeholder={t("recordings.piece")} aria-label={t("recordings.piece")} className={cn(field, "col-span-2")} />
        <input name="improved" maxLength={500} placeholder={t("recordings.improved")} aria-label={t("recordings.improved")} className={cn(field, "col-span-2")} />
        <input name="todo" maxLength={500} placeholder={t("recordings.todo")} aria-label={t("recordings.todo")} className={cn(field, "col-span-2 sm:col-span-1")} />
        <button type="submit" className="col-span-2 h-11 rounded-full bg-primary px-5 text-sm text-primary-foreground sm:col-span-1">
          {t("recordings.add")}
        </button>
      </form>

      {doc.recordings.length === 0 ? (
        <p className="rounded-md border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">{t("recordings.empty")}</p>
      ) : (
        <ul className="flex flex-col">
          {doc.recordings.map((r) => (
            <li key={r.id} className="flex items-start gap-2 border-t py-2.5 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-serif text-lg leading-tight">{r.piece}</span>
                  <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                    {r.date} · {tp(`instruments.${r.instrument}`)}
                  </span>
                </p>
                {(r.improved || r.todo) && (
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-sm">
                    {r.improved && (
                      <>
                        <dt className="text-muted-foreground">{t("recordings.improved")}</dt>
                        <dd>{r.improved}</dd>
                      </>
                    )}
                    {r.todo && (
                      <>
                        <dt className="text-muted-foreground">{t("recordings.todo")}</dt>
                        <dd>{r.todo}</dd>
                      </>
                    )}
                  </dl>
                )}
              </div>
              <button
                type="button"
                onClick={() => void change({ type: "removeRecording", id: r.id }, (d) => ({ ...d, recordings: d.recordings.filter((x) => x.id !== r.id) }))}
                aria-label={t("recordings.remove", { piece: r.piece })}
                title={t("remove")}
                className="-my-1 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Help summary={t("howToUse")}>{t("recordings.description")}</Help>
    </Panel>
  );
}
