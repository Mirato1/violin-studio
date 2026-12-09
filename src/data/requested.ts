import type { CatalogEntry } from "./catalog";

/**
 * Requested themes written in the compact melody format.
 * (The longer requested works are files: see the end of `moreWorks()` in works.ts.)
 */
export function requestedPieces(): CatalogEntry[] {
  return [
    {
      slug: "brahms-violin-concerto-theme",
      title: {
        es: "Concierto para violín, Op. 77 — I. Tema principal",
        en: "Violin Concerto, Op. 77 — I. Main theme",
      },
      composer: "Johannes Brahms",
      level: "beginner",
      theme: true,
      // The opening theme as given in the Japanese Wikipedia article on the concerto (music example 1-1,
      // revision 109935347, CC BY-SA 4.0), an octave higher: there it is in the alto clef, as the violas play it.
      credit: "Wikipedia (ja), «ヴァイオリン協奏曲 (ブラームス)», CC BY-SA 4.0 · adapted",
      source: {
        melody: {
          fifths: 2,
          mode: "major",
          time: [3, 4],
          tempo: 112,
          bars:
            "D5h. | (F#5q D5q B4q) | (A4h F#4q) | (A4q D5q F#5q) | (A5h F#5q) | (D5q A4q) F#5q!a | E5h.~ | E5h.",
        },
      },
    },
  ];
}
