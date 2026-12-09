/**
 * Piano pieces written in code: the compact melody format on two staves.
 *
 * `bars` is the right hand (treble staff) and `left` the left hand (bass staff), bar for bar, in the
 * syntax of `melody.ts`. Both hands must fill every bar with the same length; a hand that waits
 * writes a rest ("rw" in 4/4, "rh." in 3/4), engraved as a whole-bar rest.
 *
 * One hand may play several notes at once, written in brackets with the length after them:
 *   "[C3 E3 G3]w"   "[C3 G3]h."   with a finger per note: "[C3!5 E3!3 G3!1]w"
 * Fingers are "!1".."!5" (1 is the thumb in both hands).
 */
import {
  ACCIDENTAL,
  DIVISIONS,
  TYPE,
  beams,
  checkSlurs,
  keyAlterations,
  markNotations,
  parseToken,
  type Melody,
  type Token,
} from "./melody";

export interface PianoScore extends Melody {
  /** The left hand, bar for bar with `bars` (the right hand). */
  left: string;
}

export const isPianoScore = (melody: Melody): melody is PianoScore => typeof (melody as PianoScore).left === "string";

/** What sounds at one moment in one hand: a note, a rest, or the notes of a chord from the bottom up. */
type Event = Token[];

const EVENT_RE = /\(?\[[^\]]*\]\S*|\S+/g;
const CHORD_RE = /^\[([^\]]+)\]([whqes]\.?~?)((?:![a-z0-9]+)*)$/;
const CHORD_NOTE_RE = /^([A-G](?:##|#|bb|b)?\d)((?:![0-5])?)$/;

function parseEvent(raw: string): Event {
  const chord = CHORD_RE.exec(raw);
  if (!chord) {
    if (raw.includes("[") || raw.includes("]")) throw new Error(`Bad chord: ${raw}`);
    return [parseToken(raw)];
  }
  const [, inside, length, marks] = chord;
  const notes = inside.trim().split(/\s+/);
  if (notes.length < 2) throw new Error(`A chord needs at least two notes: ${raw}`);
  return notes.map((note, i) => {
    const m = CHORD_NOTE_RE.exec(note);
    if (!m) throw new Error(`Bad chord note "${note}" in ${raw}`);
    // Marks after the bracket (an accent, a fermata) are written once, on the lowest note.
    return parseToken(m[1] + length + (i === 0 ? marks : "") + m[2]);
  });
}

function parseHand(bars: string): Event[][] {
  const parsed = bars
    .split("|")
    .map((bar) => bar.trim())
    .filter(Boolean)
    .map((bar) => (bar.match(EVENT_RE) ?? []).map(parseEvent));
  checkSlurs(parsed.flat().map((event) => event[0]));
  return parsed;
}

const barLength = (events: Event[]) => events.reduce((sum, event) => sum + event[0].length, 0);

/** Length of every bar in each hand, in sixteenths: what a piece is checked against. */
export function pianoBarLengths(score: PianoScore): { right: number[]; left: number[] } {
  return { right: parseHand(score.bars).map(barLength), left: parseHand(score.left).map(barLength) };
}

interface HandState {
  staff: 1 | 2;
  /** Pitches ("C4") tied over from the previous note or chord of this hand. */
  tied: Set<string>;
}

function handXml(events: Event[], full: number, beatLength: number, keyAlter: Record<string, number>, hand: HandState): string {
  const { staff } = hand;
  const place = `<voice>${staff}</voice>`;
  const onStaff = `<staff>${staff}</staff>`;

  // A hand that waits for the whole bar gets the centred rest, whatever the metre.
  if (events.length === 1 && events[0][0].rest && events[0][0].length === full) {
    hand.tied = new Set();
    return `<note><rest measure="yes"/><duration>${full}</duration>${place}${onStaff}</note>`;
  }

  const inBar = new Map<string, number>();
  const beamMap = beams(
    events.map((event) => event[0]),
    beatLength
  );
  const out: string[] = [];

  events.forEach((event, i) => {
    const first = event[0];
    const type = `<type>${TYPE[first.dur]}</type>${first.dotted ? "<dot/>" : ""}`;
    if (first.rest) {
      out.push(`<note><rest/><duration>${first.length}</duration>${place}${type}${onStaff}</note>`);
      hand.tied = new Set();
      return;
    }
    const beam = (beamMap.get(i) ?? []).map((v, level) => `<beam number="${level + 1}">${v}</beam>`).join("");
    const tiedNext = new Set<string>();

    event.forEach((t, k) => {
      const key = `${t.step}${t.octave}`;
      const continuesTie = hand.tied.has(key);
      const showAccidental = t.alter !== (inBar.get(key) ?? keyAlter[t.step]) && !continuesTie;
      inBar.set(key, t.alter);
      if (t.tie) tiedNext.add(key);

      const ties = [continuesTie ? "stop" : null, t.tie ? "start" : null].filter(Boolean) as string[];
      const inside = ties.map((x) => `<tied type="${x}"/>`).join("") + markNotations(t, staff, staff === 2);
      out.push(
        `<note>${k > 0 ? "<chord/>" : ""}<pitch><step>${t.step}</step>${t.alter ? `<alter>${t.alter}</alter>` : ""}<octave>${t.octave}</octave></pitch>` +
          `<duration>${t.length}</duration>${ties.map((x) => `<tie type="${x}"/>`).join("")}${place}${type}` +
          `${showAccidental ? `<accidental>${ACCIDENTAL[t.alter]}</accidental>` : ""}${onStaff}${k === 0 ? beam : ""}` +
          `${inside ? `<notations>${inside}</notations>` : ""}</note>`
      );
    });
    hand.tied = tiedNext;
  });
  return out.join("");
}

/** One part on a grand staff: the right hand is staff 1 / voice 1, the left hand staff 2 / voice 2. */
export function pianoScoreToMusicXml(score: PianoScore): string {
  const [beats, beatType] = score.time;
  const full = (beats * 16) / beatType;
  const beatLength = beatType === 8 ? 6 : 16 / beatType;
  const keyAlter = keyAlterations(score.fifths);

  const right = parseHand(score.bars);
  const left = parseHand(score.left);
  if (right.length !== left.length) {
    throw new Error(`The hands have a different number of bars: ${right.length} and ${left.length}`);
  }

  const pickup = right.length > 1 && barLength(right[0]) < full;
  const rightHand: HandState = { staff: 1, tied: new Set() };
  const leftHand: HandState = { staff: 2, tied: new Set() };

  const measures = right.map((events, barIndex) => {
    const length = barLength(events);
    if (barLength(left[barIndex]) !== length) {
      throw new Error(`Bar ${barIndex + 1}: the hands have different lengths (${length} and ${barLength(left[barIndex])} sixteenths)`);
    }
    const parts: string[] = [];
    if (barIndex === 0) {
      parts.push(
        `<attributes><divisions>${DIVISIONS}</divisions>` +
          `<key><fifths>${score.fifths}</fifths><mode>${score.mode}</mode></key>` +
          `<time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>` +
          `<staves>2</staves>` +
          `<clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>` +
          `</attributes>` +
          `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${score.tempo}</per-minute></metronome></direction-type><staff>1</staff><sound tempo="${score.tempo}"/></direction>`
      );
    }
    parts.push(handXml(events, full, beatLength, keyAlter, rightHand));
    parts.push(`<backup><duration>${length}</duration></backup>`);
    parts.push(handXml(left[barIndex], full, beatLength, keyAlter, leftHand));
    if (barIndex === right.length - 1) parts.push(`<barline location="right"><bar-style>light-heavy</bar-style></barline>`);

    const number = pickup ? barIndex : barIndex + 1;
    const implicit = pickup && barIndex === 0 ? ' implicit="yes"' : "";
    return `<measure number="${number}"${implicit}>${parts.join("")}</measure>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Piano</part-name></score-part></part-list>
  <part id="P1">${measures.join("")}</part>
</score-partwise>`;
}
