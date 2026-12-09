import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ComposerAvatar } from "@/components/library/ComposerAvatar";
import { Difficulty } from "@/components/library/Difficulty";
import { COMPOSER_PORTRAITS } from "@/data/composerPortraits";
import { COMPOSERS } from "@/data/composers";
import { journal } from "@/lib/journal/repository";
import { groupByComposer, isRepertoire, TRADITIONAL, UNKNOWN } from "@/lib/scores/composers";
import { getLibrary } from "@/lib/scores/library";
import type { Locale } from "@/i18n/config";

type Props = { params: Promise<{ key: string }> };

async function load(key: string, locale: Locale) {
  const groups = groupByComposer((await getLibrary(locale)).filter(isRepertoire), locale);
  return { groups, group: groups.find((g) => g.key === key) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  const t = await getTranslations("Library");
  const { group } = await load(key, (await getLocale()) as Locale);
  const name = group ? (key === TRADITIONAL ? t("traditional") : key === UNKNOWN ? t("unknownComposer") : group.name) : null;
  return { title: name ? `${name} · Violin Studio` : "Violin Studio" };
}

export default async function ComposerPage({ params }: Props) {
  const { key } = await params;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Composer");
  const tl = await getTranslations("Library");
  const { groups, group } = await load(key, locale);
  if (!group) notFound();

  const name = key === TRADITIONAL ? tl("traditional") : key === UNKNOWN ? tl("unknownComposer") : group.name;
  const info = COMPOSERS[key];
  const portrait = COMPOSER_PORTRAITS[key];

  // What has been practised of this composer, from the journal. Storage being down just hides it.
  const ids = new Set(group.items.map((item) => item.id));
  const practised = new Map<string, { seconds: number; last: string }>();
  try {
    for (const s of (await journal.get()).sessions) {
      if (!ids.has(s.scoreId)) continue;
      const entry = practised.get(s.scoreId) ?? { seconds: 0, last: s.startedAt };
      entry.seconds += s.seconds;
      if (s.startedAt > entry.last) entry.last = s.startedAt;
      practised.set(s.scoreId, entry);
    }
  } catch {
    // No journal: the page still lists the works.
  }
  const totalMinutes = Math.round([...practised.values()].reduce((sum, p) => sum + p.seconds, 0) / 60);

  const index = groups.findIndex((g) => g.key === key);
  const neighbours = [groups[index - 1], groups[index + 1]].filter(Boolean);
  const groupName = (g: { key: string; name: string }) =>
    g.key === TRADITIONAL ? tl("traditional") : g.key === UNKNOWN ? tl("unknownComposer") : g.name;

  return (
    <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-6 px-4 py-6 sm:px-8">
      <Link href="/library" className="flex items-center gap-2 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {tl("title")}
      </Link>

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <aside className="flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
          {portrait ? (
            <Image
              src={`/composers/${portrait.file}`}
              alt={t("portraitOf", { name })}
              width={320}
              height={400}
              priority
              className="aspect-[4/5] w-full max-w-[22rem] rounded-lg border object-cover object-top"
            />
          ) : (
            <ComposerAvatar groupKey={key} name={name} size={120} />
          )}
          <div>
            <h1 className="font-serif text-5xl leading-[0.95] tracking-tight">{name}</h1>
            {info && (
              <p className="mt-2 font-mono text-xs tracking-wide text-muted-foreground uppercase">
                {info.years} · {info.origin[locale]}
              </p>
            )}
          </div>
          {info && <p className="max-w-prose leading-relaxed">{info.bio[locale]}</p>}
          {key === TRADITIONAL && <p className="max-w-prose leading-relaxed">{t("traditionalNote")}</p>}

          <dl className="flex gap-10 border-t pt-4">
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("works")}</dt>
              <dd className="font-serif text-4xl leading-none">{group.items.length}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted-foreground">{t("practised")}</dt>
              <dd className="font-serif text-4xl leading-none">{t("minutes", { count: totalMinutes })}</dd>
            </div>
          </dl>

          {portrait && (
            <a href={portrait.source} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground hover:text-foreground">
              {t("portraitCredit")}
            </a>
          )}
        </aside>

        <section aria-labelledby="composer-works" className="flex min-w-0 flex-col gap-3">
          <h2 id="composer-works" className="font-serif text-3xl">{t("worksHeading")}</h2>
          <ul className="grid gap-x-10 border-t md:grid-cols-2">
            {group.items.map((item) => {
              const done = practised.get(item.id);
              return (
                <li key={item.id} className="border-b">
                  <Link href={`/scores/${item.id}`} className="group flex items-center gap-4 py-3.5">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="font-serif text-xl leading-tight group-hover:text-annotation">{item.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {[
                          key === TRADITIONAL ? item.composer : null,
                          item.level ? tl(`level.${item.level}`) : tl("uploaded"),
                          done ? t("practisedFor", { count: Math.max(1, Math.round(done.seconds / 60)) }) : t("notPractised"),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {item.level && <Difficulty level={item.level} label={tl(`level.${item.level}`)} className="[&_svg]:size-4" />}
                  </Link>
                </li>
              );
            })}
          </ul>

          {neighbours.length > 0 && (
            <nav aria-label={t("otherComposers")} className="mt-6 flex flex-wrap gap-3">
              {neighbours.map((g) => (
                <Link key={g.key} href={`/composers/${g.key}`} className="flex min-h-11 items-center gap-2.5 rounded-full border py-1 pr-4 pl-1 text-sm hover:bg-accent">
                  <ComposerAvatar groupKey={g.key} name={groupName(g)} size={36} />
                  {groupName(g)}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
