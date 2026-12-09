"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { SIGN_GROUPS } from "@/lib/signs/examples";
import { signNoteId, signToMusicXml, type SignExample } from "@/lib/signs/notation";
import { getServerSignPlayback, getSignPlayback, playSign, stopSign, subscribeSigns, type SignPlayback } from "@/lib/signs/player";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { cn } from "@/lib/utils";

/** ScoreViewer engraves at 65% of this in a card-width container: two bars fit on one line of a card in four columns. */
const STAFF_SCALE = 66;

function Sign({ sign, playback }: { sign: SignExample; playback: SignPlayback }) {
  const t = useTranslations("Signs");
  const [engraving, setEngraving] = useState<{ container: HTMLDivElement } | null>(null);
  const on = playback.id === sign.id;
  const activeId = on && playback.note != null ? signNoteId(sign.id, playback.note) : null;
  const title = t(`cards.${sign.id}.title`);

  // The note that is sounding is drawn in the annotation colour.
  useEffect(() => {
    const note = engraving && activeId ? engraving.container.querySelector(`[id="${activeId}"]`) : null;
    note?.classList.add("is-playing");
    return () => note?.classList.remove("is-playing");
  }, [engraving, activeId]);

  return (
    <article className="flex min-w-0 flex-col gap-1.5 rounded-lg border bg-sheet p-4">
      <div className="flex min-h-10 items-center gap-3">
        <h3 className="min-w-0 flex-1 font-serif text-xl leading-tight">{title}</h3>
        {!sign.silent && (
          <button
            type="button"
            aria-pressed={on}
            aria-label={on ? undefined : t("listenTo", { title })}
            onClick={() => (on ? stopSign() : void playSign(sign))}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors",
              on ? "border-annotation text-annotation" : "hover:bg-accent"
            )}
          >
            {on ? <Square className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
            {on ? t("stop") : t("listen")}
          </button>
        )}
      </div>
      <div role="img" aria-label={t("notation", { title })} className="w-full max-w-xl">
        <ScoreViewer
          xml={signToMusicXml(sign)}
          scale={STAFF_SCALE}
          fit
          loadingLabel={t("loading")}
          errorLabel={t("error")}
          onRendered={(container) => setEngraving({ container })}
          className="min-h-28"
        />
      </div>
      <p className="max-w-xl text-[13px] leading-relaxed">{t(`cards.${sign.id}.text`)}</p>
    </article>
  );
}

/** A glossary of the signs on a violin part: what each one looks like, what to do, and how it sounds. */
export function SignsGlossary() {
  const t = useTranslations("Signs");
  const playback = useSyncExternalStore(subscribeSigns, getSignPlayback, getServerSignPlayback);

  // Leaving the page stops whatever is sounding.
  useEffect(() => () => stopSign(), []);

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label={t("jump")} className="-mt-1 flex flex-wrap gap-2">
        {SIGN_GROUPS.map((group) => (
          <a
            key={group.id}
            href={`#signs-${group.id}`}
            className="flex h-10 items-center gap-2 rounded-full border bg-sheet px-3.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            {t(`groups.${group.id}.title`)}
            <span aria-hidden="true" className="font-mono text-xs text-section">
              {group.signs.length}
            </span>
          </a>
        ))}
      </nav>

      {SIGN_GROUPS.map((group) => (
        <section key={group.id} aria-labelledby={`signs-${group.id}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b pb-2">
            <h2 id={`signs-${group.id}`} className="scroll-mt-24 font-serif text-2xl leading-tight">
              {t(`groups.${group.id}.title`)}
            </h2>
            <p className="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">{t(`groups.${group.id}.description`)}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {group.signs.map((sign) => (
              <Sign key={sign.id} sign={sign} playback={playback} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
