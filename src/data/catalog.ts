import type { Locale } from "@/i18n/config";

export type Level = "beginner" | "intermediate" | "advanced";

export interface CatalogEntry {
  slug: string;
  title: Record<Locale, string>;
  composer: string;
  level: Level;
  /** File under /public/catalog (MusicXML or compressed .mxl). */
  file: string;
  /** Which part to show when the file holds several (e.g. a string quartet). */
  partIndex: number;
  /** Required attribution for the encoding, when its licence asks for one. */
  credit?: string;
}

/** Curated public-domain works shipped with the app. */
export const CATALOG: CatalogEntry[] = [
  {
    slug: "petzold-minuet-g",
    title: { es: "Minueto en sol mayor, BWV Anh. 114", en: "Minuet in G major, BWV Anh. 114" },
    composer: "Christian Petzold (atrib. J. S. Bach)",
    level: "beginner",
    file: "petzold-minuet-g.musicxml",
    partIndex: 0,
  },
  {
    slug: "mozart-k80-menuetto",
    title: {
      es: "Cuarteto K. 80 — III. Minueto (violín I)",
      en: "Quartet K. 80 — III. Menuetto (violin I)",
    },
    composer: "W. A. Mozart",
    level: "intermediate",
    file: "mozart-k80-menuetto.mxl",
    partIndex: 0,
    credit: "music21 corpus",
  },
  {
    slug: "haydn-op74no1-menuetto",
    title: {
      es: "Cuarteto Op. 74 n.º 1 — III. Minueto (violín I)",
      en: "Quartet Op. 74 No. 1 — III. Menuetto (violin I)",
    },
    composer: "Joseph Haydn",
    level: "intermediate",
    file: "haydn-op74no1-menuetto.mxl",
    partIndex: 0,
    credit: "music21 corpus",
  },
  {
    slug: "corelli-op3no1-grave",
    title: {
      es: "Sonata da chiesa Op. 3 n.º 1 — I. Grave (violín I)",
      en: "Sonata da chiesa Op. 3 No. 1 — I. Grave (violin I)",
    },
    composer: "Arcangelo Corelli",
    level: "intermediate",
    file: "corelli-op3no1-grave.musicxml",
    partIndex: 0,
    credit: "© 2014 Michael Scott Cuthbert, CC BY · music21 corpus",
  },
];

export const CATALOG_PREFIX = "cat-";

export function findCatalogEntry(id: string): CatalogEntry | undefined {
  if (!id.startsWith(CATALOG_PREFIX)) return undefined;
  const slug = id.slice(CATALOG_PREFIX.length);
  return CATALOG.find((e) => e.slug === slug);
}
