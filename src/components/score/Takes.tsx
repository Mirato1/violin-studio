"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { AudioLines, Circle, LoaderCircle, Square, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRecorder, type RecordedTake } from "@/hooks/useRecorder";
import { MAX_TAKE_SECONDS, type Take } from "@/lib/recordings/types";
import { cn } from "@/lib/utils";
import { chip } from "./PracticeControls";

const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A take that has not reached the server (yet). */
interface Pending {
  key: number;
  take: RecordedTake;
  bpm: number;
  failed: boolean;
}

/**
 * MediaRecorder writes WebM without a duration, so the browser shows no length and cannot seek
 * until it has seen the end of the file. Jumping far ahead once makes it find the end;
 * then it goes back to the start and carries on playing if that is what was asked.
 */
function findDuration(e: SyntheticEvent<HTMLAudioElement>) {
  const audio = e.currentTarget;
  if (Number.isFinite(audio.duration)) return;
  const wasPlaying = !audio.paused;
  const back = () => {
    audio.currentTime = 0;
    if (wasPlaying) void audio.play().catch(() => {});
  };
  audio.addEventListener("timeupdate", back, { once: true });
  audio.currentTime = 1e7;
}

/**
 * Record yourself and listen back: a Record control and the list of takes of this score.
 * Render it with `key={scoreId}` so each score starts with its own list.
 */
