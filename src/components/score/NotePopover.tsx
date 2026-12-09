"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Box } from "./layout";

const POPOVER_WIDTH = 232;
const VIOLIN_FINGERS = [0, 1, 2, 3, 4];

function position(anchor: Box, containerWidth: number) {
  const left = Math.min(Math.max(anchor.x + anchor.w / 2 - POPOVER_WIDTH / 2, 4), containerWidth - POPOVER_WIDTH - 4);
  return { left, top: anchor.y + anchor.h + 14 };
}

export function FingerPopover({
  anchor,
  containerWidth,
  current,
  fingers = VIOLIN_FINGERS,
  onPick,
  onClose,
}: {
  anchor: Box;
  containerWidth: number;
  current: number | undefined;
  /** The numbers on offer: 0–4 on the violin (0 is the open string), 1–5 on the piano. */
  fingers?: number[];
  onPick: (finger: number | null) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Annotate");
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-label={t("fingerDialog")}
      className="absolute z-20 flex flex-col gap-2 rounded-lg border bg-popover p-2 shadow-lg"
      style={{ ...position(anchor, containerWidth), width: POPOVER_WIDTH }}
      onKeyDown={(e) => {
        if (/^\d$/.test(e.key) && fingers.includes(Number(e.key))) onPick(Number(e.key));
        else if (e.key === "Backspace" || e.key === "Delete") onPick(null);
        else if (e.key === "Escape") onClose();
      }}
    >
      <div className="grid grid-cols-5 gap-1">
        {fingers.map((f, i) => (
          <button
            key={f}
            ref={i === 0 ? firstRef : undefined}
            type="button"
            aria-pressed={current === f}
            aria-label={f === 0 ? t("openString") : t("fingerN", { n: f })}
            onClick={() => onPick(f)}
            className={
              "h-11 rounded-md font-mono text-base transition-colors " +
              (current === f ? "bg-annotation text-sheet" : "hover:bg-accent")
            }
          >
            {f}
          </button>
        ))}
      </div>
      {current != null && (
        <button
          type="button"
          onClick={() => onPick(null)}
          className="h-9 rounded-md text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {t("removeFinger")}
        </button>
      )}
    </div>
  );
}

export function TextPopover({
  anchor,
  containerWidth,
  onSubmit,
  onClose,
}: {
  anchor: Box;
  containerWidth: number;
  onSubmit: (text: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Annotate");
  const [text, setText] = useState("");

  return (
    <form
      aria-label={t("textDialog")}
      className="absolute z-20 flex flex-col gap-2 rounded-lg border bg-popover p-2 shadow-lg"
      style={{ ...position(anchor, containerWidth), width: POPOVER_WIDTH }}
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text.trim());
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) onSubmit(text.trim());
      }}
    >
      <label className="sr-only" htmlFor="margin-note-text">
        {t("textLabel")}
      </label>
      <textarea
        id="margin-note-text"
        autoFocus
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("textPlaceholder")}
        className="resize-none rounded-md border bg-sheet p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="flex justify-end gap-1">
        <button type="button" onClick={onClose} className="h-9 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent">
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={!text.trim()}
          className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
        >
          {t("addNote")}
        </button>
      </div>
    </form>
  );
}
