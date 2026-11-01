"use client";

import { useTransition } from "react";
import { useLocale } from "next-intl";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/config";
import { cn } from "@/lib/utils";

export function LanguageToggle({ label }: { label: string }) {
  const current = useLocale();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={label} className="flex items-center font-mono text-xs">
      {locales.map((locale) => {
        const active = locale === current;
        return (
          <button
            key={locale}
            type="button"
            aria-pressed={active}
            disabled={pending}
            onClick={() => startTransition(() => setLocale(locale))}
            className={cn(
              "h-11 min-w-10 uppercase transition-colors disabled:opacity-60",
              active
                ? "text-foreground underline underline-offset-4"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {locale}
          </button>
        );
      })}
    </div>
  );
}
