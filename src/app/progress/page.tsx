import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { ProgressBoard } from "@/components/progress/ProgressBoard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Progress");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function ProgressPage() {
  const t = await getTranslations("Progress");

  return (
    <PageShell section="progress">
      <PageHeader title={t("title")} description={t("short")} />
      <ProgressBoard />
    </PageShell>
  );
}
