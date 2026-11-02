"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Minus, PanelLeft, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LibraryList } from "@/components/library/LibraryList";
import { ImportScoreButton } from "@/components/library/ImportScoreButton";
import { useAnnotations } from "@/hooks/useAnnotations";
import type { AnnotationDoc, NoteMarks } from "@/lib/annotations/types";
import type { LibraryItem, OpenScore } from "@/lib/scores/library";
import {
  addSuggestedFingerings,
  applyNoteMarks,
  extractPart,
  readMetadata,
  readScoreFile,
  stampIds,
  type ScoreMetadata,
} from "@/lib/score/musicxml";
import { keyName } from "@/lib/score/keys";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { AnnotationTray, type Tool } from "./AnnotationTray";
import { InkLayer } from "./InkLayer";
import { MarginNotes } from "./MarginNotes";
import { FingerPopover, TextPopover } from "./NotePopover";
import { ScoreViewer } from "./ScoreViewer";
import { measureLayout, nearestNote, type ScoreLayout } from "./layout";

const MIN_SCALE = 35;
const MAX_SCALE = 90;
const SCALE_STEP = 5;
const DEFAULT_SCALE = 55;

/** Works without crypto.randomUUID, which is missing on plain-http LAN addresses (e.g. a tablet). */
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function loadSource(source: OpenScore["source"]): Promise<string> {
  if (source.kind === "inline") return source.musicxml;
  const res = await fetch(source.url);
  if (!res.ok) throw new Error("not_found");
  return extractPart(await readScoreFile(await res.arrayBuffer()), source.partIndex);
}

function setNoteMarks(doc: AnnotationDoc, noteId: string, patch: Partial<NoteMarks>): AnnotationDoc {
  const next: NoteMarks = { ...doc.notes[noteId], ...patch };
  for (const key of Object.keys(next) as (keyof NoteMarks)[]) if (next[key] == null) delete next[key];
  const notes = { ...doc.notes };
  if (Object.keys(next).length) notes[noteId] = next;
  else delete notes[noteId];
  return { ...doc, notes };
}

