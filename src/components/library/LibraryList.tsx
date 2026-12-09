"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { composerKey, groupByComposer, isRepertoire, TRADITIONAL, UNKNOWN } from "@/lib/scores/composers";
import type { LibraryItem } from "@/lib/scores/library";
import { cn } from "@/lib/utils";
import { ComposerAvatar } from "./ComposerAvatar";
import { Difficulty } from "./Difficulty";

export type LibraryFilter = "all" | "catalog" | "scales" | "piano" | "upload";
type Filter = LibraryFilter;

const isPiano = (item: LibraryItem) => item.instrument === "piano";

const MATCHES: Record<Filter, (item: LibraryItem) => boolean> = {
  all: () => true,
  // The catalog is the violin repertoire; piano pieces have their own filter.
  catalog: (item) => item.source === "catalog" && isRepertoire(item),
  scales: (item) => item.kind === "scale",
  piano: isPiano,
  upload: (item) => item.source === "upload",
};

/** Columns that fill the width: composer blocks flow down each one, so a whole shelf is visible at once. */
const SHELF = "columns-1 gap-x-10 sm:columns-2 xl:columns-3 2xl:columns-4";

export function LibraryList({
  items,
  activeId,
  compact = false,
  initialFilter = "all",
}: {
  items: LibraryItem[];
  activeId?: string;
  /** The narrow list beside an open score: one column, composers folded. */
  compact?: boolean;
  initialFilter?: LibraryFilter;
}) {
  const t = useTranslations("Library");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  /** Groups the reader opened or closed by hand in the narrow list; the rest follow the default. */
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const q = query.trim().toLocaleLowerCase();
  const visible = items.filter(
    (item) => MATCHES[filter](item) && (!q || `${item.title} ${item.composer}`.toLocaleLowerCase().includes(q))
  );

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: t("all") },
    { value: "catalog", label: t("catalog") },
    { value: "scales", label: t("scales") },
    { value: "piano", label: t("piano") },
    { value: "upload", label: t("mine") },
  ];

  const groups = groupByComposer(visible.filter(isRepertoire), locale);
  // Scales and piano pieces keep their teaching order, in their own sections after the repertoire.
  const extras = [
    { key: "scales", heading: t("scalesHeading"), items: visible.filter((item) => item.kind && !isPiano(item)) },
    { key: "piano", heading: t("pianoHeading"), items: visible.filter(isPiano) },
  ].filter((section) => section.items.length > 0);

  const activeItem = items.find((item) => item.id === activeId);
  const activeGroup = activeItem && isRepertoire(activeItem) ? composerKey(activeItem.composer) : null;
  const groupName = (group: { key: string; name: string }) =>
    group.key === TRADITIONAL ? t("traditional") : group.key === UNKNOWN ? t("unknownComposer") : group.name;
  // On the full page every composer is open. In the narrow list only the current one is, unless searching.
  const isOpen = (key: string) => !compact || !!q || (toggled[key] ?? key === activeGroup);

  /** Level as stars; an imported score has none, so it says where it came from instead. */
  const levelOf = (item: LibraryItem) =>
    item.level ? <Difficulty level={item.level} label={t(`level.${item.level}`)} /> : <span>{t("uploaded")}</span>;

  /** One work: the title, with what tells it apart (level, origin) small on the right. */
  const row = (item: LibraryItem, origin?: string) => {
    const active = item.id === activeId;
    return (
      <li key={item.id} className="break-inside-avoid border-b">
        <Link href={`/scores/${item.id}`} aria-current={active ? "page" : undefined} className="group flex items-baseline gap-3 py-2 text-foreground">
          <span className={cn("min-w-0 flex-1 text-sm leading-snug group-hover:text-annotation", active && "font-semibold text-annotation")}>
            {item.title}
          </span>
          <span className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
            {origin && <span>{origin}</span>}
            {levelOf(item)}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className={cn("flex", compact ? "items-center gap-2" : "flex-wrap items-center gap-x-6 gap-y-2 border-b pb-3")}>
        <label className={cn("flex h-10 items-center gap-2 rounded-md border bg-sheet px-2.5", compact ? "min-w-0 flex-1" : "w-full sm:w-80")}>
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

        {/* Beside a score there is no room for a row of tabs: the same choice as a menu. */}
        {compact && (
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            aria-label={t("filters")}
            className="h-10 max-w-[7.5rem] shrink-0 rounded-md border bg-sheet px-2 text-[13px]"
          >
            {filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        )}

        <div role="group" aria-label={t("filters")} className={cn("flex flex-wrap gap-x-4 text-[13px]", compact && "hidden")}>
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cn(
                "h-9 whitespace-nowrap transition-colors",
                filter === f.value ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          {groups.length > 0 && (
            <div className={cn(!compact && SHELF)}>
              {groups.map((group) => {
                const open = isOpen(group.key);
                const name = groupName(group);
                const heading = (
                  <>
                    <ComposerAvatar groupKey={group.key} name={name} size={compact ? 28 : 40} />
                    <span className={cn("min-w-0 flex-1 font-serif leading-tight", compact ? "text-lg" : "text-[22px]")}>{name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{group.items.length}</span>
                  </>
                );
                return (
                  <section key={group.key} aria-label={name} className={cn(!compact && "mb-7 break-inside-avoid")}>
                    <h2>
                      {compact ? (
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setToggled((prev) => ({ ...prev, [group.key]: !open }))}
                          className="flex min-h-11 w-full items-center gap-2.5 border-b text-left hover:text-annotation"
                        >
                          {heading}
                          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
                        </button>
                      ) : (
                        // On the full page the composer's name opens their page.
                        <Link href={`/composers/${group.key}`} className="flex items-center gap-3 border-b pb-2 hover:text-annotation">
                          {heading}
                        </Link>
                      )}
                    </h2>
                    {open && (
                      <ul>
                        {/* In the narrow list the heading folds the group, so the page gets its own line. */}
                        {compact && (
                          <li className="border-b">
                            <Link href={`/composers/${group.key}`} className="flex py-2 text-xs text-muted-foreground hover:text-annotation">
                              {t("aboutComposer", { name })}
                            </Link>
                          </li>
                        )}
                        {group.items.map((item) =>
                          // Folk tunes keep their origin ("francesa"); elsewhere the heading already names the composer.
                          row(item, group.key === TRADITIONAL ? item.composer.replace(/^tradi[ct]ional\s*/i, "").replace(/\s*\(.*$/, "") : undefined)
                        )}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {extras.map((section) => (
            <section key={section.key}>
              {(filter === "all" || groups.length > 0) && (
                <h2 className="mb-1 border-b pb-2 text-xs tracking-wide text-muted-foreground uppercase">{section.heading}</h2>
              )}
              <ul className={cn(!compact && SHELF)}>{section.items.map((item) => row(item))}</ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
