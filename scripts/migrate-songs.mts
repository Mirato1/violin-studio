/**
 * One-off migration: the `songs` collection of the old game mode → scores in the library.
 *
 * A song is a list of notes in seconds (it was read from a MIDI file back then). Each one is rebuilt
 * as notation with the same converter the MIDI import uses and stored in `scores`, where it shows up
 * under "My scores". Nothing is deleted from `songs`.
 *
 *   node --import ./scripts/register-ts.mjs scripts/migrate-songs.mts            dry run: shows what would happen
 *   node --import ./scripts/register-ts.mjs scripts/migrate-songs.mts --write    saves the scores
 *   … --min-fit=0.9    leaves out songs whose rhythm would come out untidy (under 90% of onsets on the grid)
 *
 * Reads MONGODB_URI from .env.local. Safe to run twice: a song whose title is already a score is skipped.
 */
import dns from "node:dns";
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import { findKey, type MidiChoice, type MidiSource, type RawNote } from "../src/lib/midi/source";
import { midiToMusicXml } from "../src/lib/midi/toMusicXml";

const TICKS = 480;
const WRITE = process.argv.includes("--write");
/** Songs below this share of onsets on the grid are left out: their notation would be unreadable. */
const MIN_FIT = Number(process.argv.find((a) => a.startsWith("--min-fit="))?.split("=")[1] ?? 0);

interface SongNote {
  midiNumber: number;
  startTimeSec: number;
  durationSec: number;
}
interface Song {
  title: string;
  artist?: string;
  bpm: number;
  notes: SongNote[];
  uploadedAt?: Date;
}

/** Share of note onsets that land on a sixteenth-note grid at this tempo (0–1). */
export function gridFit(notes: SongNote[], bpm: number): number {
  const sixteenth = 60 / bpm / 4;
  const origin = notes[0]?.startTimeSec ?? 0;
  let onGrid = 0;
  for (const n of notes) {
    const steps = (n.startTimeSec - origin) / sixteenth;
    if (Math.abs(steps - Math.round(steps)) < 0.2) onGrid++;
  }
  return notes.length ? onGrid / notes.length : 0;
}

/** The usual gap between one note and the next, in seconds. */
function medianGap(notes: SongNote[]): number {
  const gaps: number[] = [];
  for (let i = 1; i < notes.length; i++) {
    const gap = notes[i].startTimeSec - notes[i - 1].startTimeSec;
    if (gap > 0.02) gaps.push(gap);
  }
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] ?? 0.5;
}

/**
 * The stored tempo is often a default (120) rather than the tempo the file was played at.
 * When the notes do not sit on its grid, look for a tempo whose grid they do sit on. Several
 * fit equally (90, 45, 180…), so among those take the one where the usual note is a quarter
 * or, failing that, an eighth: that is how the piece would be written.
 */
export function pickTempo(notes: SongNote[], stored: number): { bpm: number; fit: number; changed: boolean } {
  const storedFit = gridFit(notes, stored);
  if (storedFit >= 0.9) return { bpm: stored, fit: storedFit, changed: false };

  const candidates: { bpm: number; fit: number }[] = [];
  for (let bpm = 50; bpm <= 160; bpm += 0.5) candidates.push({ bpm, fit: gridFit(notes, bpm) });
  const top = Math.max(...candidates.map((c) => c.fit));
  if (top < storedFit + 0.1) return { bpm: stored, fit: storedFit, changed: false };

  const gap = medianGap(notes);
  const oddness = (bpm: number) => {
    const beats = (gap * bpm) / 60;
    return Math.min(Math.abs(Math.log2(beats)), Math.abs(Math.log2(beats / 0.5)) + 0.25, Math.abs(Math.log2(beats / 0.25)) + 0.5);
  };
  const best = candidates
    .filter((c) => c.fit >= top - 0.02)
    .sort((a, b) => oddness(a.bpm) - oddness(b.bpm) || Math.abs(a.bpm - 96) - Math.abs(b.bpm - 96))[0];
  return { ...best, changed: true };
}

