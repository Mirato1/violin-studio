"use client";

import { ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import { ROUTINE } from "@/lib/journal/plan";
import type { Instrument } from "@/lib/journal/types";
import { IconTile } from "./parts";

/** The daily routine of one instrument: what to do and for how long. Needs no stored data. */
export function RoutinePanel({ instrument, className }: { instrument: Instrument; className?: string }) {
  const tp = useTranslations("Plan");
  const heading = `progress-routine-${instrument}`;

  return (
    <Panel
      aria-labelledby={heading}
      className={className}
      title={
        <span id={heading} className="flex items-center gap-3">
          <IconTile icon={ListChecks} />
          {tp("routine.title")}
        </span>
      }
      aside={<span className="text-sm text-muted-foreground">{tp(`instruments.${instrument}`)}</span>}
    >
      <table className="w-full text-sm">
        <tbody>
          {ROUTINE[instrument].map((block) => (
            <tr key={block.id} className="border-t align-top first:border-t-0">
              <td className="py-2 pr-4">
                {tp(`routine.blocks.${block.id}.name`)}
                <span className="block text-muted-foreground">{tp(`routine.blocks.${block.id}.what`)}</span>
              </td>
              <td className="py-2 text-right font-mono whitespace-nowrap text-section">{tp("routine.minutes", { minutes: block.minutes })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t pt-3 text-sm leading-relaxed text-muted-foreground">{tp(`routine.note.${instrument}`)}</p>
    </Panel>
  );
}
