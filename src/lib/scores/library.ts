import { CATALOG, CATALOG_PREFIX, findCatalogEntry, type Level } from "@/data/catalog";
import type { Locale } from "@/i18n/config";
import { melodyToMusicXml } from "@/lib/score/melody";
import { scores } from "./repository";

export interface LibraryItem {
  id: string;
  title: string;
  composer: string;
  source: "catalog" | "upload";
  level?: Level;
}

/** Catalog works plus the user's uploads, newest uploads first. */
export async function getLibrary(locale: Locale): Promise<LibraryItem[]> {
  let uploads: LibraryItem[] = [];
  try {
    uploads = (await scores.list()).map((s) => ({
      id: s.id,
      title: s.title,
      composer: s.composer,
      source: "upload" as const,
    }));
  } catch {
    // Storage unreachable: still show the catalog.
  }

  const catalog: LibraryItem[] = CATALOG.map((e) => ({
    id: CATALOG_PREFIX + e.slug,
    title: e.title[locale],
    composer: e.composer,
    source: "catalog",
    level: e.level,
  }));

  return [...uploads, ...catalog];
}

export type ScoreSource =
  | { kind: "url"; url: string; partIndex: number }
  | { kind: "inline"; musicxml: string };

export interface OpenScore {
  id: string;
  title: string;
  composer: string;
  source: ScoreSource;
  origin: "catalog" | "upload";
  level?: Level;
  credit?: string;
}

export async function getOpenScore(id: string, locale: Locale): Promise<OpenScore | null> {
  const entry = findCatalogEntry(id);
  if (entry) {
    return {
      id,
      title: entry.title[locale],
      composer: entry.composer,
      source:
        "melody" in entry.source
          ? { kind: "inline", musicxml: melodyToMusicXml(entry.source.melody) }
          : { kind: "url", url: `/catalog/${entry.source.file}`, partIndex: entry.source.partIndex },
      origin: "catalog",
      level: entry.level,
      credit: entry.credit,
    };
  }

  const stored = await scores.get(id).catch(() => null);
  if (!stored) return null;
  return {
    id,
    title: stored.title,
    composer: stored.composer,
    source: { kind: "inline", musicxml: stored.musicxml },
    origin: "upload",
  };
}
