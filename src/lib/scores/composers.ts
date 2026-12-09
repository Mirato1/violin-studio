/**
 * Group library items by composer. Composer names come from the catalog and from uploaded
 * files, so the same person can be written several ways ("W. A. Mozart", "Wolfgang Amadeus Mozart")
 * and folk tunes carry a country ("Tradicional francesa"): both fold into one group.
 */

export const TRADITIONAL = "traditional";
export const UNKNOWN = "unknown";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // Drop marks such as the Hawaiian ʻokina so keys stay plain ASCII.
    .replace(/[^a-z0-9\s.-]/g, "");

/** The name without notes in brackets: "Christian Petzold (atrib. J. S. Bach)" → "Christian Petzold". */
const bare = (composer: string) => composer.replace(/\s*\(.*$/, "").trim();

/** Surname first, for sorting and for telling people apart: "J. S. Bach" → ["bach", "j"]. */
function nameParts(composer: string): [surname: string, initial: string] {
  const words = plain(bare(composer)).split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["", ""];
  return [words[words.length - 1], words.length > 1 ? words[0].charAt(0) : ""];
}

/** A stable key: the same for every spelling of one composer. */
export function composerKey(composer: string): string {
  const name = bare(composer);
  if (!name) return UNKNOWN;
  if (/^tradi[ct]ional/i.test(plain(name))) return TRADITIONAL;
  const [surname, initial] = nameParts(name);
  return initial ? `${surname}-${initial}` : surname;
}

/** Pieces to play: everything except generated scales and the piano method. This is what the library counts and groups. */
export const isRepertoire = (item: { kind?: string; instrument?: string }) => !item.kind && item.instrument !== "piano";

export interface ComposerGroup<T> {
  key: string;
  /** The name to show; empty for the traditional and unknown groups, which the UI names itself. */
  name: string;
  items: T[];
}

const LEVEL_ORDER: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/**
 * Composers by surname, then traditional tunes, then pieces with no composer.
 * Within a composer: easiest first, then by title.
 */
export function groupByComposer<T extends { composer: string; title: string; level?: string }>(
  items: T[],
  locale: string
): ComposerGroup<T>[] {
  const groups = new Map<string, { names: Map<string, number>; items: T[] }>();
  for (const item of items) {
    const key = composerKey(item.composer);
    const group = groups.get(key) ?? { names: new Map<string, number>(), items: [] };
    const name = bare(item.composer);
    group.names.set(name, (group.names.get(name) ?? 0) + 1);
    group.items.push(item);
    groups.set(key, group);
  }

  const rank = (key: string) => (key === UNKNOWN ? 2 : key === TRADITIONAL ? 1 : 0);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, locale))
    .map(([key, group]) => ({
      key,
      // The spelling used most often wins.
      name: rank(key) ? "" : [...group.names.entries()].sort((a, b) => b[1] - a[1])[0][0],
      items: [...group.items].sort(
        (a, b) =>
          (LEVEL_ORDER[a.level ?? ""] ?? 3) - (LEVEL_ORDER[b.level ?? ""] ?? 3) || a.title.localeCompare(b.title, locale)
      ),
    }));
}
