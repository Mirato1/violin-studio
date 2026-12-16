"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Switch between the reading drills: single notes, then notes inside real pieces. Sits in a `PageHeader`. */
export function ReadingTabs() {
  const t = useTranslations("Flashcards.tabs");
  const pathname = usePathname();
  const tabs = [
    { href: "/flashcards", text: t("notes") },
    { href: "/flashcards/pieces", text: t("pieces") },
  ];
  return (
    <nav aria-label={t("label")} className="flex shrink-0 self-start rounded-full border bg-sheet p-0.5">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center rounded-full px-4 text-[13px] whitespace-nowrap transition-colors",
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
