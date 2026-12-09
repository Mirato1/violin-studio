import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CATALOG, CATALOG_PREFIX } from "@/data/catalog";
import { TheoryTabs } from "@/components/theory/TheoryTabs";
import { TheoryTrainer, type TheoryPiece } from "@/components/theory/TheoryTrainer";
import { keyName } from "@/lib/score/keys";
import { scores } from "@/lib/scores/repository";
import type { Locale } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Theory");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function TheoryPage() {
  const t = await getTranslations("Theory");
  const tabs = await getTranslations("Fingers.tabs");
  const locale = (await getLocale()) as Locale;

  // Scales are left out: naming notes that only climb and descend by step is no quiz.
  // So are piano pieces: the quiz asks for violin fingers.
  const catalog: TheoryPiece[] = CATALOG.filter((e) => !e.kind && e.instrument !== "piano").map((e) => ({
    id: CATALOG_PREFIX + e.slug,
    title: e.title[locale],
    composer: e.composer,
    group: e.theme ? "themes" : "works",
    level: e.level,
    summary:
      "melody" in e.source
        ? [keyName(e.source.melody.fifths, e.source.melody.mode, locale), e.source.melody.time.join("/")].filter(Boolean).join(" · ")
        : undefined,
  }));
  // Themes first: short, well-known melodies are the gentlest start.
  catalog.sort((a, b) => Number(a.group !== "themes") - Number(b.group !== "themes"));

  let mine: TheoryPiece[] = [];
  try {
    mine = (await scores.list()).map((s) => ({ id: s.id, title: s.title, composer: s.composer, group: "mine" }));
  } catch {
    // Storage unreachable: the catalog is enough to practise.
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-8">
      <div>
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("description")}</p>
      </div>
      <TheoryTabs label={tabs("label")} names={tabs("names")} fingers={tabs("fingers")} rhythm={tabs("rhythm")} />
      <TheoryTrainer pieces={[...catalog, ...mine]} />
    </div>
  );
}
