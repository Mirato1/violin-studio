/** Reading note messages from a MIDI keyboard. Pure, so it can be checked without a device. */

export interface MidiNoteEvent {
  type: "on" | "off";
  /** MIDI note number, 0–127 (middle C = 60). */
  midi: number;
  /** How hard the key was struck, 0–1. For "off" it is the release velocity. */
  velocity: number;
  /** MIDI channel, 0–15. */
  channel: number;
}

/**
 * One MIDI message → a note event, or null for anything that is not a key going down or up
 * (pedals, pitch bend, clock, active sensing…). A note-on with velocity 0 is a note-off,
 * which is how many keyboards send releases.
 */
export function parseMidiMessage(data: ArrayLike<number> | null | undefined): MidiNoteEvent | null {
  if (!data || data.length < 3) return null;
  const status = data[0];
  const kind = status & 0xf0;
  if (kind !== 0x90 && kind !== 0x80) return null;
  const midi = data[1];
  const raw = data[2];
  // Data bytes always have the top bit clear; anything else is a malformed message.
  if (midi > 127 || raw > 127) return null;
  const on = kind === 0x90 && raw > 0;
  return { type: on ? "on" : "off", midi, velocity: raw / 127, channel: status & 0x0f };
}

/**
 * A raw byte stream → note events, for sources that pack several messages together or use
 * running status (data bytes that reuse the previous status byte). Web MIDI delivers one
 * complete message per event, so the hook only needs `parseMidiMessage`.
 */
export function parseMidiStream(bytes: ArrayLike<number>): MidiNoteEvent[] {
  const events: MidiNoteEvent[] = [];
  let status = 0;
  let data: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if (byte >= 0xf8) continue; // Real-time bytes may appear anywhere and don't break running status.
    if (byte & 0x80) {
      // System common messages (0xF0–0xF7) cancel running status.
      status = byte >= 0xf0 ? 0 : byte;
      data = [];
      continue;
    }
    if (!status) continue;
    data.push(byte);
    const kind = status & 0xf0;
    const needed = kind === 0xc0 || kind === 0xd0 ? 1 : 2;
    if (data.length < needed) continue;
    const event = needed === 2 ? parseMidiMessage([status, data[0], data[1]]) : null;
    if (event) events.push(event);
    data = [];
  }
  return events;
}
