"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Switch between the reading drills under /theory. Sits in the controls slot of a `PageHeader`. */
export function TheoryTabs({
  label,
  names,
  fingers,
  rhythm,
  signs,
}: {
  label: string;
  names: string;
  fingers: string;
  rhythm: string;
  /** Defaults to the `Signs.tab` message, so pages need not pass it. */
  signs?: string;
}) {
  const pathname = usePathname();
  const t = useTranslations("Signs");
  const tabs = [
    { href: "/theory", text: names },
    { href: "/theory/fingers", text: fingers },
    { href: "/theory/rhythm", text: rhythm },
    { href: "/theory/signs", text: signs ?? t("tab") },
  ];
  return (
    // One line always: on a phone the bar is capped to the page's content width and scrolls sideways.
    <nav
      aria-label={label}
      className="flex max-w-[calc(100vw-2rem)] shrink-0 self-start overflow-x-auto rounded-full border bg-sheet p-0.5 sm:max-w-full"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center rounded-full px-3 text-[13px] whitespace-nowrap transition-colors sm:px-4",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.text}
          </Link>
        );
      })}
    </nav>
  );
}
