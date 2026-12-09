"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LibraryItem } from "@/lib/scores/library";
import { cn } from "@/lib/utils";

export type LibraryFilter = "all" | "catalog" | "scales" | "piano" | "upload";
type Filter = LibraryFilter;

const isPiano = (item: LibraryItem) => item.instrument === "piano";

const MATCHES: Record<Filter, (item: LibraryItem) => boolean> = {
  all: () => true,
  // The catalog is the violin repertoire; piano pieces have their own filter.
  catalog: (item) => item.source === "catalog" && !item.kind && !isPiano(item),
  scales: (item) => item.kind === "scale",
  piano: isPiano,
  upload: (item) => item.source === "upload",
};

export function LibraryList({
  items,
  activeId,
  compact = false,
  initialFilter = "all",
}: {
  items: LibraryItem[];
  activeId?: string;
  compact?: boolean;
  initialFilter?: LibraryFilter;
}) {
  const t = useTranslations("Library");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initialFilter);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter(
      (item) =>
        MATCHES[filter](item) &&
        (!q || `${item.title} ${item.composer}`.toLocaleLowerCase().includes(q))
    );
  }, [items, query, filter]);

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: t("all") },
    { value: "catalog", label: t("catalog") },
    { value: "scales", label: t("scales") },
    { value: "piano", label: t("piano") },
    { value: "upload", label: t("mine") },
  ];

  // Under "all" the scales and the piano pieces get their own headed sections after the violin
  // repertoire, so they never bury it.
  const split = filter === "all" && visible.some((item) => item.kind || isPiano(item));
  const sections: { heading?: string; items: LibraryItem[] }[] = split
    ? [
        { items: visible.filter((item) => !item.kind && !isPiano(item)) },
        { heading: t("scalesHeading"), items: visible.filter((item) => item.kind && !isPiano(item)) },
        { heading: t("pianoHeading"), items: visible.filter(isPiano) },
      ].filter((section) => section.items.length > 0)
    : [{ items: visible }];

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
        sections.map((section) => (
          <section key={section.heading ?? "repertoire"}>
            {section.heading && (
              <h2 className="mt-4 border-b pb-2 text-xs tracking-wide text-muted-foreground uppercase">
                {section.heading}
              </h2>
            )}
            <ul className={cn(!compact && "grid gap-x-10 md:grid-cols-2")}>
              {section.items.map((item) => {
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
                          {isPiano(item) && (
                            <span className="ml-2 inline-block rounded-sm border px-1 align-[2px] font-mono text-[10px] leading-4 font-normal tracking-wide text-muted-foreground uppercase">
                              {t("piano")}
                            </span>
                          )}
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
          </section>
        ))
      )}
    </div>
  );
}