export function Takes({ scoreId, bpm }: { scoreId: string; bpm: number }) {
  const t = useTranslations("Takes");
  const locale = useLocale();
  const [takes, setTakes] = useState<Take[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const listRef = useRef<HTMLUListElement | null>(null);
  const nextKey = useRef(0);
  const tempo = useRef(bpm);
  useEffect(() => {
    tempo.current = bpm;
  });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/recordings?scoreId=${encodeURIComponent(scoreId)}`)
      .then((res) => (res.ok ? (res.json() as Promise<Take[]>) : Promise.reject(new Error("load"))))
      .then(
        (list) => {
          if (cancelled) return;
          // Keep a take saved while the list was on its way.
          setTakes((current) => [...current.filter((c) => !list.some((l) => l.id === c.id)), ...list]);
        },
        () => !cancelled && setLoadFailed(true)
      );
    return () => {
      cancelled = true;
    };
  }, [scoreId]);

  async function upload(item: Pending) {
    setPending((list) => [...list.filter((p) => p.key !== item.key), { ...item, failed: false }]);
    const query = new URLSearchParams({ scoreId, seconds: item.take.seconds.toFixed(1), bpm: String(item.bpm) });
    const res = await fetch(`/api/recordings?${query}`, {
      method: "POST",
      headers: { "Content-Type": item.take.mime },
      body: item.take.blob,
    }).catch(() => null);
    if (!res?.ok) {
      setPending((list) => list.map((p) => (p.key === item.key ? { ...p, failed: true } : p)));
      setOpen(true);
      return;
    }
    const saved = (await res.json()) as Take;
    setPending((list) => list.filter((p) => p.key !== item.key));
    setTakes((list) => [saved, ...list]);
  }

  const recorder = useRecorder({
    maxSeconds: MAX_TAKE_SECONDS,
    onTake: (take) => void upload({ key: nextKey.current++, take, bpm: tempo.current, failed: false }),
  });

  async function remove(id: string) {
    const res = await fetch(`/api/recordings/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setDeleteFailed(true);
      return;
    }
    setConfirming(null);
    setTakes((list) => list.filter((take) => take.id !== id));
  }

  /** One take sounding at a time, so comparing two is a matter of pressing play on the other. */
  function pauseOthers(e: SyntheticEvent<HTMLAudioElement>) {
    listRef.current?.querySelectorAll("audio").forEach((audio) => {
      if (audio !== e.currentTarget) audio.pause();
    });
  }

  const when = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const saving = pending.some((p) => !p.failed);
  const failed = pending.filter((p) => p.failed);

  return (
    <div className="flex items-center gap-1.5 border-l pl-4">
      <button
        type="button"
        aria-pressed={recorder.recording}
        onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}
        title={recorder.recording ? t("stop") : t("recordHint", { minutes: MAX_TAKE_SECONDS / 60 })}
        className={cn(chip(false), recorder.recording && "border-destructive text-destructive hover:bg-transparent")}
      >
        {recorder.recording ? (
          <>
            <Square className="size-3.5" fill="currentColor" aria-hidden="true" />
            <span className="sr-only">{t("stop")}</span>
            <span role="timer" aria-label={t("recording")} className="min-w-9 font-mono text-xs">
              {clock(recorder.elapsed)}
            </span>
          </>
        ) : (
          <>
            <Circle className="size-3.5 text-destructive" fill="currentColor" aria-hidden="true" />
            {t("record")}
          </>
        )}
      </button>

      <button
        type="button"
        aria-expanded={open}
        aria-label={t("title")}
        onClick={() => {
          setOpen((v) => !v);
          setConfirming(null);
          setDeleteFailed(false);
        }}
        className={chip(open)}
      >
        {saving ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <AudioLines className="size-4" aria-hidden="true" />
        )}
        {t("takes")}
        {takes.length > 0 && <span className="font-mono text-xs">{takes.length}</span>}
      </button>

      {recorder.error && (
        <span role="alert" className="max-w-56 text-xs text-destructive">
          {t(`micError.${recorder.error}`)}
        </span>
      )}

      {open && (
        // No positioned ancestor up to the practice ledge, so this sits just above it.
        <div
          role="dialog"
          aria-label={t("title")}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="absolute right-2 bottom-full z-20 mb-2 flex max-h-[min(26rem,60vh)] w-[min(24rem,calc(100%-1rem))] flex-col rounded-lg border bg-tray shadow-lg sm:right-6"
        >
          <div className="flex items-center justify-between gap-3 border-b py-1 pr-1 pl-4">
            <h3 className="font-serif text-lg leading-none">{t("title")}</h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              title={t("close")}
              className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto px-4 py-3">
            {failed.map((item) => (
              <div key={item.key} role="alert" className="flex flex-wrap items-center gap-x-3 text-xs text-destructive">
                <span>{t("uploadError", { duration: clock(item.take.seconds) })}</span>
                <button type="button" onClick={() => void upload(item)} className="min-h-9 underline">
                  {t("retry")}
                </button>
                <button
                  type="button"
                  onClick={() => setPending((list) => list.filter((p) => p.key !== item.key))}
                  className="min-h-9 text-muted-foreground hover:text-foreground"
                >
                  {t("discard")}
                </button>
              </div>
            ))}
            {saving && <p className="text-xs text-muted-foreground">{t("saving")}</p>}
            {loadFailed && (
              <p role="alert" className="text-xs text-destructive">
                {t("loadError")}
              </p>
            )}
            {takes.length === 0 && !loadFailed && !saving && (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            )}
            {takes.length > 1 && <p className="text-xs text-muted-foreground">{t("compareHint")}</p>}

            <ul ref={listRef} className="flex flex-col gap-3">
              {takes.map((take, i) => (
                <li key={take.id} className="flex flex-col gap-1">
                  <div className="flex min-h-9 items-center gap-x-2 font-mono text-xs">
                    {confirming === take.id ? (
                      <>
                        <span className="font-sans">{t("confirmDelete")}</span>
                        <button
                          type="button"
                          onClick={() => void remove(take.id)}
                          className="min-h-9 px-1 font-sans text-destructive hover:underline"
                        >
                          {t("confirmYes")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirming(null);
                            setDeleteFailed(false);
                          }}
                          className="min-h-9 px-1 font-sans text-muted-foreground hover:text-foreground"
                        >
                          {t("confirmNo")}
                        </button>
                        {deleteFailed && (
                          <span role="alert" className="font-sans text-destructive">
                            {t("deleteError")}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <time dateTime={take.createdAt}>{when.format(new Date(take.createdAt))}</time>
                        <span className="text-muted-foreground">
                          {clock(take.seconds)}
                          {take.bpm != null && ` · ♩ = ${take.bpm}`}
                        </span>
                        {i === 0 && takes.length > 1 && (
                          <span className="rounded-full border border-annotation px-1.5 font-sans text-[11px] text-annotation">
                            {t("latest")}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setConfirming(take.id);
                            setDeleteFailed(false);
                          }}
                          aria-label={t("delete")}
                          title={t("delete")}
                          className="ml-auto flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-destructive"
                        >
                          <Trash2 className="size-4" strokeWidth={1.6} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                  <audio
                    controls
                    preload="none"
                    src={`/api/recordings/${take.id}`}
                    onLoadedMetadata={findDuration}
                    onPlay={pauseOthers}
                    className="h-9 w-full"
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
