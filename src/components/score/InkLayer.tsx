"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { InkStroke, InkTool } from "@/lib/annotations/types";
import { cn } from "@/lib/utils";
import { measureAt, type ScoreLayout } from "./layout";

type Point = [number, number];

const MIN_STEP_PX = 1.5;

function toPath(points: Point[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M${first[0].toFixed(1)} ${first[1].toFixed(1)}` + rest.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join("");
}

function strokeWidth(tool: InkTool, staffHeight: number) {
  return tool === "highlighter" ? Math.max(8, staffHeight * 0.32) : Math.max(1.4, staffHeight * 0.035);
}

/**
 * Freehand pencil / highlighter over the score. Strokes are stored relative to the
 * staff of the measure they start in, so they follow the music when it re-flows.
 * Once a stylus has been used, finger touches no longer draw (palm rejection).
 */
export function InkLayer({
  layout,
  strokes,
  tool,
  onAdd,
  onErase,
  newId,
}: {
  layout: ScoreLayout;
  strokes: InkStroke[];
  tool: InkTool | "eraser" | null;
  onAdd: (stroke: InkStroke) => void;
  onErase: (id: string) => void;
  newId: () => string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const penSeen = useRef(false);
  const [draft, setDraft] = useState<{ tool: InkTool; measureId: string; points: Point[] } | null>(null);
  const drawing = tool === "pencil" || tool === "highlighter";

  const local = (e: PointerEvent): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if (!drawing) return;
    if (e.pointerType === "pen") penSeen.current = true;
    if (e.pointerType === "touch" && penSeen.current) return;
    const [x, y] = local(e);
    const measureId = measureAt(layout, x, y);
    if (!measureId) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft({ tool, measureId, points: [[x, y]] });
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!draft) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const r = svgRef.current!.getBoundingClientRect();
    setDraft((d) => {
      if (!d) return d;
      const points = [...d.points];
      for (const ev of events) {
        const p: Point = [ev.clientX - r.left, ev.clientY - r.top];
        const last = points[points.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= MIN_STEP_PX) points.push(p);
      }
      return { ...d, points };
    });
  }

  function finish() {
    if (!draft) return;
    const staff = layout.staves.get(draft.measureId);
    if (staff && draft.points.length >= 2) {
      onAdd({
        id: newId(),
        tool: draft.tool,
        measureId: draft.measureId,
        points: draft.points.map(([x, y]) => [(x - staff.x) / staff.w, (y - staff.y) / staff.h]),
      });
    }
    setDraft(null);
  }

  return (
    <svg
      ref={svgRef}
      className={cn("absolute inset-0 h-full w-full", drawing ? "cursor-crosshair touch-none" : "pointer-events-none")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={() => setDraft(null)}
      aria-hidden="true"
    >
      {strokes.map((s) => {
        const staff = layout.staves.get(s.measureId);
        if (!staff) return null;
        const points = s.points.map(([x, y]) => [staff.x + x * staff.w, staff.y + y * staff.h] as Point);
        return (
          <path
            key={s.id}
            d={toPath(points)}
            className={cn(
              "fill-none [stroke-linecap:round] [stroke-linejoin:round]",
              s.tool === "highlighter" ? "stroke-highlight" : "stroke-annotation",
              tool === "eraser" && "[pointer-events:stroke] cursor-pointer hover:opacity-40"
            )}
            style={{ strokeWidth: strokeWidth(s.tool, staff.h) }}
            onPointerDown={tool === "eraser" ? () => onErase(s.id) : undefined}
            onPointerEnter={tool === "eraser" ? (e) => e.buttons === 1 && onErase(s.id) : undefined}
          />
        );
      })}
      {draft && (
        <path
          d={toPath(draft.points)}
          className={cn(
            "fill-none [stroke-linecap:round] [stroke-linejoin:round]",
            draft.tool === "highlighter" ? "stroke-highlight" : "stroke-annotation"
          )}
          style={{ strokeWidth: strokeWidth(draft.tool, layout.staves.get(draft.measureId)?.h ?? 40) }}
        />
      )}
    </svg>
  );
}
