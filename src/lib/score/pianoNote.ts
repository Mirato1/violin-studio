import { spell } from "@/lib/violin/spelling";

/**
 * A one-bar MusicXML with one note or chord as a whole note, on the staff a pianist reads it from:
 * treble from middle C up (right hand), bass below it (left hand). Pass `clef` to choose the staff.
 */
export function pianoNotesXml(midis: number[], flats: boolean, clef?: "treble" | "bass"): string {
  const bass = clef ? clef === "bass" : midis[0] < 60;
  const notes = midis
    .map((midi, i) => {
      const s = spell(midi, flats);
      const alter = s.accidental === "sharp" ? 1 : s.accidental === "flat" ? -1 : 0;
      return (
        `<note>${i > 0 ? "<chord/>" : ""}<pitch><step>${s.display.charAt(0)}</step>${alter ? `<alter>${alter}</alter>` : ""}` +
        `<octave>${s.octave}</octave></pitch><duration>4</duration><type>whole</type>` +
        `${s.accidental ? `<accidental>${s.accidental}</accidental>` : ""}</note>`
      );
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name print-object="no">Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>
        <clef>${bass ? "<sign>F</sign><line>4</line>" : "<sign>G</sign><line>2</line>"}</clef>
      </attributes>
      ${notes}
      <barline location="right"><bar-style>none</bar-style></barline>
    </measure>
  </part>
</score-partwise>`;
}
