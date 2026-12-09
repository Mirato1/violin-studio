"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Library, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { composerKey, groupByComposer, TRADITIONAL, UNKNOWN } from "@/lib/scores/composers";
import type { LibraryItem } from "@/lib/scores/library";
import { ComposerAvatar } from "./ComposerAvatar";
import { cn } from "@/lib/utils";

export type LibraryFilter = "all" | "catalog" | "scales" | "piano" | "upload";
type Filter = LibraryFilter;

const isPiano = (item: LibraryItem) => item.instrument === "piano";
/** Pieces to play, as opposed to scales and the piano method: these are grouped by composer. */
const isRepertoire = (item: LibraryItem) => !item.kind && !isPiano(item);

const MATCHES: Record<Filter, (item: LibraryItem) => boolean> = {
  all: () => true,
  // The catalog is the violin repertoire; piano pieces have their own filter.
  catalog: (item) => item.source === "catalog" && isRepertoire(item),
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
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  /** Composer chosen in the index, as a group key. */
  const [composer, setComposer] = useState<string | null>(null);
  /** Groups the reader opened or closed by hand; the rest follow the default. */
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
  const shownGroups = composer ? groups.filter((g) => g.key === composer) : groups;
  // Scales and piano pieces keep their teaching order, in their own sections after the repertoire.
  const extras = [
    { key: "scales", heading: t("scalesHeading"), items: visible.filter((item) => item.kind && !isPiano(item)) },
    { key: "piano", heading: t("pianoHeading"), items: visible.filter(isPiano) },
  ].filter((section) => section.items.length > 0 && !composer);

  // The index only earns its space on the full page, and only when there is more than one composer to pick from.
  const showRail = !compact && groups.length > 1;
  const activeItem = items.find((item) => item.id === activeId);
  const activeGroup = activeItem && isRepertoire(activeItem) ? composerKey(activeItem.composer) : null;
  const groupName = (group: { key: string; name: string }) =>
    group.key === TRADITIONAL ? t("traditional") : group.key === UNKNOWN ? t("unknownComposer") : group.name;
  // In the narrow sidebar only the current composer starts open; a search or a chosen composer opens everything.
  const isOpen = (key: string) => (q || composer ? true : (toggled[key] ?? (!compact || key === activeGroup)));

  const row = (item: LibraryItem, detail: string) => {
    const active = item.id === activeId;
    return (
      <li key={item.id} className="border-b">
        <Link href={`/scores/${item.id}`} aria-current={active ? "page" : undefined} className="group flex gap-2.5 py-3 text-foreground">
          <span aria-hidden="true" className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", active ? "bg-annotation" : "bg-transparent")} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={cn("text-sm group-hover:text-annotation", active ? "font-semibold" : "font-normal", !compact && "text-base")}>
              {item.title}
              {isPiano(item) && (
                <span className="ml-2 inline-block rounded-sm border px-1 align-[2px] font-mono text-[10px] leading-4 font-normal tracking-wide text-muted-foreground uppercase">
                  {t("piano")}
                </span>
              )}
            </span>
            <span className="text-xs text-muted-foreground">{detail}</span>
          </span>
        </Link>
      </li>
    );
  };
  const levelOf = (item: LibraryItem) => (item.level ? t(`level.${item.level}`) : t("uploaded"));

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
            onClick={() => {
              setFilter(f.value);
              setComposer(null);
            }}
            className={cn(
              "h-9 whitespace-nowrap transition-colors",
              filter === f.value ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className={cn(showRail && "flex flex-col gap-4 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10")}>
        {/* Composer index: a column of portraits beside the list (a strip above it on narrow screens). */}
        {showRail && (
          <nav
            aria-label={t("composers")}
            className="flex gap-1 overflow-x-auto pb-1 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:flex-col lg:gap-0 lg:overflow-x-visible lg:overflow-y-auto lg:pb-0"
          >
            {[{ key: null, name: t("allComposers"), count: groups.reduce((sum, g) => sum + g.items.length, 0) }, ...groups.map((g) => ({ key: g.key, name: groupName(g), count: g.items.length }))].map(
              (entry) => {
                const on = composer === entry.key;
                return (
                  <button
                    key={entry.key ?? "all"}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setComposer(entry.key)}
                    className={cn(
                      "flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center transition-colors lg:w-full lg:flex-row lg:gap-3 lg:px-2 lg:py-1.5 lg:text-left",
                      on ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {entry.key ? (
                      <ComposerAvatar groupKey={entry.key} name={entry.name} size={40} className={cn(on && "border-annotation")} />
                    ) : (
                      <span aria-hidden="true" className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border", on && "border-annotation")}>
                        <Library className="size-[18px]" strokeWidth={1.6} />
                      </span>
                    )}
                    <span className="line-clamp-2 min-w-0 flex-1 text-[11px] leading-tight lg:text-sm">{entry.name}</span>
                    <span className="hidden font-mono text-[11px] text-muted-foreground lg:inline">{entry.count}</span>
                  </button>
                );
              }
            )}
          </nav>
        )}

        <div className="flex min-w-0 flex-col gap-3.5">
      {visible.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          {shownGroups.map((group) => {
            const open = isOpen(group.key);
            const name = groupName(group);
            return (
              <section key={group.key} aria-label={name}>
                <h2>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setToggled((prev) => ({ ...prev, [group.key]: !open }))}
                    className={cn("flex w-full items-center gap-3 border-b text-left hover:text-annotation", compact ? "min-h-11" : "min-h-16")}
                  >
                    <ComposerAvatar groupKey={group.key} name={name} size={compact ? 28 : 44} />
                    <span className={cn("font-serif leading-tight", compact ? "text-lg" : "text-2xl")}>{name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{group.items.length}</span>
                    <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
                  </button>
                </h2>
                {open && (
                  <ul className={cn(!compact && "grid gap-x-10 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2")}>
                    {group.items.map((item) =>
                      // Folk tunes keep their origin ("Tradicional francesa"); elsewhere the heading already names the composer.
                      row(item, [group.key === TRADITIONAL && item.composer !== name ? item.composer : null, levelOf(item)].filter(Boolean).join(" · "))
                    )}
                  </ul>
                )}
              </section>
            );
          })}

          {extras.map((section) => (
            <section key={section.key}>
              {(filter === "all" || shownGroups.length > 0) && (
                <h2 className="mt-4 border-b pb-2 text-xs tracking-wide text-muted-foreground uppercase">{section.heading}</h2>
              )}
              <ul className={cn(!compact && "grid gap-x-10 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2")}>
                {section.items.map((item) => row(item, [item.composer, levelOf(item)].filter(Boolean).join(" · ")))}
              </ul>
            </section>
          ))}
        </>
      )}
        </div>
      </div>
    </div>
  );
}
