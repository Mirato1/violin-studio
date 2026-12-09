import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PianoTabs } from "@/components/piano/PianoTabs";
import { ReadingTrainer } from "@/components/piano/ReadingTrainer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PianoReading");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function PianoReadingPage() {
  const t = await getTranslations("PianoReading");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
        <p className="mt-2 text-sm leading-relaxed">{t("hint")}</p>
      </div>
      <PianoTabs />
      <ReadingTrainer />
    </div>
  );
}
