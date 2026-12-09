"use client";

import { useEffect, useState } from "react";
import { CloudOff, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/layout/Page";
import type { JournalDoc } from "@/lib/journal/types";
import { ProgressDashboard } from "./ProgressDashboard";
import { RoutinePanel } from "./RoutinePanel";
import { IconTile, type Change } from "./parts";

/** Loads the practice journal and keeps it in step with the server; the layout lives in ProgressDashboard. */
export function ProgressBoard() {
  const t = useTranslations("Progress");

  const [doc, setDoc] = useState<JournalDoc | null>(null);
  /** Start of today, read once the page is in the browser so server and client agree. */
  const [today, setToday] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  /** Bumped by "try again" to read the journal once more. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/journal")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("unavailable"))))
      .then((loaded: JournalDoc) => {
        if (cancelled) return;
        const now = new Date();
        setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime());
        setDoc(loaded);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const change: Change = async (c, optimistic) => {
    if (optimistic) setDoc((d) => (d ? optimistic(d) : d));
    try {
      const res = await fetch("/api/journal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
      if (!res.ok) throw new Error("unavailable");
      setDoc((await res.json()) as JournalDoc);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  if (!doc || today == null) {
    if (!failed) {
      return (
        <Panel aria-busy="true" className="min-h-40 items-center justify-center">
          <p role="status" className="text-sm text-muted-foreground motion-safe:animate-pulse">{t("loading")}</p>
        </Panel>
      );
    }
    // Nothing stored can be shown, but the routine needs no storage: keep the page useful.
    return (
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Panel className="md:col-span-2 xl:col-span-1">
          <div className="flex items-start gap-4">
            <IconTile icon={CloudOff} className="size-11" />
            <div className="flex min-w-0 flex-col gap-2">
              <h2 className="font-serif text-2xl leading-tight">{t("unavailableTitle")}</h2>
              <p role="alert" className="text-sm text-destructive">{t("unavailable")}</p>
              <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{t("unavailableHint")}</p>
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
                className="mt-1 flex h-11 w-fit items-center gap-2 rounded-full bg-primary px-5 text-sm text-primary-foreground"
              >
                <RotateCw className="size-4" aria-hidden="true" />
                {t("retry")}
              </button>
            </div>
          </div>
        </Panel>
        <RoutinePanel instrument="violin" />
        <RoutinePanel instrument="piano" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {failed && (
        <p role="alert" className="rounded-md border border-destructive/40 px-4 py-2.5 text-sm text-destructive">
          {t("saveFailed")}
        </p>
      )}
      <ProgressDashboard doc={doc} today={today} change={change} />
    </div>
  );
}
