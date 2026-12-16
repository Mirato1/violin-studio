import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CATALOG, CATALOG_PREFIX } from "@/data/catalog";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { ReadingTabs } from "@/components/flashcards/ReadingTabs";
import { TheoryTrainer, type TheoryPiece } from "@/components/theory/TheoryTrainer";
import { keyName } from "@/lib/score/keys";
import { scores } from "@/lib/scores/repository";
import { journal } from "@/lib/journal/repository";
import type { Locale } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Flashcards.pieces");
  return { title: `${t("title")} · Violin Studio` };
}

type Props = { searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

export default async function ReadPiecesPage({ searchParams }: Props) {
  const t = await getTranslations("Flashcards.pieces");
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

  const pieces = [...catalog, ...mine];

  // The pieces practised lately (the journal logs every sitting at a score), most recent first.
  let practising: string[] = [];
  try {
    const sessions = [...(await journal.get()).sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    practising = [...new Set(sessions.map((s) => s.scoreId))].filter((id) => pieces.some((p) => p.id === id));
  } catch {
    // No journal: the reader just picks a piece.
  }

  // Opened from a score (`?piece=…&bar=…`): read that piece in order from that bar.
  const query = await searchParams;
  const piece = typeof query.piece === "string" ? query.piece : null;
  const bar = Number(query.bar);
  const start = piece && pieces.some((p) => p.id === piece) ? { pieceId: piece, bar: Number.isInteger(bar) && bar >= 0 ? bar : 0 } : null;

  return (
    <PageShell section="reading">
      <PageHeader title={t("title")} description={t("description")}>
        <ReadingTabs />
      </PageHeader>
      <TheoryTrainer key={start ? `${start.pieceId}-${start.bar}` : "pieces"} pieces={pieces} practising={practising} start={start} />
    </PageShell>
  );
}
