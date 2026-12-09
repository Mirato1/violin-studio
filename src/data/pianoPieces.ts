import type { CatalogEntry } from "./catalog";
import { EXERCISES, type PianoExercise } from "@/lib/piano/exercises";
import type { PianoScore } from "@/lib/score/pianoScore";

/**
 * First piano pieces on a grand staff, from easiest to hardest: one hand at a time in the C position,
 * then both hands with a held bass, then the three main chords in the left hand, and the first scales.
 * Public-domain tunes in simple arrangements written for this app. Finger numbers (1 = thumb in both
 * hands) are on the first notes and wherever the hand moves.
 */

interface Arrangement {
  slug: string;
  es: string;
  en: string;
  composer: string;
  /** Key signature; every piece here is in a major key. */
  fifths?: number;
  time?: [number, number];
  tempo: number;
  right: string;
  left: string;
}

const piece = ({ slug, es, en, composer, fifths = 0, time = [4, 4], tempo, right, left }: Arrangement): CatalogEntry => {
  const score: PianoScore = { fifths, mode: "major", time, tempo, bars: right, left };
  return { slug: `piano-${slug}`, title: { es, en }, composer, level: "beginner", instrument: "piano", source: { melody: score } };
};

/** `count` bars of rest in 4/4. */
const wait = (count: number) => Array(count).fill("rw").join(" | ");
const join = (...lines: string[]) => lines.join(" | ");

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/**
 * A one-octave major scale from the fingering tables of the keyboard page: the right hand alone,
 * the left hand alone, then both. Alone, every note going up carries its finger; after that only
 * the turn at the top and the places where the thumb passes do.
 */
function scale(exercise: PianoExercise, tonic: string, fifths: number, es: string, en: string): CatalogEntry {
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];

  const hand = ({ notes, fingers }: PianoExercise["right"], everyFinger: boolean) => {
    const first = LETTERS.indexOf(tonic);
    const tokens = order.map((degree, j) => {
      const letter = (first + degree) % 7;
      const alter = ((((notes[degree] - NATURAL[letter]) % 12) + 18) % 12) - 6;
      const octave = (notes[degree] - alter - NATURAL[letter]) / 12 - 1;
      const finger = fingers[degree];
      const moved = j === 0 || j === 8 || Math.abs(finger - fingers[order[j - 1]]) !== 1;
      const mark = moved || (everyFinger && j < 8) ? `!${finger}` : "";
      return `${LETTERS[letter]}${alter === 1 ? "#" : alter === -1 ? "b" : ""}${octave}${j === order.length - 1 ? "h" : "q"}${mark}`;
    });
    return [tokens.slice(0, 4), tokens.slice(4, 8), tokens.slice(8, 12), tokens.slice(12)].map((bar) => bar.join(" ")).join(" | ");
  };

  return piece({
    slug: `scale-${exercise.id}`,
    es: `Escala de ${es}: manos separadas y juntas`,
    en: `${en} scale: hands separately, then together`,
    composer: "",
    fifths,
    tempo: 72,
    right: join(hand(exercise.right, true), wait(4), hand(exercise.right, false)),
    left: join(wait(4), hand(exercise.left, true), hand(exercise.left, false)),
  });
}

