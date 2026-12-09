/** Questions for the staff → key drill: a note on the treble or bass staff, answered on the keyboard. */

export type Clef = "treble" | "bass";
export type ClefChoice = Clef | "both";
export type ReadingRange = "staff" | "ledger";

export interface ReadingSettings {
  clef: ClefChoice;
  range: ReadingRange;
  /** Ask black keys too, written with a sharp or a flat. */
  accidentals: boolean;
}

export interface ReadingQuestion {
  midi: number;
  clef: Clef;
  /** Spell a black key as a flat (true) or a sharp (false). */
  flats: boolean;
}

export const CLEF_CHOICES: ClefChoice[] = ["treble", "bass", "both"];
export const RANGES: ReadingRange[] = ["staff", "ledger"];

/**
 * Lowest and highest note asked, both natural. Everything fits the on-screen keyboard (C3–C6):
 * - treble, inside the staff: E4 (1st line) to F5 (5th line);
 * - treble, with ledger lines: middle C to C6 (two ledger lines above);
 * - bass, inside the staff: C3 (2nd space) to A3 (5th line) — the lines below C3 have no key here;
 * - bass, with ledger lines: C3 to E4 (two ledger lines above; middle C is the first).
 */
export const READING_RANGES: Record<Clef, Record<ReadingRange, [number, number]>> = {
  treble: { staff: [64, 77], ledger: [60, 84] },
  bass: { staff: [48, 57], ledger: [48, 64] },
};

const BLACK = [1, 3, 6, 8, 10];
export const isBlackKey = (midi: number) => BLACK.includes(((midi % 12) + 12) % 12);

/** Every note a setting can ask, per clef. */
export function readingPool(settings: ReadingSettings): { midi: number; clef: Clef }[] {
  const clefs: Clef[] = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const pool: { midi: number; clef: Clef }[] = [];
  for (const clef of clefs) {
    const [low, high] = READING_RANGES[clef][settings.range];
    for (let midi = low; midi <= high; midi++) {
      if (settings.accidentals || !isBlackKey(midi)) pool.push({ midi, clef });
    }
  }
  return pool;
}

/** A new question, never the same note on the same staff twice in a row. */
export function nextQuestion(settings: ReadingSettings, previous: ReadingQuestion | null, random: () => number = Math.random): ReadingQuestion {
  // With "both", pick the clef first so the short bass range is asked as often as the treble.
  const clefs: Clef[] = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const clef = clefs[Math.floor(random() * clefs.length)];
  const pool = readingPool({ ...settings, clef }).filter((q) => !(previous && q.midi === previous.midi && q.clef === previous.clef));
  const pick = pool[Math.floor(random() * pool.length)];
  return { ...pick, flats: isBlackKey(pick.midi) && random() < 0.5 };
}
