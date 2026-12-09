"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Switch between the pages under /piano. */
export function PianoTabs() {
  const t = useTranslations("Piano");
  const pathname = usePathname();
  const tabs = [
    { href: "/piano", text: t("tabs.keyboard") },
    { href: "/piano/reading", text: t("tabs.reading") },
    { href: "/piano/pieces", text: t("tabs.pieces") },
  ];
  return (
    <nav aria-label={t("tabs.label")} className="flex max-w-full shrink-0 overflow-x-auto rounded-full border bg-sheet p-0.5">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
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
