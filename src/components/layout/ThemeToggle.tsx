"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

/** Both icons render and CSS shows the right one, so there is no hydration flash. */
export function ThemeToggle({ label }: { label: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
      className="flex size-11 items-center justify-center rounded-full border text-foreground transition-colors hover:bg-accent"
    >
      <Moon className="size-[18px] dark:hidden" strokeWidth={1.6} aria-hidden="true" />
      <Sun className="hidden size-[18px] dark:block" strokeWidth={1.6} aria-hidden="true" />
    </button>
  );
}
