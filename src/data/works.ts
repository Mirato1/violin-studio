import type { CatalogEntry } from "./catalog";

/** The Mozart, Haydn and Beethoven quartets of the music21 corpus are Project Gutenberg's public-domain encodings. */
const GUTENBERG = "Project Gutenberg · music21 corpus";
/** Encodings Michael Scott Asato Cuthbert released as CC0: no credit is required, it is given as a courtesy. */
const CUTHBERT_CC0 = "Michael Scott Asato Cuthbert, CC0 · music21 corpus";

/**
 * Complete movements and songs from the music21 corpus, from easiest to hardest.
 * The second-violin parts stay in first position, which is why most of the easy ones are those.
 */
export function moreWorks(): CatalogEntry[] {
  return [
    {
      slug: "aloha-oe",
      title: { es: "Aloha ʻOe (melodía)", en: "Aloha ʻOe (melody)" },
      composer: "Liliʻuokalani",
      level: "beginner",
      source: { file: "aloha-oe.musicxml", partIndex: 0 },
      credit: CUTHBERT_CC0,
    },
    {
      slug: "lusitano-allor-che-ignuda",
      title: {
        es: "Madrigal «Allor che ignuda d'herb'et fior la terra» (canto)",
        en: "Madrigal “Allor che ignuda d'herb'et fior la terra” (canto)",
      },
      composer: "Vicente Lusitano",
      level: "beginner",
      source: { file: "lusitano-allor-che-ignuda.musicxml", partIndex: 0 },
      credit: CUTHBERT_CC0,
    },
    {
      slug: "mozart-k80-menuetto-violin2",
      title: {
        es: "Cuarteto K. 80 — III. Minueto (violín II)",
        en: "Quartet K. 80 — III. Menuetto (violin II)",
      },
      composer: "W. A. Mozart",
      level: "beginner",
      source: { file: "mozart-k80-menuetto.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k458-menuetto-violin2",
      title: {
        es: "Cuarteto K. 458 «La caza» — II. Minueto (violín II)",
        en: "Quartet K. 458 “The Hunt” — II. Menuetto (violin II)",
      },
      composer: "W. A. Mozart",
      level: "beginner",
      source: { file: "mozart-k458-menuetto.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k80-rondeau-violin2",
      title: {
        es: "Cuarteto K. 80 — IV. Rondó (violín II)",
        en: "Quartet K. 80 — IV. Rondeau (violin II)",
      },
      composer: "W. A. Mozart",
      level: "beginner",
      source: { file: "mozart-k80-rondeau.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k156-menuetto-violin2",
      title: {
        es: "Cuarteto K. 156 — III. Tempo di Menuetto (violín II)",
        en: "Quartet K. 156 — III. Tempo di Menuetto (violin II)",
      },
      composer: "W. A. Mozart",
      level: "beginner",
      source: { file: "mozart-k156-tempo-di-menuetto.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "johnson-lift-every-voice",
      title: { es: "Lift Every Voice and Sing (soprano)", en: "Lift Every Voice and Sing (soprano)" },
      composer: "J. Rosamond Johnson",
      level: "intermediate",
      source: { file: "johnson-lift-every-voice.musicxml", partIndex: 0 },
      credit: CUTHBERT_CC0,
    },
    {
      slug: "haydn-op1no1-menuetto-violin2",
      title: {
        es: "Cuarteto Op. 1 n.º 1 «La caza» — II. Minueto (violín II)",
        en: "Quartet Op. 1 No. 1 “La chasse” — II. Menuetto (violin II)",
      },
      composer: "Joseph Haydn",
      level: "intermediate",
      source: { file: "haydn-op1no1-menuetto.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "corelli-op3no1-grave-violin2",
      title: {
        es: "Sonata da chiesa Op. 3 n.º 1 — I. Grave (violín II)",
        en: "Sonata da chiesa Op. 3 No. 1 — I. Grave (violin II)",
      },
      composer: "Arcangelo Corelli",
      level: "intermediate",
      source: { file: "corelli-op3no1-grave.musicxml", partIndex: 1 },
      credit: "© 2014 Michael Scott Cuthbert, CC BY · music21 corpus",
    },
    {
      slug: "mozart-k155-molto-allegro-violin2",
      title: {
        es: "Cuarteto K. 155 — III. Molto allegro (violín II)",
        en: "Quartet K. 155 — III. Molto allegro (violin II)",
      },
      composer: "W. A. Mozart",
      level: "intermediate",
      source: { file: "mozart-k155-molto-allegro.mxl", partIndex: 1 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k156-menuetto",
      title: {
        es: "Cuarteto K. 156 — III. Tempo di Menuetto (violín I)",
        en: "Quartet K. 156 — III. Tempo di Menuetto (violin I)",
      },
      composer: "W. A. Mozart",
      level: "intermediate",
      source: { file: "mozart-k156-tempo-di-menuetto.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k80-rondeau",
      title: {
        es: "Cuarteto K. 80 — IV. Rondó (violín I)",
        en: "Quartet K. 80 — IV. Rondeau (violin I)",
      },
      composer: "W. A. Mozart",
      level: "intermediate",
      source: { file: "mozart-k80-rondeau.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k156-adagio",
      title: {
        es: "Cuarteto K. 156 — II. Adagio (violín I)",
        en: "Quartet K. 156 — II. Adagio (violin I)",
      },
      composer: "W. A. Mozart",
      level: "intermediate",
      source: { file: "mozart-k156-adagio.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k156-presto",
      title: {
        es: "Cuarteto K. 156 — I. Presto (violín I)",
        en: "Quartet K. 156 — I. Presto (violin I)",
      },
      composer: "W. A. Mozart",
      level: "intermediate",
      source: { file: "mozart-k156-presto.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "mozart-k458-menuetto",
      title: {
        es: "Cuarteto K. 458 «La caza» — II. Minueto (violín I)",
        en: "Quartet K. 458 “The Hunt” — II. Menuetto (violin I)",
      },
      composer: "W. A. Mozart",
      level: "advanced",
      source: { file: "mozart-k458-menuetto.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "haydn-op1no1-menuetto",
      title: {
        es: "Cuarteto Op. 1 n.º 1 «La caza» — II. Minueto (violín I)",
        en: "Quartet Op. 1 No. 1 “La chasse” — II. Menuetto (violin I)",
      },
      composer: "Joseph Haydn",
      level: "advanced",
      source: { file: "haydn-op1no1-menuetto.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
    {
      slug: "beethoven-op18no1-scherzo",
      title: {
        es: "Cuarteto Op. 18 n.º 1 — III. Scherzo (violín I)",
        en: "Quartet Op. 18 No. 1 — III. Scherzo (violin I)",
      },
      composer: "Ludwig van Beethoven",
      level: "advanced",
      source: { file: "beethoven-op18no1-scherzo.mxl", partIndex: 0 },
      credit: GUTENBERG,
    },
  ];
}
