import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageShell } from "@/components/layout/Page";
import { ReadingTrainer } from "@/components/piano/ReadingTrainer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PianoReading");
  return { title: `${t("title")} · Violin Studio` };
}

/** The header lives in the trainer: its MIDI button belongs beside the tabs. */
export default function PianoReadingPage() {
  return (
    <PageShell section="piano">
      <ReadingTrainer />
    </PageShell>
  );
}
