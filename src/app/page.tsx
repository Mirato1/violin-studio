import Link from "next/link";
import { ArrowRight, FileMusic } from "lucide-react";
import { getTranslations } from "next-intl/server";

export default async function HomePage() {
  const t = await getTranslations("Home");

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
      <h1 className="font-serif text-5xl leading-none tracking-tight sm:text-6xl">{t("title")}</h1>

      <section className="flex max-w-xl flex-col gap-4 border-t pt-8">
        <FileMusic className="size-6 text-muted-foreground" strokeWidth={1.4} aria-hidden="true" />
        <h2 className="font-serif text-3xl">{t("emptyTitle")}</h2>
        <p className="leading-relaxed text-muted-foreground">{t("emptyBody")}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm">
          <Link
            href="/flashcards"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-annotation hover:underline"
          >
            {t("practiceReading")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/reference"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-annotation hover:underline"
          >
            {t("openReference")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
