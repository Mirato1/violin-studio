import type { Locale } from "@/i18n/config";

// Index = fifths + 7 (from 7 flats to 7 sharps).
const MAJOR: Record<Locale, string[]> = {
  es: ["do♭", "sol♭", "re♭", "la♭", "mi♭", "si♭", "fa", "do", "sol", "re", "la", "mi", "si", "fa♯", "do♯"],
  en: ["C♭", "G♭", "D♭", "A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯"],
};
const MINOR: Record<Locale, string[]> = {
  es: ["la♭", "mi♭", "si♭", "fa", "do", "sol", "re", "la", "mi", "si", "fa♯", "do♯", "sol♯", "re♯", "la♯"],
  en: ["A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯", "G♯", "D♯", "A♯"],
};

/** "Sol mayor" / "G major" from a MusicXML key signature. */
export function keyName(fifths: number, mode: string | null, locale: Locale): string | null {
  const i = fifths + 7;
  if (i < 0 || i > 14) return null;
  const minor = mode === "minor";
  const tonic = (minor ? MINOR : MAJOR)[locale][i];
  if (locale === "es") {
    const name = `${tonic} ${minor ? "menor" : "mayor"}`;
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return `${tonic} ${minor ? "minor" : "major"}`;
}
