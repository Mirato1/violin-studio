"use client";

import { Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import { PLAN } from "@/lib/journal/plan";
import type { Instrument, JournalDoc } from "@/lib/journal/types";
import { cn } from "@/lib/utils";
import { Help, IconTile, Meter, type Change } from "./parts";

const segment = (on: boolean) =>
  cn(
    "h-10 min-w-10 rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
    on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
  );

/** The three-month plan: milestones to tick off, stage by stage, for one instrument at a time. */
export function PlanPanel({
  doc,
  change,
  instrument,
  onInstrument,
  className,
}: {
  doc: JournalDoc;
  change: Change;
  instrument: Instrument;
  onInstrument: (instrument: Instrument) => void;
  className?: string;
}) {
  const tp = useTranslations("Plan");
  const t = useTranslations("Progress");

  const stages = PLAN[instrument];
  const countDone = (items: string[]) => items.filter((id) => doc.checks[id]).length;
  const planTotal = stages.reduce((sum, s) => sum + s.items.length, 0);
  const planDone = stages.reduce((sum, s) => sum + countDone(s.items), 0);

  return (
    <Panel
      aria-labelledby="progress-plan"
      className={className}
      title={
        <span id="progress-plan" className="flex items-center gap-3">
          <IconTile icon={Target} />
          {tp("title")}
        </span>
      }
      aside={
        <div role="radiogroup" aria-label={tp("instrument")} className="flex rounded-full border p-0.5">
          {(["violin", "piano"] as const).map((i) => (
            <button key={i} type="button" role="radio" aria-checked={instrument === i} onClick={() => onInstrument(i)} className={segment(instrument === i)}>
              {tp(`instruments.${i}`)}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex items-center gap-4">
        <Meter done={planDone} total={planTotal} className="h-2 flex-1" />
        <span className="font-mono text-sm whitespace-nowrap text-muted-foreground">{tp("done", { done: planDone, total: planTotal })}</span>
      </div>

      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        {stages.map((stage) => {
          const done = countDone(stage.items);
          const complete = done === stage.items.length;
          return (
            <div key={stage.id} className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-baseline gap-3">
                <h3 className="font-serif text-xl leading-tight">{tp(`stages.${stage.id}`)}</h3>
                <span className={cn("ml-auto font-mono text-xs whitespace-nowrap transition-colors", complete ? "text-section" : "text-muted-foreground")}>
                  {tp("stageDone", { done, total: stage.items.length })}
                </span>
              </div>
              <Meter done={done} total={stage.items.length} />
              <ul className="flex flex-col">
                {stage.items.map((id) => {
                  const checked = !!doc.checks[id];
                  return (
                    <li key={id}>
                      <label className="flex min-h-10 cursor-pointer items-center gap-3 py-1 text-sm leading-snug">
                        <input
                          type="checkbox"
                          checked={checked}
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
                        <span className={cn("motion-safe:transition-colors motion-safe:duration-200", checked && "text-muted-foreground line-through")}>
                          {tp(`items.${id}`)}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <Help summary={t("howToUse")}>{tp("description")}</Help>
    </Panel>
  );
}
