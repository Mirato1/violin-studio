/** Why a MIDI file could not be imported; the import button has a message for each. */
export type MidiImportErrorCode = "empty" | "invalid" | "format2" | "noNotes" | "tooLarge" | "tooManyNotes";

export class MidiImportError extends Error {
  code: MidiImportErrorCode;

  constructor(code: MidiImportErrorCode) {
    super(`midi_${code}`);
    this.name = "MidiImportError";
    this.code = code;
  }
}
