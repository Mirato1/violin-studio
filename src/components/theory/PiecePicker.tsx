"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Level } from "@/data/catalog";
import { cn } from "@/lib/utils";

export interface TheoryPiece {
  id: string;
  title: string;
  composer: string;
  group: "themes" | "works" | "mine";
  level?: Level;
  /** Key and time, when known without loading the score (e.g. "Re mayor · 4/4"). */
  summary?: string;
}

type Filter = "all" | TheoryPiece["group"];

/** The current piece as a card; opens a searchable, grouped list of every piece. */
export function PiecePicker({
  pieces,
  value,
  onChange,
}: {
  pieces: TheoryPiece[];
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useTranslations("Theory");
  const tl = useTranslations("Library");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const current = pieces.find((p) => p.id === value) ?? null;
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return pieces.filter(
      (p) => (filter === "all" || p.group === filter) && (!q || `${p.title} ${p.composer}`.toLocaleLowerCase().includes(q))
    );
  }, [pieces, query, filter]);

  const groups = (["themes", "works", "mine"] as const)
    .map((g) => ({ g, items: visible.filter((p) => p.group === g) }))
    .filter((x) => x.items.length);
  const filters = (["all", "themes", "works", "mine"] as const).filter(
    (f) => f === "all" || pieces.some((p) => p.group === f)
  );

  const meta = (p: TheoryPiece) =>
    [p.composer, p.level ? tl(`level.${p.level}`) : p.group === "mine" ? tl("uploaded") : null, p.summary]
      .filter(Boolean)
      .join(" · ");

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="group flex w-full items-start gap-3 rounded-md border bg-background p-3 text-left transition-colors hover:border-annotation"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[11px] tracking-wide text-muted-foreground uppercase">
              {current ? t(`groups.${current.group}`) : t("piece")}
            </span>
            <span className="text-base leading-snug">{current?.title ?? t("choosePiece")}</span>
            {current && <span className="text-xs text-muted-foreground">{meta(current)}</span>}
          </span>
          <ChevronsUpDown className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-annotation" aria-hidden="true" />
          <span className="sr-only">{t("changePiece")}</span>
        </button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[85vh] flex-col gap-4 bg-sheet sm:max-w-2xl xl:max-w-5xl">
        <div>
          <DialogTitle className="font-serif text-3xl font-normal">{t("choosePiece")}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">{t("choosePieceHint")}</DialogDescription>
        </div>

        <label className="flex h-10 items-center gap-2 rounded-md border bg-background px-2.5">
          <Search className="size-[15px] shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">{tl("searchLabel")}</span>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tl("search")}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>

        <div role="group" aria-label={tl("filters")} className="flex flex-wrap gap-x-4 border-b text-[13px]">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "h-9 whitespace-nowrap transition-colors",
                filter === f ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f === "all" ? tl("all") : t(`groups.${f}`)}
            </button>
          ))}
        </div>

        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          {groups.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{tl("empty")}</p>
          ) : (
            groups.map(({ g, items }) => (
              <section key={g} className="mb-4">
                <h3 className="mb-1 text-xs text-muted-foreground">{t(`groups.${g}`)}</h3>
                <ul className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((p) => {
                    const active = p.id === value;
                    return (
                      <li key={p.id} className="border-b">
                        <button
                          type="button"
                          aria-current={active ? "true" : undefined}
                          onClick={() => choose(p.id)}
                          className="group flex w-full gap-2.5 py-3 text-left"
                        >
                          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center text-annotation">
                            {active && <Check className="size-4" aria-hidden="true" />}
                          </span>
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className={cn("text-sm group-hover:text-annotation", active && "font-semibold")}>{p.title}</span>
                            <span className="text-xs text-muted-foreground">{meta(p)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
