import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FingerTrainer } from "@/components/theory/FingerTrainer";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { TheoryTabs } from "@/components/theory/TheoryTabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Fingers");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function FingersPage() {
  const t = await getTranslations("Fingers");

  return (
    <PageShell section="theory">
      <PageHeader title={t("title")} description={t("lead")}>
        <TheoryTabs label={t("tabs.label")} names={t("tabs.names")} fingers={t("tabs.fingers")} rhythm={t("tabs.rhythm")} />
      </PageHeader>
      <FingerTrainer />
    </PageShell>
  );
}
