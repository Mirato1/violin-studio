import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignsGlossary } from "@/components/theory/SignsGlossary";
import { PageHeader, PageShell } from "@/components/layout/Page";
import { TheoryTabs } from "@/components/theory/TheoryTabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Signs");
  return { title: `${t("title")} · Violin Studio` };
}

export default async function SignsPage() {
  const t = await getTranslations("Signs");
  const tabs = await getTranslations("Fingers");

  return (
    <PageShell section="theory">
      <PageHeader title={t("title")} description={t("description")}>
        <TheoryTabs label={tabs("tabs.label")} names={tabs("tabs.names")} fingers={tabs("tabs.fingers")} rhythm={tabs("tabs.rhythm")} />
      </PageHeader>
      <SignsGlossary />
    </PageShell>
  );
}
