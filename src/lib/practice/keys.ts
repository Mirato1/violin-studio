/**
 * Judging what is played on a MIDI keyboard against a piano score: the counterpart of intonation
 * for an instrument whose pitches are fixed. Each note of the score that must be struck waits for
 * a key of the same pitch near its onset; a key that matches nothing is a wrong key.
 * Pure (no DOM, no audio), positions in quarter notes like the timeline.
 */

export type KeyVerdict = "right" | "early" | "late" | "missed";

/** The hand(s) the player takes: whatever the guide leaves out. */
export type PlayerHands = "both" | "right" | "left";

export interface KeyNote {
  id: string;
  midi: number;
  /** Onset, in quarters. */
  start: number;
  /** 1 is the right hand; anything below it on the grand staff is the left. */
  staff: number;
}

export interface KeyResults {
  /** How each expected note went, by note id. Notes not reached yet are absent. */
  verdicts: Record<string, KeyVerdict>;
  /** Wrong keys, counted on the expected note nearest in time. */
  wrong: Record<string, number>;
  /** All the wrong keys, including any that had no note to be counted on. */
  wrongKeys: number;
}

export type KeyOutcome =
  | { kind: "hit"; id: string; verdict: KeyVerdict }
  /** Played just before a loop wraps, for a note at its start: judged when the next pass begins. */
  | { kind: "carried" }
  | { kind: "wrong"; id: string | null };

/** A key this close to the onset is on time. */
export const TIGHT_SECONDS = 0.15;
/** Further than this from every note of its pitch, a key is a wrong key (and the note is missed). */
export const WIDE_SECONDS = 0.35;
/** At slow tempi the windows grow with the beat (these fractions of a quarter), up to the caps. */
const TIGHT_OF_QUARTER = 0.15;
const WIDE_OF_QUARTER = 0.35;
const TIGHT_MAX_SECONDS = 0.25;
const WIDE_MAX_SECONDS = 0.6;

const EPSILON = 1e-6;

/**
 * The tolerance windows at a tempo, in seconds and in quarters. From ♩ = 60 up they are the fixed
 * ±150 / ±350 ms; below that a beat lasts long enough that the same slip is a smaller part of it,
 * so they widen in proportion, to at most ±250 / ±600 ms.
 */
export function keyWindows(bpm: number) {
  const quarter = 60 / Math.max(1, bpm);
  const tightSeconds = Math.min(TIGHT_MAX_SECONDS, Math.max(TIGHT_SECONDS, quarter * TIGHT_OF_QUARTER));
  const wideSeconds = Math.min(WIDE_MAX_SECONDS, Math.max(WIDE_SECONDS, quarter * WIDE_OF_QUARTER));
  return { tightSeconds, wideSeconds, tight: tightSeconds / quarter, wide: wideSeconds / quarter };
}

/** The hand(s) left to the player by what the guide plays. Playing along with both hands of the guide counts too. */
export function playerHands(guide: "both" | "right" | "left" | "none"): PlayerHands {
  return guide === "right" ? "left" : guide === "left" ? "right" : "both";
}

const inHand = (note: KeyNote, hands: PlayerHands) => hands === "both" || (hands === "right") === (note.staff <= 1);

/**
 * One judge per piece. `begin` starts from nothing; `loop` starts a new pass that judges every
 * note again, replacing what the previous pass said about it as the music gets there.
 */
export class KeyJudge {
  private all: KeyNote[];
  private notes: KeyNote[] = [];
  /** The hand(s) being judged. */
  hands: PlayerHands = "both";
  private from = 0;
  private until = Infinity;
  private looping = false;
  private pass = 0;
  /** Index of the first note that has not been given up as missed in this pass. */
  private next = 0;
  private matched = new Set<string>();
  private verdicts = new Map<string, KeyVerdict>();
  /** The pass in which each verdict was given. */
  private judgedIn = new Map<string, number>();
  private wrong = new Map<string, { pass: number; count: number }>();
  private stray = 0;
  private carried: { midi: number; q: number; bpm: number }[] = [];

  /**
   * @param notes every pitched note of the score
   * @param tied ids of notes tied from the previous one: they are held, not struck, so never expected
   */
  constructor(notes: KeyNote[], hands: PlayerHands = "both", tied: ReadonlySet<string> = new Set()) {
    this.all = notes.filter((n) => !tied.has(n.id)).sort((a, b) => a.start - b.start);
    this.setHands(hands);
  }

  /**
   * Change the hand(s) being judged, with playback at quarter position `q`. What was said about notes
   * that are no longer expected is dropped, and a hand that joins is only expected from `q` on.
   */
  setHands(hands: PlayerHands, q = this.from) {
    this.hands = hands;
    this.notes = this.all.filter((n) => inHand(n, hands));
    const kept = new Set(this.notes.map((n) => n.id));
    for (const map of [this.verdicts, this.judgedIn, this.wrong]) {
      for (const id of [...map.keys()]) if (!kept.has(id)) map.delete(id);
    }
    for (const id of [...this.matched]) if (!kept.has(id)) this.matched.delete(id);
    this.next = this.firstAt(q);
  }

  /** Whether there is anything to judge (the player's hand has notes). */
  get active() {
    return this.notes.length > 0;
  }

  /** The stretch being played: from where playback started (or the loop) up to the loop's end. */
  setRange(from: number, until = Infinity, looping = false) {
    this.from = from;
    this.until = until;
    this.looping = looping && Number.isFinite(until);
  }

