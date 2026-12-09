import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RhythmLessons } from "@/components/theory/RhythmLessons";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { TheoryTabs } from "@/components/theory/TheoryTabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Rhythm");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function RhythmPage() {
  const t = await getTranslations("Rhythm");
  const tabs = await getTranslations("Fingers");

  return (
    <PageShell section="theory">
      <PageHeader title={t("title")} description={t("description")}>
        <TheoryTabs label={tabs("tabs.label")} names={tabs("tabs.names")} fingers={tabs("tabs.fingers")} rhythm={tabs("tabs.rhythm")} />
      </PageHeader>
      <RhythmLessons />
    </PageShell>
  );
}
