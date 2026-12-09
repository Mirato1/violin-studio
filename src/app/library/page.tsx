import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { ImportScoreButton } from "@/components/library/ImportScoreButton";
import { LibraryList } from "@/components/library/LibraryList";
import { isRepertoire } from "@/lib/scores/composers";
import { getLibrary } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Library");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function LibraryPage() {
  const t = await getTranslations("Library");
  const library = await getLibrary((await getLocale()) as Locale);

  return (
    <PageShell section="library">
      <PageHeader
        title={t("title")}
        description={<span className="font-mono text-xs">{t("count", { count: library.filter(isRepertoire).length })}</span>}
      >
        <div className="w-full sm:w-72">
          <ImportScoreButton />
        </div>
      </PageHeader>
      <LibraryList items={library} />
    </PageShell>
  );
}
