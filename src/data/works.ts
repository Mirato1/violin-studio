import type { CatalogEntry } from "./catalog";

/** The Mozart, Haydn and Beethoven quartets of the music21 corpus are Project Gutenberg's public-domain encodings. */
const GUTENBERG = "Project Gutenberg · music21 corpus";
/** Encodings Michael Scott Asato Cuthbert released as CC0: no credit is required, it is given as a courtesy. */
const CUTHBERT_CC0 = "Michael Scott Asato Cuthbert, CC0 · music21 corpus";
/** Mutopia's edition of Winter is CC BY-SA 3.0: the converted files carry the same licence. */
const MUTOPIA_WINTER = "Mutopia Project (no. 351), CC BY-SA 3.0 · adapted";
/** The melody line only (part «Acc. 1», top notes) of his arrangements, which he licenses as Creative Commons Attribution. */
const DE_BRA = "arr. Paul De Bra (de-bra.nl), CC BY · melody only, adapted";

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
    // Requested repertoire, converted from Mutopia Project editions (each file states its source and licence).
    {
      slug: "vivaldi-winter-largo",
      title: {
        es: "El invierno, Op. 8 n.º 4 — II. Largo (violín solista)",
        en: "Winter, Op. 8 No. 4 — II. Largo (solo violin)",
      },
      composer: "Antonio Vivaldi",
      level: "intermediate",
      source: { file: "vivaldi-winter-largo.mxl", partIndex: 0 },
      credit: MUTOPIA_WINTER,
    },
    {
      slug: "tchaikovsky-violin-concerto-theme",
      title: {
        es: "Concierto para violín, Op. 35 — I. Tema principal",
        en: "Violin Concerto, Op. 35 — I. Main theme",
      },
      composer: "Pyotr Ilyich Tchaikovsky",
      level: "intermediate",
      theme: true,
      source: { file: "tchaikovsky-violin-concerto-theme.mxl", partIndex: 0 },
      credit: "Mutopia Project · Will Oram, Public Domain",
    },
    {
      slug: "pachelbel-canon-violin1",
      title: { es: "Canon en re mayor (violín I, completo)", en: "Canon in D (violin I, complete)" },
      composer: "Johann Pachelbel",
      level: "intermediate",
      source: { file: "pachelbel-canon-violin1.mxl", partIndex: 0 },
      credit: "Mutopia Project · Michael Fischer v. Mollard, CC BY 4.0 · adapted",
    },
    {
      slug: "bach-invention-13",
      title: {
        es: "Invención n.º 13 en la menor, BWV 784 (voz superior)",
        en: "Invention No. 13 in A minor, BWV 784 (upper voice)",
      },
      composer: "J. S. Bach",
      level: "intermediate",
      source: { file: "bach-invention-13.mxl", partIndex: 0 },
      credit: "Mutopia Project · Allen Garvin, Public Domain",
    },
    {
      slug: "bach-bwv1007-prelude-violin",
      title: {
        es: "Suite para violonchelo n.º 1, BWV 1007 — Preludio (para violín, en re mayor)",
        en: "Cello Suite No. 1, BWV 1007 — Prelude (for violin, in D major)",
      },
      composer: "J. S. Bach",
      level: "intermediate",
      source: { file: "bach-bwv1007-prelude-violin.mxl", partIndex: 0 },
      credit: "Mutopia Project · Andreas Scherer, Public Domain",
    },
    {
      slug: "vivaldi-op3-no6-allegro",
      title: {
        es: "Concierto en la menor, Op. 3 n.º 6 (RV 356) — I. Allegro (violín solista)",
        en: "Concerto in A minor, Op. 3 No. 6 (RV 356) — I. Allegro (solo violin)",
      },
      composer: "Antonio Vivaldi",
      level: "intermediate",
      source: { file: "vivaldi-op3-no6-allegro.mxl", partIndex: 0 },
      credit: "Mutopia Project · Felix Janda, Public Domain",
    },
    {
      slug: "mozart-k525-allegro",
      title: {
        es: "Eine kleine Nachtmusik, K. 525 — I. Allegro (violín I, completo)",
        en: "Eine kleine Nachtmusik, K. 525 — I. Allegro (violin I, complete)",
      },
      composer: "W. A. Mozart",
      level: "advanced",
      source: { file: "mozart-k525-allegro.mxl", partIndex: 0 },
      credit: "Mutopia Project · Mike Blackstock, Public Domain",
    },
    {
      slug: "bach-bwv1006-gavotte-en-rondeau",
      title: {
        es: "Partita n.º 3 en mi mayor, BWV 1006 — III. Gavotte en Rondeau",
        en: "Partita No. 3 in E major, BWV 1006 — III. Gavotte en Rondeau",
      },
      composer: "J. S. Bach",
      level: "advanced",
      source: { file: "bach-bwv1006-gavotte-en-rondeau.mxl", partIndex: 0 },
      credit: "Mutopia Project · Hajo Dezelski, CC BY-SA 3.0 · adapted",
    },
    {
      slug: "vivaldi-winter-allegro",
      title: {
        es: "El invierno, Op. 8 n.º 4 — I. Allegro non molto (violín solista)",
        en: "Winter, Op. 8 No. 4 — I. Allegro non molto (solo violin)",
      },
      composer: "Antonio Vivaldi",
      level: "advanced",
      source: { file: "vivaldi-winter-allegro.mxl", partIndex: 0 },
      credit: MUTOPIA_WINTER,
    },
    // Melody lines taken from Paul De Bra's arrangements for accordion ensemble (CC BY: his name must stay).
    {
      slug: "dvorak-humoresque",
      title: {
        es: "Humoresque, Op. 101 n.º 7 (melodía, en sol mayor)",
        en: "Humoresque, Op. 101 No. 7 (melody, in G major)",
      },
      composer: "Antonín Dvořák",
      level: "advanced",
      source: { file: "dvorak-humoresque.mxl", partIndex: 0 },
      credit: DE_BRA,
    },
    {
      slug: "monti-csardas",
      title: { es: "Csárdás (melodía del violín)", en: "Csárdás (violin melody)" },
      composer: "Vittorio Monti",
      level: "advanced",
      source: { file: "monti-csardas.mxl", partIndex: 0 },
      credit: DE_BRA,
    },
  ];
}
