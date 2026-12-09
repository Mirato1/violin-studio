import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import type { JournalChange, JournalDoc } from "@/lib/journal/types";
import { cn } from "@/lib/utils";

/** Send one change to the journal, optionally applying it to the page first. */
export type Change = (change: JournalChange, optimistic?: (doc: JournalDoc) => JournalDoc) => Promise<void>;

/** Local calendar day as YYYY-MM-DD. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The small tile in the page hue that marks a panel or a figure. */
export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section", className)}>
      <Icon className="size-[18px]" />
    </span>
  );
}

/** A thin bar filled in the page hue. Decorative: the count is always written beside it. */
export function Meter({ done, total, className }: { done: number; total: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("block h-1.5 overflow-hidden rounded-full bg-border", className)}>
      <span
        style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
        className="block h-full rounded-full bg-section motion-safe:transition-[width] motion-safe:duration-200"
      />
    </span>
  );
}

/** Long explanations stay folded so they never push the tool down. */
export function Help({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group text-sm text-muted-foreground">
      <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm underline-offset-4 hover:text-foreground hover:underline [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="font-mono text-xs group-open:hidden">+</span>
        <span aria-hidden="true" className="hidden font-mono text-xs group-open:inline">−</span>
        {summary}
      </summary>
      <p className="max-w-prose pb-1 leading-relaxed">{children}</p>
    </details>
  );
}
