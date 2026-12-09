import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const STARS: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };

/** A work's level as one to three stars; `label` is its name ("Intermedio") for the tooltip and screen readers. */
export function Difficulty({ level, label, className }: { level: string; label: string; className?: string }) {
  const filled = STARS[level] ?? 0;
  return (
    <span role="img" aria-label={label} title={label} className={cn("inline-flex shrink-0 items-center gap-px", className)}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          strokeWidth={1.6}
          className={cn("size-3", n <= filled ? "fill-warn text-warn" : "text-border")}
        />
      ))}
    </span>
  );
}
