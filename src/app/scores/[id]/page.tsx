import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { ScoreWorkspace } from "@/components/score/ScoreWorkspace";
import { getLibrary, getOpenScore } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const score = await getOpenScore(id, (await getLocale()) as Locale);
  return { title: score ? `${score.title} · Violin Studio` : "Violin Studio" };
}

export default async function ScorePage({ params }: Props) {
  const { id } = await params;
  const locale = (await getLocale()) as Locale;
  const [score, library] = await Promise.all([getOpenScore(id, locale), getLibrary(locale)]);
  if (!score) notFound();

  return <ScoreWorkspace key={score.id} score={score} library={library} />;
}
