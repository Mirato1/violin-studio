"use client";

import { PanelRightClose, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MarginNote } from "@/lib/annotations/types";

const noteOrder = (id: string) => Number(id.slice(4)) || 0;

export function MarginNotes({
  notes,
  onRemove,
  onClose,
}: {
  notes: MarginNote[];
  onRemove: (id: string) => void;
  /** Hide the panel; the score then takes the whole width. */
  onClose?: () => void;
}) {
  const t = useTranslations("Annotate");
  const sorted = [...notes].sort((a, b) => noteOrder(a.noteId) - noteOrder(b.noteId));

  return (
    <aside aria-label={t("margin")} className="flex flex-col">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="font-serif text-2xl leading-none">{t("margin")}</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("marginToggle")}
            title={t("marginToggle")}
            className="-mr-2 flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <PanelRightClose className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>
      {sorted.length === 0 ? (
        <p className="border-t py-3 text-sm leading-relaxed text-muted-foreground">{t("marginEmpty")}</p>
      ) : (
        <ol>
          {sorted.map((n, i) => (
            <li key={n.id} className="group flex gap-3 border-t py-3">
              <span className="w-12 shrink-0 pt-0.5 font-mono text-xs text-annotation">
                <span className="sr-only">{i + 1}. </span>
                {n.measure ? t("bar", { n: n.measure }) : `#${i + 1}`}
              </span>
              <p className="min-w-0 flex-1 text-sm leading-relaxed whitespace-pre-line">{n.text}</p>
              <button
                type="button"
                onClick={() => onRemove(n.id)}
                aria-label={t("removeNote")}
                title={t("removeNote")}
                className="-mt-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
