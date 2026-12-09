import { getLocale, getTranslations } from "next-intl/server";
import { ImportScoreButton } from "@/components/library/ImportScoreButton";
import { LibraryList } from "@/components/library/LibraryList";
import { getLibrary } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

export default async function LibraryPage() {
  const t = await getTranslations("Library");
  const library = await getLibrary((await getLocale()) as Locale);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="flex items-baseline gap-4">
          <h1 className="font-serif text-5xl leading-none tracking-tight sm:text-6xl">{t("title")}</h1>
          <span className="font-mono text-xs text-muted-foreground">
            {t("count", { count: library.filter((item) => !item.kind).length })}
          </span>
        </div>
        <div className="w-full sm:w-72">
          <ImportScoreButton />
        </div>
      </div>
      <LibraryList items={library} />
    </div>
  );
}
