"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Minus, PanelLeft, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LibraryList } from "@/components/library/LibraryList";
import { ImportScoreButton } from "@/components/library/ImportScoreButton";
import type { LibraryItem, OpenScore } from "@/lib/scores/library";
import {
  addSuggestedFingerings,
  extractPart,
  readMetadata,
  readScoreFile,
  type ScoreMetadata,
} from "@/lib/score/musicxml";
import { keyName } from "@/lib/score/keys";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { ScoreViewer } from "./ScoreViewer";

const MIN_SCALE = 35;
const MAX_SCALE = 90;
const SCALE_STEP = 5;
const DEFAULT_SCALE = 55;

async function loadSource(source: OpenScore["source"]): Promise<string> {
  if (source.kind === "inline") return source.musicxml;
  const res = await fetch(source.url);
  if (!res.ok) throw new Error("not_found");
  return extractPart(await readScoreFile(await res.arrayBuffer()), source.partIndex);
}

export function ScoreWorkspace({ score, library }: { score: OpenScore; library: LibraryItem[] }) {
  const t = useTranslations("Score");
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

  useEffect(() => {
    let cancelled = false;
    loadSource(score.source).then(
      (xml) => !cancelled && setLoaded({ id: score.id, xml, meta: readMetadata(xml) }),
      () => !cancelled && setLoadFailed(score.id)
    );
    return () => {
      cancelled = true;
    };
  }, [score.id, score.source]);

  const current = loaded?.id === score.id ? loaded : null;
  const failed = loadFailed === score.id;

  const displayXml = useMemo(() => {
    if (!current) return null;
    if (!showFingering) return current.xml;
    try {
      return addSuggestedFingerings(current.xml, {
        position: (position) => t("position", { position }),
      });
    } catch {
      return current.xml;
    }
  }, [current, showFingering, t]);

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

        <div className="flex flex-col gap-3 px-4 pt-4 pb-10 sm:px-8">
          <div className="border bg-sheet px-2 py-3 shadow-[0_1px_0_var(--border),0_22px_44px_-30px_oklch(21%_0.012_70/0.28)] sm:px-5 dark:shadow-none">
            {failed ? (
              <p role="alert" className="py-16 text-center text-sm text-muted-foreground">
                {t("error")}
              </p>
            ) : displayXml ? (
              <ScoreViewer
                xml={displayXml}
                scale={scale}
                loadingLabel={t("loading")}
                errorLabel={t("error")}
              />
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
      </div>
    </div>
  );
}
