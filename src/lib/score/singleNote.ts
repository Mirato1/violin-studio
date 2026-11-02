import type { ViolinNote } from "@/types/violin";

/** A one-bar MusicXML with a single whole note on a treble staff (no time signature, no barline). */
export function singleNoteXml(note: ViolinNote): string {
  const step = note.displayName.charAt(0);
  const octave = note.name.match(/\d+$/)?.[0] ?? "4";
  const alter = note.accidental === "sharp" ? 1 : note.accidental === "flat" ? -1 : 0;
  const accidental = note.accidental ? `<accidental>${note.accidental}</accidental>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Violin</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><duration>4</duration><type>whole</type>${accidental}</note>
      <barline location="right"><bar-style>none</bar-style></barline>
    </measure>
  </part>
</score-partwise>`;
}