/** Mark which engraved fingerings/bowings are suggestions and which are the user's. */
function decorate(container: HTMLElement, suggested: Set<string>, marks: Record<string, NoteMarks>) {
  for (const fing of Array.from(container.querySelectorAll<SVGGElement>("g.fing[data-startid]"))) {
    const noteId = fing.dataset.startid!.replace(/^#/, "");
    fing.classList.toggle("is-user", marks[noteId]?.finger != null);
    fing.classList.toggle("is-suggested", suggested.has(noteId) && marks[noteId]?.finger == null);
  }
  for (const dir of Array.from(container.querySelectorAll<SVGGElement>("g.dir[data-startid]"))) {
    dir.classList.toggle("is-suggested", suggested.has(dir.dataset.startid!.replace(/^#/, "")));
  }
  for (const [noteId, m] of Object.entries(marks)) {
    if (!m.bow) continue;
    container.querySelectorAll(`[id="${noteId}"] g.artic`).forEach((a) => a.classList.add("is-user"));
  }
}

type Popover = { kind: "finger" | "text"; noteId: string } | null;

export function ScoreWorkspace({ score, library }: { score: OpenScore; library: LibraryItem[] }) {
  const t = useTranslations("Score");
  const ta = useTranslations("Annotate");
  const tl = useTranslations("Library");
  const locale = useLocale() as Locale;
  const router = useRouter();

  const [loaded, setLoaded] = useState<{ id: string; xml: string; meta: ScoreMetadata } | null>(null);
  const [loadFailed, setLoadFailed] = useState<string | null>(null);
  const [showFingering, setShowFingering] = useState(true);
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteState, setDeleteState] = useState<"idle" | "busy" | "error">("idle");
  const [tool, setTool] = useState<Tool>("select");
  const [popover, setPopover] = useState<Popover>(null);
  const [layout, setLayout] = useState<(ScoreLayout & { width: number }) | null>(null);

  const annotations = useAnnotations(score.id);
  const { doc, update, undo, redo } = annotations;

  useEffect(() => {
    let cancelled = false;
    loadSource(score.source).then(
      (raw) => {
        if (cancelled) return;
        const xml = stampIds(raw);
        setLoaded({ id: score.id, xml, meta: readMetadata(xml) });
      },
      () => !cancelled && setLoadFailed(score.id)
    );
    return () => {
      cancelled = true;
    };
  }, [score.id, score.source]);

  const current = loaded?.id === score.id ? loaded : null;
  const failed = loadFailed === score.id;

  const engraving = useMemo(() => {
    if (!current) return null;
    try {
      const marked = applyNoteMarks(current.xml, doc.notes);
      if (!showFingering) return { xml: marked, suggested: new Set<string>() };
      const result = addSuggestedFingerings(marked, {
        position: (position) => t("position", { position }),
      });
      return { xml: result.xml, suggested: new Set(result.suggested) };
    } catch {
      return { xml: current.xml, suggested: new Set<string>() };
    }
  }, [current, doc.notes, showFingering, t]);

  // Latest values for the post-render callback, which must stay stable.
  const decorationRef = useRef({ suggested: new Set<string>(), marks: doc.notes });
  useEffect(() => {
    decorationRef.current = { suggested: engraving?.suggested ?? new Set(), marks: doc.notes };
  }, [engraving, doc.notes]);

  const onRendered = useCallback((container: HTMLDivElement) => {
    const { suggested, marks } = decorationRef.current;
    decorate(container, suggested, marks);
    setLayout({ ...measureLayout(container), width: container.clientWidth });
  }, []);

  // Undo / redo / escape, unless the user is typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "Escape") {
        setPopover(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const pickingNotes = tool === "finger" || tool === "bow" || tool === "text";

  function onScoreClick(e: MouseEvent<HTMLDivElement>) {
    if (!pickingNotes || !layout) return;
    if ((e.target as HTMLElement).closest("[role='dialog'], form")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const noteId = nearestNote(layout, e.clientX - rect.left, e.clientY - rect.top);
    if (!noteId) {
      setPopover(null);
      return;
    }
    if (tool === "bow") {
      // Cycle: none → down-bow → up-bow → none.
      const bow = doc.notes[noteId]?.bow;
      update((d) => setNoteMarks(d, noteId, { bow: bow == null ? "down" : bow === "down" ? "up" : undefined }));
    } else {
      setPopover({ kind: tool === "finger" ? "finger" : "text", noteId });
    }
  }

  function chooseTool(next: Tool) {
    setTool(next);
    setPopover(null);
  }

  const meta = current?.meta;
  const metaLine = [
    meta?.keyFifths != null ? keyName(meta.keyFifths, meta.mode, locale) : null,
    meta?.time,
    score.level ? tl(`level.${score.level}`) : null,
  ].filter(Boolean);

  async function deleteScore() {
    setDeleteState("busy");
    const res = await fetch(`/api/scores/${score.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setDeleteState("error");
      return;
    }
    router.push("/");
    router.refresh();
  }

  const popoverAnchor = popover && layout?.notes.get(popover.noteId);
  const marginNumbers = new Map(
    [...doc.margin]
      .sort((a, b) => Number(a.noteId.slice(4)) - Number(b.noteId.slice(4)))
      .map((n, i) => [n.id, i + 1])
  );

  return (
    <div className="flex min-h-full">
      {libraryOpen && (
        <aside
          aria-label={tl("title")}
          className="hidden w-[272px] shrink-0 flex-col gap-4 border-r px-5 py-6 lg:flex"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-[26px] leading-none">{tl("title")}</h2>
            <span className="font-mono text-xs text-muted-foreground">
              {tl("count", { count: library.length })}
            </span>
          </div>
          <ImportScoreButton />
          <LibraryList items={library} activeId={score.id} compact />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <section className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b px-4 pt-8 pb-5 sm:px-8">
          <div className="flex min-w-0 flex-col gap-2.5">
            {score.composer && <span className="text-sm text-muted-foreground">{score.composer}</span>}
            <h1 className="font-serif text-4xl leading-[0.95] tracking-tight [overflow-wrap:anywhere] sm:text-6xl">
              {score.title}
            </h1>
          </div>
          {metaLine.length > 0 && (
            <p className="font-mono text-xs tracking-[0.06em] text-muted-foreground uppercase">
              {metaLine.join(" · ")}
            </p>
          )}
        </section>

        <div role="toolbar" className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pt-4 sm:px-8">
          <button
            type="button"
            onClick={() => setLibraryOpen((v) => !v)}
            aria-pressed={libraryOpen}
            aria-label={t("toggleLibrary")}
            title={t("toggleLibrary")}
            className="hidden size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:flex"
          >
            <PanelLeft className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showFingering}
            onClick={() => setShowFingering((v) => !v)}
            className="flex min-h-11 items-center gap-2.5 text-sm"
          >
            <span
              aria-hidden="true"
              className={cn(
                "relative h-6 w-10 rounded-full transition-colors",
                showFingering ? "bg-annotation" : "bg-staff-line/50"
              )}
            >
              <span
                className={cn(
                  "absolute top-[3px] left-0 size-[18px] rounded-full bg-sheet transition-transform duration-150",
                  showFingering ? "translate-x-[19px]" : "translate-x-[3px]"
                )}
              />
            </span>
            {t("fingering")}
          </button>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(MIN_SCALE, s - SCALE_STEP))}
              disabled={scale <= MIN_SCALE}
              aria-label={t("zoomOut")}
              title={t("zoomOut")}
              className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span className="w-12 text-center font-mono text-xs text-muted-foreground">
              {Math.round((scale / DEFAULT_SCALE) * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(MAX_SCALE, s + SCALE_STEP))}
              disabled={scale >= MAX_SCALE}
              aria-label={t("zoomIn")}
              title={t("zoomIn")}
              className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-accent disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>

          {score.origin === "upload" && (
            <div className="ml-auto flex items-center gap-2 text-sm">
              {confirmingDelete ? (
                <>
                  <span>{t("confirmDelete")}</span>
                  <button
                    type="button"
                    onClick={deleteScore}
                    disabled={deleteState === "busy"}
                    className="flex min-h-11 items-center gap-1.5 px-2 text-destructive hover:underline"
                  >
                    {deleteState === "busy" && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                    {t("confirmYes")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingDelete(false);
                      setDeleteState("idle");
                    }}
                    className="min-h-11 px-2 text-muted-foreground hover:text-foreground"
                  >
                    {t("confirmNo")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex min-h-11 items-center gap-1.5 px-2 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" strokeWidth={1.6} aria-hidden="true" />
                  {t("delete")}
                </button>
              )}
              {deleteState === "error" && (
                <span role="alert" className="text-destructive">
                  {t("deleteError")}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-wrap items-start gap-x-8 gap-y-6 px-4 pt-4 pb-10 sm:px-8">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
            <div className="border bg-sheet px-2 py-3 shadow-[0_1px_0_var(--border),0_22px_44px_-30px_oklch(21%_0.012_70/0.28)] sm:px-5 dark:shadow-none">
              {failed ? (
                <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
                  {t("error")}
                </p>
              ) : engraving && annotations.ready ? (
                <div onClick={onScoreClick} className={cn(pickingNotes && "score-pick")}>
                  <ScoreViewer
                    xml={engraving.xml}
                    scale={scale}
                    loadingLabel={t("loading")}
                    errorLabel={t("error")}
                    onRendered={onRendered}
                  >
                    {layout && (
                      <>
                        <InkLayer
                          layout={layout}
                          strokes={doc.ink}
                          tool={tool === "pencil" || tool === "highlighter" || tool === "eraser" ? tool : null}
                          onAdd={(stroke) => update((d) => ({ ...d, ink: [...d.ink, stroke] }))}
                          onErase={(id) => update((d) => ({ ...d, ink: d.ink.filter((s) => s.id !== id) }))}
                          newId={newId}
                        />
                        {doc.margin.map((n) => {
                          const box = layout.notes.get(n.noteId);
                          if (!box) return null;
                          return (
                            <span
                              key={n.id}
                              aria-hidden="true"
                              className="pointer-events-none absolute flex size-[18px] items-center justify-center rounded-full bg-annotation font-mono text-[10px] text-sheet"
                              style={{ left: box.x + box.w - 2, top: box.y - 20 }}
                            >
                              {marginNumbers.get(n.id)}
                            </span>
                          );
                        })}
                        {popoverAnchor && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute rounded-full ring-2 ring-annotation"
                            style={{
                              left: popoverAnchor.x - 5,
                              top: popoverAnchor.y - 5,
                              width: popoverAnchor.w + 10,
                              height: popoverAnchor.h + 10,
                            }}
                          />
                        )}
                        {popover?.kind === "finger" && popoverAnchor && (
                          <FingerPopover
                            key={popover.noteId}
                            anchor={popoverAnchor}
                            containerWidth={layout.width}
                            current={doc.notes[popover.noteId]?.finger}
                            onPick={(finger) => {
                              update((d) => setNoteMarks(d, popover.noteId, { finger: finger ?? undefined }));
                              setPopover(null);
                            }}
                            onClose={() => setPopover(null)}
                          />
                        )}
                        {popover?.kind === "text" && popoverAnchor && (
                          <TextPopover
                            key={popover.noteId}
                            anchor={popoverAnchor}
                            containerWidth={layout.width}
                            onSubmit={(text) => {
                              const measureId = layout.noteMeasure.get(popover.noteId);
                              const measure = (measureId && layout.measureNumbers.get(measureId)) || "";
                              update((d) => ({
                                ...d,
                                margin: [
                                  ...d.margin,
                                  { id: newId(), noteId: popover.noteId, measure, text, createdAt: new Date().toISOString() },
                                ],
                              }));
                              setPopover(null);
                            }}
                            onClose={() => setPopover(null)}
                          />
                        )}
                      </>
                    )}
                  </ScoreViewer>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {t("loading")}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1 text-xs text-muted-foreground">
              {showFingering && <p>{t("fingeringHint")}</p>}
              {meta?.partName && <p>{t("part", { name: meta.partName })}</p>}
              {score.credit && <p>{t("credit", { credit: score.credit })}</p>}
            </div>
          </div>

          <div className="w-full flex-[1_1_240px] xl:max-w-[300px]">
            <MarginNotes
              notes={doc.margin}
              onRemove={(id) => update((d) => ({ ...d, margin: d.margin.filter((n) => n.id !== id) }))}
            />
          </div>
        </div>

        <AnnotationTray
          tool={tool}
          onTool={chooseTool}
          onUndo={undo}
          onRedo={redo}
          canUndo={annotations.canUndo}
          canRedo={annotations.canRedo}
          status={annotations.status}
        />
        <p className="sr-only" aria-live="polite">
          {ta(`hint.${tool}`)}
        </p>
      </div>
    </div>
  );
}