export function pianoPieces(): CatalogEntry[] {
  const exercise = (id: PianoExercise["id"]) => EXERCISES.find((e) => e.id === id)!;

  const odeA = "E4q!3 E4q F4q G4q | G4q F4q E4q D4q | C4q!1 C4q D4q E4q | ";
  const odeRight = join(
    odeA + "E4q. D4e D4h",
    odeA + "D4q. C4e C4h",
    "D4q!2 D4q E4q C4q | D4q E4e F4e E4q C4q | D4q E4e F4e E4q D4q | C4q D4q rh",
    odeA + "D4q. C4e C4h"
  );

  const maryRight = "E4q!3 D4q C4q D4q | E4q E4q E4h | D4q D4q D4h | E4q G4q!5 G4h | E4q!3 D4q C4q D4q | E4q E4q E4q E4q | D4q D4q E4q D4q | C4w";
  const maryLeft = "E3q!3 D3q C3q D3q | E3q E3q E3h | D3q D3q D3h | E3q G3q!1 G3h | E3q!3 D3q C3q D3q | E3q E3q E3q E3q | D3q D3q E3q D3q | C3w";

  const moonA = "C4q!1 C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w";

  const twinkleA = "C4q!1 C4q G4q!4 G4q | A4q!5 A4q G4h | F4q!4 F4q E4q E4q | D4q D4q C4h";
  const twinkleB = "G4q!5 G4q F4q F4q | E4q E4q D4h";

  const fifth = "[C3 G3]w";
  const jingleOpening = "E4q!3 E4q E4h | E4q E4q E4h | E4q G4q!5 C4q.!1 D4e | E4w";

  const susannaLine = "E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q ";
  const chordC = "[C3 E3 G3]";
  const chordG7 = "[B2 F3 G3]";
  const chordF = "[C3 F3 A3]";

  const graceG = "[G2 B2 D3]";
  const graceC = "[G2 C3 E3]";
  const graceD7 = "[F#2 C3 D3]";

  return [
    // ── One hand at a time, C position ──────────────────────────────────────
    piece({
      slug: "five-fingers",
      es: "Cinco dedos en do: cada mano y las dos juntas",
      en: "Five fingers in C: each hand, then both",
      composer: "Violin Studio",
      tempo: 84,
      right: join("C4q!1 D4q!2 E4q!3 F4q!4 | G4q!5 F4q E4q D4q | C4w", wait(3), "C4q!1 D4q E4q F4q | G4q!5 F4q E4q D4q | C4w"),
      left: join(wait(3), "C3q!5 D3q!4 E3q!3 F3q!2 | G3q!1 F3q E3q D3q | C3w", "C3q!5 D3q E3q F3q | G3q!1 F3q E3q D3q | C3w"),
    }),
    piece({
      slug: "ode-to-joy",
      es: "Oda a la alegría: la melodía",
      en: "Ode to Joy: the melody",
      composer: "Ludwig van Beethoven",
      tempo: 96,
      right: odeRight,
      // The one note below the right hand's position goes to the left thumb.
      left: join(wait(11), "rh G3h!1", wait(4)),
    }),
    piece({
      slug: "mary-had-a-little-lamb",
      es: "Mary tenía un corderito: primero la derecha, después la izquierda",
      en: "Mary Had a Little Lamb: right hand, then left hand",
      composer: "Tradicional",
      tempo: 96,
      right: join(maryRight, wait(8)),
      left: join(wait(8), maryLeft),
    }),
    piece({
      slug: "au-clair-de-la-lune",
      es: "Au clair de la lune: las manos se turnan",
      en: "Au clair de la lune: the hands take turns",
      composer: "Tradicional francesa",
      tempo: 92,
      // Both thumbs share middle C: the left hand takes the notes below it.
      right: join(moonA, moonA, "D4q!2 D4q D4q D4q | rw | D4q C4q rh | rw", moonA),
      left: join(wait(8), "rw | A3h!3 A3h | rh B3q!2 A3q | G3w!4", wait(4)),
    }),

    // ── Hands together over a held bass ─────────────────────────────────────
    piece({
      slug: "ode-to-joy-bass",
      es: "Oda a la alegría: con bajo en la izquierda",
      en: "Ode to Joy: with a left-hand bass",
      composer: "Ludwig van Beethoven",
      tempo: 92,
      right: odeRight,
      left: join(
        "C3w!5 | G3w!1 | C3w | G3w",
        "C3w | G3w | C3w | G3h C3h",
        "G3h!1 C3h!5 | G3h C3h | G3w | C3h G3h",
        "C3w | G3w | C3w | G3h C3h"
      ),
    }),
    piece({
      slug: "twinkle",
      es: "Estrellita (Ah, vous dirai-je, maman)",
      en: "Twinkle, Twinkle, Little Star",
      composer: "Tradicional francesa",
      tempo: 100,
      right: join(twinkleA, twinkleB, twinkleB, twinkleA),
      left: join(
        "C3w!5 | F3h!2 C3h!5 | F3h C3h | G3h!1 C3h",
        "C3h F3h | C3h G3h | C3h F3h | C3h G3h",
        "C3w | F3h C3h | F3h C3h | G3h C3h"
      ),
    }),
    piece({
      slug: "frere-jacques",
      es: "Frère Jacques",
      en: "Frère Jacques",
      composer: "Tradicional francesa",
      tempo: 92,
      right: join(
        "C4q!1 D4q E4q C4q | C4q D4q E4q C4q | E4q!3 F4q G4h | E4q F4q G4h",
        "G4e!4 A4e!5 G4e F4e E4q C4q!1 | G4e!4 A4e G4e F4e E4q C4q | C4q!2 G3q!1 C4h | C4q G3q C4h"
      ),
      // The right hand needs the G in the last two bars, so the fifth becomes a single C.
      left: join("[C3!5 G3!1]w", fifth, fifth, fifth, fifth, fifth, "C3w | C3w"),
    }),
    piece({
      slug: "lightly-row",
      es: "Hänschen klein",
      en: "Hänschen klein (Lightly Row)",
      composer: "Tradicional alemana",
      tempo: 96,
      right: join(
        "G4q!5 E4q!3 E4h | F4q!4 D4q!2 D4h | C4q!1 D4q E4q F4q | G4q G4q G4h",
        "G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w",
        "D4q!2 D4q D4q D4q | D4q E4q F4h | E4q!3 E4q E4q E4q | E4q F4q G4h",
        "G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w"
      ),
      left: join("C3w!5 | G3w!1 | C3w | C3w", "C3w | G3w | C3w | C3w", "G3w | G3w | C3w | C3w", "C3w | G3w | C3w | C3w"),
    }),
    piece({
      slug: "jingle-bells",
      es: "Jingle Bells (estribillo)",
      en: "Jingle Bells (chorus)",
      composer: "James Lord Pierpont",
      tempo: 108,
      right: join(
        jingleOpening,
        "F4q!4 F4q F4q. F4e | F4q E4q E4q E4e E4e | E4q D4q D4q E4q | D4h G4h!5",
        jingleOpening,
        "F4q!4 F4q F4q. F4e | F4q E4q E4q E4e E4e | G4q!5 G4q F4q D4q | C4w"
      ),
      left: join("[C3!5 G3!1]w", fifth, fifth, fifth, "F3w!2", "[C3!5 G3!1]w", "G3w!1 | G3w", fifth, fifth, fifth, fifth, "F3w", fifth, "G3w", fifth),
    }),

    // ── The three main chords in the left hand ──────────────────────────────
    piece({
      slug: "oh-susanna",
      es: "Oh! Susanna",
      en: "Oh! Susanna",
      composer: "Stephen Foster",
      tempo: 104,
      right:
        "C4e!1 D4e!2 | E4q!3 G4q!4 G4q. A4e!5 | G4q E4q C4q. D4e | E4q E4q D4q C4q | D4h. C4e D4e | " +
        susannaLine +
        "D4q | C4h. rq | F4h!4 F4h | A4q!5 A4h A4q | G4q!4 G4q E4q!3 C4q!1 | D4h. C4e D4e | " +
        susannaLine +
        "D4q | C4h.",
      left: join(
        "rq",
        `[C3!5 E3!3 G3!1]w | ${chordC}w | ${chordC}w | [B2!5 F3!2 G3!1]w`,
        `${chordC}w | ${chordC}w | ${chordC}h ${chordG7}h | ${chordC}h. rq`,
        `[C3!5 F3!2 A3!1]w | ${chordF}w | ${chordC}w | ${chordG7}w`,
        `${chordC}w | ${chordC}w | ${chordC}h ${chordG7}h | ${chordC}h.`
      ),
    }),
    piece({
      slug: "amazing-grace",
      es: "Amazing Grace",
      en: "Amazing Grace",
      composer: "Tradicional («New Britain»)",
      fifths: 1,
      time: [3, 4],
      tempo: 80,
      right: join(
        "D4q!1",
        "G4h!3 (B4e!5 G4e) | B4h A4q | G4h E4q!2 | D4h!1 D4q",
        "G4h!2 (B4e!4 G4e) | B4h (A4e B4e) | D5h.~!5 | D5h B4q",
        "D5h (B4e G4e) | B4h!5 A4q | G4h E4q | D4h D4q",
        "G4h!3 (B4e G4e) | B4h A4q | G4h.~ | G4h"
      ),
      left: join(
        "rq",
        `[G2!5 B2!3 D3!1]h. | ${graceG}h. | [G2!5 C3!2 E3!1]h. | ${graceG}h.`,
        `${graceG}h. | ${graceG}h. | [F#2!5 C3 D3]h. | ${graceD7}h.`,
        `${graceG}h. | ${graceG}h. | ${graceC}h. | ${graceG}h.`,
        `${graceG}h. | ${graceG}h ${graceD7}q | ${graceG}h. | ${graceG}h`
      ),
    }),

    // ── First scales ────────────────────────────────────────────────────────
    scale(exercise("c-major"), "C", 0, "do mayor", "C major"),
    scale(exercise("g-major"), "G", 1, "sol mayor", "G major"),
    scale(exercise("f-major"), "F", -1, "fa mayor", "F major"),
  ];
}
