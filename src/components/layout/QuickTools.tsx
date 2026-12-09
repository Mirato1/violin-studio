"use client";

import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { getServerToolsSounding, getToolsSounding, subscribeToolsSounding } from "@/lib/audio/toolsStatus";
import { cn } from "@/lib/utils";

// The panel imports the audio engine; fetch it only when the popover is first opened.
const QuickToolsPanel = lazy(() => import("./QuickToolsPanel"));

function MetronomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden="true">
      <path d="M6 21 9.5 3h5L18 21z" />
      <path d="m12 16 5-8" />
      <path d="M6.8 17h10.4" />
    </svg>
  );
}

/** Header button + popover with the drone and the metronome; a dot shows when one is sounding. */
export function QuickTools() {
  const t = useTranslations("Tools");
  const sounding = useSyncExternalStore(subscribeToolsSounding, getToolsSounding, getServerToolsSounding);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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

  const label = sounding ? t("quickSounding") : t("quick");

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={cn(
          "relative flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent",
          sounding ? "text-annotation" : "text-foreground"
        )}
      >
        <MetronomeIcon />
        {sounding && <span aria-hidden="true" className="absolute top-2 right-2 size-2 rounded-full bg-annotation" />}
      </button>

      {open && (
        <div role="dialog" aria-label={t("quick")} className="absolute top-full right-0 z-50 mt-2 flex w-72 flex-col gap-3 rounded-lg border bg-popover p-4 shadow-lg">
          <Suspense fallback={<span className="text-sm text-muted-foreground">{t("quickLoading")}</span>}>
            <QuickToolsPanel onNavigate={() => setOpen(false)} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
