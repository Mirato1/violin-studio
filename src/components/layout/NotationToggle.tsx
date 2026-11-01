"use client";

import { useNotation } from "@/contexts/NotationContext";

export function NotationToggle({
  label,
  abc,
  solfege,
}: {
  label: string;
  abc: string;
  solfege: string;
}) {
  const { notation, toggleNotation } = useNotation();

  return (
    <button
      type="button"
      onClick={toggleNotation}
      aria-label={label}
      title={label}
      className="h-11 whitespace-nowrap rounded-full px-3 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
    >
      {notation === "abc" ? abc : solfege}
    </button>
  );
}
