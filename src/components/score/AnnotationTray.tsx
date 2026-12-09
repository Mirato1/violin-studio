"use client";

import type { ReactNode } from "react";
import { Check, CloudOff, Eraser, Highlighter, LoaderCircle, MousePointer2, Pencil, Redo2, Type, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SaveStatus } from "@/hooks/useAnnotations";
import { cn } from "@/lib/utils";

export type Tool = "select" | "pencil" | "highlighter" | "finger" | "bow" | "text" | "eraser";

const iconClass = "size-5";

function FingerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={iconClass} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M10.5 9.5 12.5 8v8" />
    </svg>
  );
}

function BowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={iconClass} aria-hidden="true">
      <path d="M6 19V6h12v13" />
      <path d="M6 6h12" strokeWidth={3} />
    </svg>
  );
}

const TOOLS: { id: Tool; icon: ReactNode }[] = [
  { id: "select", icon: <MousePointer2 className={iconClass} strokeWidth={1.6} aria-hidden="true" /> },
  { id: "pencil", icon: <Pencil className={iconClass} strokeWidth={1.6} aria-hidden="true" /> },
  { id: "highlighter", icon: <Highlighter className={iconClass} strokeWidth={1.6} aria-hidden="true" /> },
  { id: "finger", icon: <FingerIcon /> },
  { id: "bow", icon: <BowIcon /> },
  { id: "text", icon: <Type className={iconClass} strokeWidth={1.6} aria-hidden="true" /> },
  { id: "eraser", icon: <Eraser className={iconClass} strokeWidth={1.6} aria-hidden="true" /> },
];

/** Annotation tools, undo/redo and save state (lives in the music-stand ledge). */
export function AnnotationTray({
  tool,
  onTool,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  status,
  bowing = true,
}: {
  tool: Tool;
  onTool: (tool: Tool) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  status: SaveStatus;
  /** Bow marks only make sense on a bowed instrument. */
  bowing?: boolean;
}) {
  const t = useTranslations("Annotate");

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
      <div role="toolbar" aria-label={t("tools")} className="flex flex-wrap items-center gap-0.5">
        {TOOLS.filter(({ id }) => bowing || id !== "bow").map(({ id, icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tool === id}
            onClick={() => onTool(id)}
            className={cn(
              "flex h-14 min-w-14 flex-col items-center justify-center gap-0.5 rounded-md px-1.5 text-[11px] transition-colors",
              tool === id ? "bg-annotation-soft font-semibold text-annotation" : "text-foreground hover:bg-accent"
            )}
          >
            {icon}
            {t(`tool.${id}`)}
          </button>
        ))}
        <span aria-hidden="true" className="mx-1.5 h-7 w-px bg-border" />
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label={t("undo")}
          title={t("undo")}
          className="flex size-11 items-center justify-center rounded-md hover:bg-accent disabled:opacity-35"
        >
          <Undo2 className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label={t("redo")}
          title={t("redo")}
          className="flex size-11 items-center justify-center rounded-md hover:bg-accent disabled:opacity-35"
        >
          <Redo2 className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      <p className="ml-auto hidden text-xs text-muted-foreground md:block">{t(`hint.${tool}`)}</p>

      <p role="status" className="flex min-w-24 items-center justify-end gap-1.5 text-xs text-muted-foreground">
        {status === "saving" && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
        {status === "saved" && <Check className="size-3.5" aria-hidden="true" />}
        {status === "error" && <CloudOff className="size-3.5 text-destructive" aria-hidden="true" />}
        {status !== "idle" && t(`status.${status}`)}
      </p>
    </div>
  );
}
