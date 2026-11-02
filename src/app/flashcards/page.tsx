import { getTranslations } from "next-intl/server";
import FlashcardDeck from "@/components/flashcards/FlashcardDeck";

export default async function FlashcardsPage() {
  const t = await getTranslations("Flashcards");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-8">
      <div>
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("description")}</p>
      </div>
      <FlashcardDeck />
    </div>
  );
}
