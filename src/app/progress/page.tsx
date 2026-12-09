import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProgressBoard } from "@/components/progress/ProgressBoard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Progress");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function ProgressPage() {
  const t = await getTranslations("Progress");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="font-serif text-5xl tracking-tight">{t("title")}</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>
      <ProgressBoard />
    </div>
  );
}
