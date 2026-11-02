"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getMasterVolume,
  getServerMasterVolume,
  setMasterVolume,
  subscribeMasterVolume,
} from "@/lib/audio/master";
import { cn } from "@/lib/utils";

/** Header button + popover with the app-wide volume slider and mute. */
export function VolumeControl() {
  const t = useTranslations("Volume");
  const { level, muted } = useSyncExternalStore(subscribeMasterVolume, getMasterVolume, getServerMasterVolume);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const silent = muted || level <= 0.001;
  const Icon = silent ? VolumeX : level < 0.34 ? Volume : level < 0.67 ? Volume1 : Volume2;
  const percent = Math.round(level * 100);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("label", { percent: silent ? 0 : percent })}
        title={t("label", { percent: silent ? 0 : percent })}
        className={cn(
          "flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent",
          silent ? "text-muted-foreground" : "text-foreground"
        )}
      >
        <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("title")}
          className="absolute top-full right-0 z-50 mt-2 flex w-64 flex-col gap-3 rounded-lg border bg-popover p-4 shadow-lg"
        >
          <div className="flex items-baseline justify-between">
            <span className="text-sm">{t("title")}</span>
            <span className="font-mono text-xs text-muted-foreground">{silent ? t("muted") : `${percent} %`}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMasterVolume({ muted: !muted })}
              aria-pressed={muted}
              aria-label={muted ? t("unmute") : t("mute")}
              title={muted ? t("unmute") : t("mute")}
              className="flex size-11 shrink-0 items-center justify-center rounded-full border hover:bg-accent"
            >
              {muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={percent}
              onChange={(e) => setMasterVolume({ level: Number(e.target.value) / 100, muted: false })}
              aria-label={t("slider")}
              className="h-11 w-full accent-[var(--annotation)]"
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{t("hint")}</p>
        </div>
      )}
    </div>
  );
}
