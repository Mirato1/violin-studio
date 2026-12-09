import type { Locale } from "@/i18n/config";
import type { Melody } from "@/lib/score/melody";
import { pianoPieces } from "./pianoPieces";
import { requestedPieces } from "./requested";
import { scales } from "./scales";
import { moreWorks } from "./works";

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
  /** A generated scale or arpeggio: technique, kept apart from the repertoire. */
  kind?: "scale";
  /** Piano pieces are written on a grand staff (a melody with a left hand); everything else is for violin. */
  instrument?: "piano";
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
  ...moreWorks(),
  ...requestedPieces(),
  ...famousThemes(),
  ...tunes(),
  ...scales(),
  ...pianoPieces(),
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

/**
 * Songs and short pieces for reading practice, roughly from easiest to hardest:
 * first the D and A strings in first position, then pickups, the G string and accidentals.
 */
function tunes(): CatalogEntry[] {
  const jingleOpening = "F#4q F#4q F#4h | F#4q F#4q F#4h | F#4q A4q D4q. E4e | F#4w | ";
  const langSyneEnd = "D5q. B4e B4q G4q | A4q. G4e A4q B4q | G4q. E4e E4q D4q | ";
  const susannaLine = "C#5q E5q E5q. F#5e | E5q C#5q A4q. B4e | C#5q C#5q B4q ";
  const springPhrase =
    "G#5e G#5e G#5e F#5s E5s B5q. B5s A5s | G#5e G#5e G#5e F#5s E5s B5q. B5s A5s | G#5e A5s B5s A5e G#5e F#5e D#5e ";

  return [
    {
      slug: "mary-had-a-little-lamb",
      title: { es: "Mary tenía un corderito", en: "Mary Had a Little Lamb" },
      composer: "Tradicional",
      level: "beginner",
      source: {
        melody: {
          fifths: 3,
          mode: "major",
          time: [4, 4],
          tempo: 96,
          bars:
            "C#5q B4q A4q B4q | C#5q C#5q C#5h | B4q B4q B4h | C#5q E5q E5h | " +
            "C#5q B4q A4q B4q | C#5q C#5q C#5q C#5q | B4q B4q C#5q B4q | A4w",
        },
      },
    },
    {
      slug: "haenschen-klein",
      title: { es: "Hänschen klein", en: "Hänschen klein (Lightly Row)" },
      composer: "Tradicional alemana",
      level: "beginner",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 88,
          bars:
            "A4q F#4q F#4h | G4q E4q E4h | D4q E4q F#4q G4q | A4q A4q A4h | " +
            "A4q F#4q F#4h | G4q E4q E4h | D4q F#4q A4q A4q | D4w | " +
            "E4q E4q E4q E4q | E4q F#4q G4h | F#4q F#4q F#4q F#4q | F#4q G4q A4h | " +
            "A4q F#4q F#4h | G4q E4q E4h | D4q F#4q A4q A4q | D4w",
        },
      },
    },
    {
      slug: "go-tell-aunt-rhody",
      title: { es: "Go Tell Aunt Rhody", en: "Go Tell Aunt Rhody" },
      composer: "Tradicional",
      level: "beginner",
      source: {
        melody: {
          fifths: 3,
          mode: "major",
          time: [4, 4],
          tempo: 88,
          bars:
            "C#5q C#5e B4e A4q A4q | B4q B4q D5e C#5e B4q | E5q E5e D5e C#5q C#5q | B4e A4e B4e C#5e A4h",
        },
      },
    },
    {
      slug: "frere-jacques",
      title: { es: "Frère Jacques", en: "Frère Jacques" },
      composer: "Tradicional francesa",
      level: "beginner",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 88,
          bars:
            "D4q E4q F#4q D4q | D4q E4q F#4q D4q | F#4q G4q A4h | F#4q G4q A4h | " +
            "A4e B4e A4e G4e F#4q D4q | A4e B4e A4e G4e F#4q D4q | D4q A3q D4h | D4q A3q D4h",
        },
      },
    },
    {
      slug: "jingle-bells",
      title: { es: "Jingle Bells (estribillo)", en: "Jingle Bells (chorus)" },
      composer: "James Lord Pierpont",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 108,
          bars:
            jingleOpening +
            "G4q G4q G4q. G4e | G4q F#4q F#4q F#4e F#4e | F#4q E4q E4q F#4q | E4h A4h | " +
            jingleOpening +
            "G4q G4q G4q. G4e | G4q F#4q F#4q F#4e F#4e | A4q A4q G4q E4q | D4w",
        },
      },
    },
    {
      slug: "dvorak-largo",
      title: { es: "Sinfonía n.º 9 «Del Nuevo Mundo» — Largo (tema)", en: "Symphony No. 9 “From the New World” — Largo (theme)" },
      composer: "Antonín Dvořák",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 60,
          bars:
            "F#4q. A4e A4h | F#4q. E4e D4h | E4q. F#4e A4q. F#4e | E4w | " +
            "F#4q. A4e A4h | F#4q. E4e D4h | E4q F#4q E4q. D4e | D4w",
        },
      },
    },
    {
      slug: "happy-birthday",
      title: { es: "Cumpleaños feliz", en: "Happy Birthday to You" },
      composer: "Patty y Mildred Hill",
      level: "beginner",
      source: {
        melody: {
          fifths: 1,
          mode: "major",
          time: [3, 4],
          tempo: 100,
          bars:
            "D4e. D4s | E4q D4q G4q | F#4h D4e. D4s | E4q D4q A4q | G4h D4e. D4s | " +
            "D5q B4q G4q | F#4q E4q C5e. C5s | B4q G4q A4q | G4h",
        },
      },
    },
    {
      slug: "amazing-grace",
      title: { es: "Amazing Grace", en: "Amazing Grace" },
      composer: "Tradicional («New Britain»)",
      level: "beginner",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [3, 4],
          tempo: 80,
          bars:
            "A3q!u | D4h!d (F#4e D4e) | F#4h E4q | D4h B3q | A3h A3q | D4h (F#4e D4e) | F#4h (E4e F#4e) | A4h.~ | A4h F#4q | " +
            "A4h (F#4e D4e) | F#4h E4q | D4h B3q | A3h A3q | D4h (F#4e D4e) | F#4h E4q | D4h.~ | D4h",
        },
      },
    },
    {
      slug: "oh-susanna",
      title: { es: "Oh! Susanna", en: "Oh! Susanna" },
      composer: "Stephen Foster",
      level: "beginner",
      source: {
        melody: {
          fifths: 3,
          mode: "major",
          time: [4, 4],
          tempo: 108,
          bars:
            "A4e B4e | " +
            susannaLine +
            "A4q | B4h. A4e B4e | " +
            susannaLine +
            "B4q | A4h. rq | " +
            "D5h D5h | F#5q F#5h F#5q | E5q E5q C#5q A4q | B4h. A4e B4e | " +
            susannaLine +
            "B4q | A4h.",
        },
      },
    },
    {
      slug: "auld-lang-syne",
      title: { es: "Auld Lang Syne", en: "Auld Lang Syne" },
      composer: "Tradicional escocesa",
      level: "beginner",
      source: {
        melody: {
          fifths: 1,
          mode: "major",
          time: [4, 4],
          tempo: 92,
          bars:
            "D4q | G4q. G4e G4q B4q | A4q. G4e A4q B4q | G4q. G4e B4q D5q | E5h. E5q | " +
            langSyneEnd +
            "G4h. E5q | " +
            "D5q. B4e B4q G4q | A4q. G4e A4q E5q | D5q. B4e B4q D5q | E5h. E5q | " +
            langSyneEnd +
            "G4h.",
        },
      },
    },
    {
      slug: "silent-night",
      title: { es: "Noche de paz", en: "Silent Night" },
      composer: "Franz Xaver Gruber",
      level: "beginner",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [3, 4],
          tempo: 84,
          bars:
            "A4q. B4e A4q | F#4h. | A4q. B4e A4q | F#4h. | E5h E5q | C#5h. | D5h D5q | A4h. | " +
            "B4h B4q | D5q. C#5e B4q | A4q. B4e A4q | F#4h. | B4h B4q | D5q. C#5e B4q | A4q. B4e A4q | F#4h. | " +
            "E5h E5q | G5q. E5e C#5q | D5h. | F#5h. | D5q A4q F#4q | A4q. G4e E4q | D4h.~ | D4h.",
        },
      },
    },
    {
      slug: "offenbach-can-can",
      title: { es: "Orfeo en los infiernos — Cancán (tema)", en: "Orpheus in the Underworld — Can-can (theme)" },
      composer: "Jacques Offenbach",
      level: "beginner",
      theme: true,
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 132,
          bars:
            "D4h E4e G4e F#4e E4e | A4q A4q A4e B4e F#4e G4e | E4q E4q E4e G4e F#4e E4e | D4e D5e C#5e B4e A4e G4e F#4e E4e | " +
            "D4h E4e G4e F#4e E4e | A4q A4q A4e B4e F#4e G4e | E4q E4q E4e G4e F#4e E4e | D4e A4e E4e F#4e D4q rq",
        },
      },
    },
    {
      slug: "greensleeves",
      title: { es: "Greensleeves", en: "Greensleeves" },
      composer: "Tradicional inglesa",
      level: "intermediate",
      source: {
        melody: {
          fifths: 0,
          mode: "minor",
          time: [3, 4],
          tempo: 88,
          bars:
            "A4q | C5h D5q | E5q. F5e E5q | D5h B4q | G4q. A4e B4q | C5h A4q | A4q. G#4e A4q | B4h G#4q | E4h A4q | " +
            "C5h D5q | E5q. F5e E5q | D5h B4q | G4q. A4e B4q | C5q. B4e A4q | G#4q. F#4e G#4q | A4h. | A4h rq | " +
            "G5h. | G5q. F5e E5q | D5h B4q | G4q. A4e B4q | C5h A4q | A4q. G#4e A4q | B4h G#4q | E4h. | " +
            "G5h. | G5q. F5e E5q | D5h B4q | G4q. A4e B4q | C5q. B4e A4q | G#4q. F#4e G#4q | A4h. | A4h",
        },
      },
    },
    {
      slug: "string-crossing-study",
      title: { es: "Estudio de cruces de cuerda", en: "String-crossing study" },
      composer: "Violin Studio",
      level: "intermediate",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [4, 4],
          tempo: 72,
          bars:
            "(D4e F#4e) (A4e D5e) (F#5e D5e) (A4e F#4e) | (G4e B4e) (D5e G5e) (B5e G5e) (D5e B4e) | " +
            "(E4e A4e) (C#5e E5e) (A5e E5e) (C#5e A4e) | (D4e F#4e) (A4e D5e) F#5q D5q | " +
            "(B4e D5e) (F#5e D5e) (B4e D5e) (F#5e D5e) | (A4e C#5e) (E5e C#5e) (A4e C#5e) (E5e C#5e) | " +
            "(G4e B4e) (D5e B4e) (E4e A4e) (C#5e A4e) | D5h D4h",
        },
      },
    },
    {
      slug: "vivaldi-spring",
      title: { es: "Las cuatro estaciones — La primavera, I (tema)", en: "The Four Seasons — Spring, I (theme)" },
      composer: "Antonio Vivaldi",
      level: "intermediate",
      theme: true,
      source: {
        melody: {
          fifths: 4,
          mode: "major",
          time: [4, 4],
          tempo: 96,
          bars: "E5e | " + springPhrase + "B4e E5e | " + springPhrase + "B4e",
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
