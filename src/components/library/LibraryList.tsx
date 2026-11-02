"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LibraryItem } from "@/lib/scores/library";
import { cn } from "@/lib/utils";

type Filter = "all" | "catalog" | "upload";

export function LibraryList({
  items,
  activeId,
  compact = false,
}: {
  items: LibraryItem[];
  activeId?: string;
  compact?: boolean;
}) {
  const t = useTranslations("Library");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter(
      (item) =>
        (filter === "all" || item.source === filter) &&
        (!q || `${item.title} ${item.composer}`.toLocaleLowerCase().includes(q))
    );
  }, [items, query, filter]);

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: t("all") },
    { value: "catalog", label: t("catalog") },
    { value: "upload", label: t("mine") },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex h-10 items-center gap-2 rounded-md border bg-sheet px-2.5">
        <Search className="size-[15px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">{t("searchLabel")}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>

      <div role="group" aria-label={t("filters")} className="flex flex-wrap gap-x-4 border-b text-[13px]">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "h-9 whitespace-nowrap transition-colors",
              filter === f.value
                ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className={cn(!compact && "grid gap-x-10 md:grid-cols-2")}>
          {visible.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id} className="border-b">
                <Link
                  href={`/scores/${item.id}`}
                  aria-current={active ? "page" : undefined}
                  className="group flex gap-2.5 py-3 text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-[7px] size-1.5 shrink-0 rounded-full",
                      active ? "bg-annotation" : "bg-transparent"
                    )}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span
                      className={cn(
                        "text-sm group-hover:text-annotation",
                        active ? "font-semibold" : "font-normal",
                        !compact && "text-base"
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {[item.composer, item.level ? t(`level.${item.level}`) : t("uploaded")]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
