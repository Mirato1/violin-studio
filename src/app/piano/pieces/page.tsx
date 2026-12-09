import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { LibraryList } from "@/components/library/LibraryList";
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
    <PageShell section="piano">
      <PageHeader title={t("title")} description={t("description")}>
        <PianoTabs />
      </PageHeader>
      <p className="max-w-4xl text-sm leading-relaxed text-muted-foreground">{t("hint")}</p>
      <LibraryList items={pieces} initialFilter="piano" />
    </PageShell>
  );
}
