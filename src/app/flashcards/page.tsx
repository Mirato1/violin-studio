import { getTranslations } from "next-intl/server";
import FlashcardDeck from "@/components/flashcards/FlashcardDeck";
import { PageHeader, PageShell } from "@/components/layout/Page";

export default async function FlashcardsPage() {
  const t = await getTranslations("Flashcards");

  return (
    <PageShell section="reading">
      <PageHeader title={t("title")} description={t("description")} />
      <FlashcardDeck />
    </PageShell>
  );
}
