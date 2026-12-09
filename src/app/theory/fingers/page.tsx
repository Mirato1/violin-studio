import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FingerTrainer } from "@/components/theory/FingerTrainer";
import { TheoryTabs } from "@/components/theory/TheoryTabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Fingers");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function FingersPage() {
  const t = await getTranslations("Fingers");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-8">
      <div>
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("description")}</p>
      </div>
      <TheoryTabs label={t("tabs.label")} names={t("tabs.names")} fingers={t("tabs.fingers")} rhythm={t("tabs.rhythm")} />
      <FingerTrainer />
    </div>
  );
}