  /** Playback starts from stop: forget everything. */
  begin(from = 0, until = Infinity, looping = false) {
    this.setRange(from, until, looping);
    this.pass = 0;
    this.matched.clear();
    this.verdicts.clear();
    this.judgedIn.clear();
    this.wrong.clear();
    this.stray = 0;
    this.carried = [];
    this.next = this.firstAt(from);
  }

  private firstAt(q: number) {
    let i = 0;
    while (i < this.notes.length && this.notes[i].start < q - EPSILON) i++;
    return i;
  }

  private inRange(note: KeyNote) {
    return note.start >= this.from - EPSILON && note.start < this.until - EPSILON;
  }

  private judge(note: KeyNote, verdict: KeyVerdict) {
    this.verdicts.set(note.id, verdict);
    this.judgedIn.set(note.id, this.pass);
    // Wrong keys counted on this note in an earlier pass belong to a performance that was replaced.
    const wrong = this.wrong.get(note.id);
    if (wrong && wrong.pass < this.pass) this.wrong.delete(note.id);
  }

  /** The unmatched note of this pitch nearest to `q`, within `reach` quarters. */
  private candidate(midi: number, q: number, reach: number, eligible: (note: KeyNote) => boolean) {
    let best: KeyNote | null = null;
    for (const note of this.notes) {
      if (note.start > q + reach) break;
      if (note.midi !== midi || note.start < q - reach || !this.inRange(note) || !eligible(note)) continue;
      if (!best || Math.abs(note.start - q) < Math.abs(best.start - q)) best = note;
    }
    return best;
  }

  private hit(note: KeyNote, q: number, tight: number): KeyOutcome {
    const offset = q - note.start;
    const verdict: KeyVerdict = Math.abs(offset) <= tight + EPSILON ? "right" : offset < 0 ? "early" : "late";
    this.judge(note, verdict);
    this.matched.add(note.id);
    return { kind: "hit", id: note.id, verdict };
  }

  /**
   * A key went down at quarter position `q` (already corrected for latency), at tempo `bpm`.
   * Returns null when nothing is being judged.
   */
  noteOn(midi: number, q: number, bpm: number): KeyOutcome | null {
    if (!this.active) return null;
    const { tight, wide } = keyWindows(bpm);
    const reach = wide + EPSILON;
    // Played during the count-in, well before the music: not part of the performance.
    if (q < this.from - reach) return null;

    const now = this.candidate(midi, q, reach, (n) => !this.matched.has(n.id));
    if (now) return this.hit(now, q, tight);

    if (this.looping) {
      const length = this.until - this.from;
      // Just after the wrap: a late key for a note at the end of the pass that has just finished.
      if (this.pass > 0 && q - reach <= this.from) {
        const before = this.candidate(
          midi,
          q + length,
          reach,
          (n) => this.verdicts.get(n.id) === "missed" && this.judgedIn.get(n.id) === this.pass - 1
        );
        if (before) {
          this.verdicts.set(before.id, "late");
          return { kind: "hit", id: before.id, verdict: "late" };
        }
      }
      // Just before the wrap: an early key for a note at the start of the pass about to begin.
      if (q + reach >= this.until && this.candidate(midi, q - length, reach, () => true)) {
        this.carried.push({ midi, q: q - length, bpm });
        return { kind: "carried" };
      }
    }

    // A wrong key: counted on the expected note nearest in time, whatever its pitch.
    let nearest: KeyNote | null = null;
    for (const note of this.notes) {
      if (!this.inRange(note)) continue;
      if (!nearest || Math.abs(note.start - q) < Math.abs(nearest.start - q)) nearest = note;
      else if (note.start > q) break;
    }
    if (!nearest) {
      this.stray++;
      return { kind: "wrong", id: null };
    }
    const entry = this.wrong.get(nearest.id);
    if (entry && entry.pass === this.pass) entry.count++;
    else this.wrong.set(nearest.id, { pass: this.pass, count: 1 });
    return { kind: "wrong", id: nearest.id };
  }

  /** Playback reached `q`: notes whose window has closed without their key are missed. Returns whether any was. */
  advance(q: number, bpm: number): boolean {
    const { wide } = keyWindows(bpm);
    return this.giveUp((note) => note.start + wide < q);
  }

  private giveUp(due: (note: KeyNote) => boolean): boolean {
    let changed = false;
    while (this.next < this.notes.length) {
      const note = this.notes[this.next];
      if (note.start >= this.until - EPSILON || !due(note)) break;
      if (!this.matched.has(note.id) && this.inRange(note)) {
        this.judge(note, "missed");
        changed = true;
      }
      this.next++;
    }
    return changed;
  }

  /** The end of the stretch was reached (the piece ended, or the loop is about to wrap): what is left was missed. */
  finish() {
    this.giveUp(() => true);
  }

  /** The loop wrapped: close the pass and start judging again from its beginning. */
  loop() {
    this.finish();
    this.pass++;
    this.matched.clear();
    this.stray = 0;
    this.next = this.firstAt(this.from);
    const carried = this.carried;
    this.carried = [];
    for (const key of carried) this.noteOn(key.midi, key.q, key.bpm);
  }

  results(): KeyResults {
    const wrong: Record<string, number> = {};
    let wrongKeys = this.stray;
    for (const [id, entry] of this.wrong) {
      wrong[id] = entry.count;
      wrongKeys += entry.count;
    }
    return { verdicts: Object.fromEntries(this.verdicts), wrong, wrongKeys };
  }
}

/** The numbers of the summary: notes judged so far, how many were right on time, and the wrong keys. */
export function keySummary(results: KeyResults) {
  const verdicts = Object.values(results.verdicts);
  return { total: verdicts.length, right: verdicts.filter((v) => v === "right").length, wrong: results.wrongKeys };
}
