import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PianoTabs } from "@/components/piano/PianoTabs";
import { getLibrary } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PianoPieces");
  return { title: `${t("title")} · Violin Studio` };
}

/** The piano pieces of the library, in the order they are meant to be learned. */
export default async function PianoPiecesPage() {
  const t = await getTranslations("PianoPieces");
  const pieces = (await getLibrary((await getLocale()) as Locale)).filter((item) => item.instrument === "piano");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
        <p className="mt-2 text-sm leading-relaxed">{t("hint")}</p>
      </div>
      <PianoTabs />
      {/* Columns, not a grid: the numbers run down each column, in learning order. */}
      <ol className="gap-x-10 md:columns-2">
        {pieces.map((piece, i) => (
          <li key={piece.id} className="break-inside-avoid border-b">
            <Link href={`/scores/${piece.id}`} className="group flex min-h-14 items-baseline gap-3 py-3">
              <span aria-hidden="true" className="w-5 shrink-0 text-right font-mono text-xs text-muted-foreground">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="group-hover:text-annotation">{piece.title}</span>
                {piece.composer && <span className="text-xs text-muted-foreground">{piece.composer}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
