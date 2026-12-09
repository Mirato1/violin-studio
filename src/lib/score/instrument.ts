/** Which instrument a score is for. The app is violin-first: anything not recognised as piano is violin. */
export type Instrument = "violin" | "piano";

/**
 * Tell a piano score from its MusicXML: the part is written on two staves, or it starts in the bass clef.
 * Meant for a score that already holds only the part being shown. No DOM, so it also runs on the server.
 */
export function detectInstrument(xml: string): Instrument {
  if (/<staves>\s*[2-9]\s*<\/staves>/.test(xml)) return "piano";
  const clef = /<clef\b[^>]*>\s*<sign>\s*([A-Za-z]+)/.exec(xml)?.[1];
  return clef === "F" ? "piano" : "violin";
}
