"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { TimeMapEntry } from "verovio";
import { renderScore } from "@/lib/score/verovio";
import { cn } from "@/lib/utils";

interface Rendered {
  xml: string;
  width: number;
  scale: number;
  pages: string[] | null;
  timemap: TimeMapEntry[];
  failed: boolean;
}

/**
 * Engraves MusicXML with Verovio and re-lays it out when the available width changes.
 * `onRendered` fires after each engraving lands in the DOM (to measure it or decorate it);
 * `children` are drawn on top of the score, in the same coordinate space.
 */
export function ScoreViewer({
  xml,
  scale,
  loadingLabel,
  errorLabel,
  onRendered,
  fit = false,
  className,
  children,
}: {
  xml: string;
  scale: number;
  loadingLabel: string;
  errorLabel: string;
  onRendered?: (container: HTMLDivElement, timemap: TimeMapEntry[]) => void;
  /** Crop the engraving to its content instead of filling the width. */
  fit?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const onRenderedRef = useRef(onRendered);

  useEffect(() => {
    onRenderedRef.current = onRendered;
  }, [onRendered]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width / 16) * 16;
      setWidth((prev) => (Math.abs(prev - next) >= 16 ? next : prev));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    let cancelled = false;
    // Phones get a smaller engraving so a system holds more than one bar.
    const engraveScale = width < 640 ? Math.round(scale * 0.65) : scale;
    renderScore(xml, { width, scale: engraveScale, fit }).then(
      ({ pages, timemap }) => !cancelled && setRendered({ xml, width, scale, pages, timemap, failed: false }),
      () => !cancelled && setRendered({ xml, width, scale, pages: null, timemap: [], failed: true })
    );
    return () => {
      cancelled = true;
    };
  }, [xml, width, scale, fit]);

  const current =
    !!rendered && rendered.xml === xml && rendered.width === width && rendered.scale === scale;
  const pages = rendered?.pages;

  const timemap = rendered?.timemap;
  useEffect(() => {
    if (current && pages && timemap && containerRef.current) onRenderedRef.current?.(containerRef.current, timemap);
  }, [current, pages, timemap]);

  return (
    <div ref={containerRef} className={cn("relative min-h-64 w-full", className)} aria-busy={!current}>
      {rendered?.failed && current ? (
        <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
          {errorLabel}
        </p>
      ) : pages ? (
        <>
          <div
            className="score-pages flex flex-col gap-2 transition-opacity duration-150"
            style={{ opacity: current ? 1 : 0.55 }}
            dangerouslySetInnerHTML={{ __html: pages.join("") }}
          />
          {current && children}
        </>
      ) : null}

      {!current && !pages && (
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          {loadingLabel}
        </div>
      )}
    </div>
  );
}
