import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { HomeBoard } from "@/components/home/HomeBoard";
import { PageShell, type Section } from "@/components/layout/Page";
import { groupByComposer, isRepertoire } from "@/lib/scores/composers";
import { getLibrary } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

/** The rest of the app, as a table of contents. Each entry wears the hue of the area it opens. */
const INDEX: { href: string; section: Section; key: string }[] = [
  { href: "/library", section: "library", key: "library" },
  { href: "/flashcards", section: "reading", key: "flashcards" },
  { href: "/flashcards/pieces", section: "reading", key: "names" },
  { href: "/theory/fingers", section: "theory", key: "fingers" },
  { href: "/theory/rhythm", section: "theory", key: "rhythm" },
  { href: "/reference", section: "reference", key: "reference" },
  { href: "/piano", section: "piano", key: "piano" },
  { href: "/tools", section: "tools", key: "tools" },
];

export default async function HomePage() {
  const t = await getTranslations("Home");
  const locale = (await getLocale()) as Locale;
  const library = await getLibrary(locale);
  const repertoire = library.filter(isRepertoire);
  const composers = groupByComposer(repertoire, locale).length;

  return (
    <PageShell section="home" className="gap-8 pt-8">
      <HomeBoard pieces={repertoire.map((i) => ({ id: i.id, title: i.title, composer: i.composer, level: i.level }))} />

      <nav aria-label={t("shortcuts")} className="grid grid-cols-2 gap-x-10 border-t pt-5 md:grid-cols-4">
        {INDEX.map((entry) => (
          <Link key={entry.href} href={entry.href} data-section={entry.section} className="group flex items-baseline gap-3 border-b py-3">
            <span aria-hidden="true" className="h-4 w-1 shrink-0 translate-y-0.5 rounded-full bg-section transition-[height] group-hover:h-5" />
            <span className="flex min-w-0 flex-col">
              <span className="font-serif text-2xl leading-tight transition-colors group-hover:text-section">{t(`go.${entry.key}.title`)}</span>
              <span className="truncate text-xs text-muted-foreground">
                {entry.key === "library" ? t("libraryCount", { works: repertoire.length, composers }) : t(`go.${entry.key}.what`)}
              </span>
            </span>
          </Link>
        ))}
      </nav>
    </PageShell>
  );
}
