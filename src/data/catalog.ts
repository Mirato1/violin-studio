import type { Locale } from "@/i18n/config";
import type { Melody } from "@/lib/score/melody";

export type Level = "beginner" | "intermediate" | "advanced";

export interface CatalogEntry {
  slug: string;
  title: Record<Locale, string>;
  composer: string;
  level: Level;
  /**
   * A file under /public/catalog (MusicXML or compressed .mxl) and the part to show when it holds
   * several (e.g. a string quartet), or a short theme written in the compact melody format.
   */
  source: { file: string; partIndex: number } | { melody: Melody };
  /** A famous theme (an excerpt), not a complete movement. */
  theme?: boolean;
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
    source: { file: "petzold-minuet-g.musicxml", partIndex: 0 },
  },
  {
    slug: "mozart-k80-menuetto",
    title: {
      es: "Cuarteto K. 80 — III. Minueto (violín I)",
      en: "Quartet K. 80 — III. Menuetto (violin I)",
    },
    composer: "W. A. Mozart",
    level: "intermediate",
    source: { file: "mozart-k80-menuetto.mxl", partIndex: 0 },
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
    source: { file: "haydn-op74no1-menuetto.mxl", partIndex: 0 },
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
    source: { file: "corelli-op3no1-grave.musicxml", partIndex: 0 },
    credit: "© 2014 Michael Scott Cuthbert, CC BY · music21 corpus",
  },
  ...famousThemes(),
];

/** Famous themes, short enough to read in a sitting; violin-friendly keys where the original isn't. */
function famousThemes(): CatalogEntry[] {
  return [
    {
      slug: "twinkle-theme",
      title: { es: "Ah, vous dirai-je, maman (Estrellita) — tema", en: "Ah, vous dirai-je, maman (Twinkle) — theme" },
      composer: "Tradicional (var. W. A. Mozart, K. 265)",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 3,
          mode: "major",
          time: [4, 4],
          tempo: 100,
          bars:
            "A4q A4q E5q E5q | F#5q F#5q E5h | D5q D5q C#5q C#5q | B4q B4q A4h | " +
            "E5q E5q D5q D5q | C#5q C#5q B4h | E5q E5q D5q D5q | C#5q C#5q B4h | " +
            "A4q A4q E5q E5q | F#5q F#5q E5h | D5q D5q C#5q C#5q | B4q B4q A4h",
        },
      },
    },
    {
      slug: "beethoven-ode-to-joy",
      title: { es: "Sinfonía n.º 9 — Oda a la alegría (tema)", en: "Symphony No. 9 — Ode to Joy (theme)" },
      composer: "Ludwig van Beethoven",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 108,
          bars:
            "F#4q F#4q G4q A4q | A4q G4q F#4q E4q | D4q D4q E4q F#4q | F#4q. E4e E4h | " +
            "F#4q F#4q G4q A4q | A4q G4q F#4q E4q | D4q D4q E4q F#4q | E4q. D4e D4h | " +
            "E4q E4q F#4q D4q | E4q F#4e G4e F#4q D4q | E4q F#4e G4e F#4q E4q | D4q E4q A3h | " +
            "F#4q F#4q G4q A4q | A4q G4q F#4q E4q | D4q D4q E4q F#4q | E4q. D4e D4h",
        },
      },
    },
    {
      slug: "pachelbel-canon",
      title: { es: "Canon en re mayor — entrada del violín", en: "Canon in D — violin entry" },
      composer: "Johann Pachelbel",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 60,
          bars: "F#5h E5h | D5h C#5h | B4h A4h | B4h C#5h | D5h C#5h | B4h A4h | G4h F#4h | G4h E4h",
        },
      },
    },
    {
      slug: "haydn-surprise",
      title: { es: "Sinfonía n.º 94 «La sorpresa» — II (tema)", en: "Symphony No. 94 “Surprise” — II (theme)" },
      composer: "Joseph Haydn",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 0,
          mode: "major",
          time: [2, 4],
          tempo: 100,
          bars: "C4e C4e E4e E4e | G4e G4e E4q | F4e F4e D4e D4e | B3e B3e G3q",
        },
      },
    },
    {
      slug: "beethoven-5-motif",
      title: { es: "Sinfonía n.º 5 — I (motivo inicial)", en: "Symphony No. 5 — I (opening motif)" },
      composer: "Ludwig van Beethoven",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: -3,
          mode: "minor",
          time: [2, 4],
          tempo: 200,
          bars: "re G4e G4e G4e | Eb4h | re F4e F4e F4e | D4h~ | D4h",
        },
      },
    },
    {
      slug: "mozart-eine-kleine",
      title: { es: "Eine kleine Nachtmusik, K. 525 — I (inicio)", en: "Eine kleine Nachtmusik, K. 525 — I (opening)" },
      composer: "W. A. Mozart",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 1,
          mode: "major",
          time: [4, 4],
          tempo: 132,
          bars: "G5q re D5e G5q re D5e | G5e D5e G5e B5e D6q rq | C6q re A5e C6q re A5e | C6e A5e F#5e A5e D5q rq",
        },
      },
    },
    {
      slug: "bach-jesu-joy",
      title: { es: "Jesús, alegría de los hombres, BWV 147 (tema)", en: "Jesu, Joy of Man’s Desiring, BWV 147 (theme)" },
      composer: "J. S. Bach",
      level: "intermediate",
      theme: true,
      source: {
        melody: {
          fifths: 1,
          mode: "major",
          time: [9, 8],
          tempo: 66,
          bars:
            "G4e A4e B4e D5e C5e C5e E5e D5e D5e | G5e F#5e G5e D5e B4e G4e A4e B4e C5e | " +
            "D5e E5e D5e C5e B4e A4e B4e G4e F#4e | G4e A4e D4e F#4e A4e C5e B4e A4e B4e",
        },
      },
    },
    {
      slug: "beethoven-fur-elise",
      title: { es: "Para Elisa, WoO 59 (tema)", en: "Für Elise, WoO 59 (theme)" },
      composer: "Ludwig van Beethoven",
      level: "intermediate",
      theme: true,
      source: {
        melody: {
          fifths: 0,
          mode: "minor",
          time: [3, 8],
          tempo: 66,
          bars:
            "E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e rs C4s E4s A4s | B4e rs E4s G#4s B4s | C5e rs E4s E5s D#5s | " +
            "E5s D#5s E5s B4s D5s C5s | A4e rs C4s E4s A4s | B4e rs E4s C5s B4s | A4q.",
        },
      },
    },
  ];
}

export const CATALOG_PREFIX = "cat-";

export function findCatalogEntry(id: string): CatalogEntry | undefined {
  if (!id.startsWith(CATALOG_PREFIX)) return undefined;
  const slug = id.slice(CATALOG_PREFIX.length);
  return CATALOG.find((e) => e.slug === slug);
}
