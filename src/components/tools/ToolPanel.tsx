import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** A panel title with the tool's icon in a tile of the page hue. `id` lets the panel be labelled by it. */
export function ToolTitle({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <span id={id} className="flex items-center gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-section-soft text-section [&>svg]:size-5">
        {icon}
      </span>
      {children}
    </span>
  );
}

/** The long explanation, folded away at the foot of its panel. */
export function HowTo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group mt-auto border-t pt-1">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        {label}
      </summary>
      <p className="pb-1 text-sm leading-relaxed">{children}</p>
    </details>
  );
}
