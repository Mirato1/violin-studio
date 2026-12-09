"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Play, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { SIGN_GROUPS } from "@/lib/signs/examples";
import { signNoteId, signToMusicXml, type SignExample } from "@/lib/signs/notation";
import { getServerSignPlayback, getSignPlayback, playSign, stopSign, subscribeSigns, type SignPlayback } from "@/lib/signs/player";
import { ScoreViewer } from "@/components/score/ScoreViewer";
import { cn } from "@/lib/utils";

/** Same size as the rhythm examples: ScoreViewer engraves at 65% of this in a card-width container. */
const STAFF_SCALE = 75;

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
    <article className="flex min-w-0 flex-col gap-2 rounded-lg border bg-sheet p-4">
      <h3 className="font-serif text-2xl">{title}</h3>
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
      <p className="max-w-xl text-sm leading-relaxed">{t(`cards.${sign.id}.text`)}</p>
      {!sign.silent && (
        <button
          type="button"
          aria-pressed={on}
          aria-label={on ? undefined : t("listenTo", { title })}
          onClick={() => (on ? stopSign() : void playSign(sign))}
          className={cn(
            "mt-auto flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm whitespace-nowrap transition-colors",
            on ? "border-annotation text-annotation" : "hover:bg-accent"
          )}
        >
          {on ? <Square className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          {on ? t("stop") : t("listen")}
        </button>
      )}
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
    <div className="flex flex-col gap-10">
      {SIGN_GROUPS.map((group) => (
        <section key={group.id} aria-labelledby={`signs-${group.id}`} className="flex flex-col gap-4 border-t pt-6">
          <div className="max-w-2xl">
            <h2 id={`signs-${group.id}`} className="font-serif text-3xl">{t(`groups.${group.id}.title`)}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`groups.${group.id}.description`)}</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {group.signs.map((sign) => (
              <Sign key={sign.id} sign={sign} playback={playback} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