export function songToMusicXml(song: Song): { musicxml: string; bars: number; notes: number; bpm: number; fit: number; tempoChanged: boolean } {
  const sorted = [...song.notes].sort((a, b) => a.startTimeSec - b.startTimeSec);
  const tempo = pickTempo(sorted, song.bpm > 0 ? song.bpm : 120);
  const toTick = (seconds: number) => Math.round((seconds * tempo.bpm * TICKS) / 60);
  const raw: RawNote[] = sorted.map((n) => ({
    pitch: n.midiNumber,
    start: toTick(n.startTimeSec),
    end: Math.max(toTick(n.startTimeSec) + 1, toTick(n.startTimeSec + n.durationSec)),
  }));
  const pitches = raw.map((n) => n.pitch);
  const choice: MidiChoice = {
    id: "song",
    kind: "track",
    name: "",
    number: 1,
    noteCount: raw.length,
    low: Math.min(...pitches),
    high: Math.max(...pitches),
    staves: [raw],
    keys: [],
  };
  const source: MidiSource = {
    title: song.title,
    ticksPerQuarter: TICKS,
    tempos: [{ tick: 0, bpm: Math.round(tempo.bpm) }],
    // The old data kept no time signature; 4/4 is the neutral choice.
    times: [{ tick: 0, beats: 4, beatType: 4 }],
    inferredKey: findKey(raw),
    firstNoteTick: raw[0]?.start ?? 0,
    choices: [choice],
  };
  const result = midiToMusicXml(source, choice, { title: cleanTitle(song.title), partName: "Violin" });
  return { musicxml: result.musicxml, bars: result.bars, notes: result.notes, bpm: tempo.bpm, fit: tempo.fit, tempoChanged: tempo.changed };
}

/** "A._Vivaldi_-_Koncert_a-moll" → "A. Vivaldi - Koncert a-moll". */
export const cleanTitle = (title: string) => title.replace(/_+/g, " ").replace(/\s+/g, " ").trim();

function mongoUri(): string {
  const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const match = env.match(/^MONGODB_URI=(.*)$/m);
  const uri = (match?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
  if (!uri) throw new Error("MONGODB_URI is not set in .env.local");
  if (/[<>]/.test(uri)) throw new Error("MONGODB_URI still contains a <placeholder>: put the real password in .env.local");
  return uri;
}

async function connect(uri: string) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  } catch (error) {
    // Same fallback as the app: some local resolvers refuse the SRV lookup that mongodb+srv:// needs.
    if ((error as { syscall?: string }).syscall !== "querySrv") throw error;
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  }
}

async function main() {
  await connect(mongoUri());
  const db = mongoose.connection.db!;
  console.log(`Database: ${db.databaseName}. ${WRITE ? "Writing." : "Dry run: nothing is saved (add --write to save)."}\n`);

  const songs = (await db.collection("songs").find({}).toArray()) as unknown as Song[];
  const existing = new Set((await db.collection("scores").find({}, { projection: { title: 1 } }).toArray()).map((s) => s.title as string));

  let saved = 0;
  for (const song of songs) {
    const title = cleanTitle(song.title);
    if (existing.has(title)) {
      console.log(`skip   ${title}: already in scores`);
      continue;
    }
    try {
      const r = songToMusicXml(song);
      if (r.fit < MIN_FIT) {
        console.log(`left   ${title}: ${Math.round(r.fit * 100)}% of onsets on the grid, under the minimum`);
        continue;
      }
      const tempo = r.tempoChanged ? `tempo ${song.bpm} → ${r.bpm}` : `tempo ${r.bpm}`;
      console.log(`${WRITE ? "saved " : "would "} ${title}: ${r.notes} notes, ${r.bars} bars, ${tempo}, ${Math.round(r.fit * 100)}% of onsets on the grid`);
      if (WRITE) {
        await db.collection("scores").insertOne({ title, composer: song.artist ?? "", musicxml: r.musicxml, createdAt: song.uploadedAt ?? new Date(), __v: 0 });
        saved++;
      }
    } catch (error) {
      console.log(`FAILED ${title}: ${(error as Error).message}`);
    }
  }
  console.log(`\n${songs.length} songs read, ${saved} saved.`);
  await mongoose.disconnect();
}

if (process.argv[1]?.endsWith("migrate-songs.mts")) {
  main().catch(async (error) => {
    console.error("Migration failed:", String((error as Error).message).replace(/mongodb(\+srv)?:\/\/[^@\s]*@/g, "mongodb://***@"));
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
