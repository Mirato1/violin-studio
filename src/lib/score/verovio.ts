/**
 * Lazy, browser-only Verovio toolkit. The WebAssembly build (~7 MB) is only
 * downloaded the first time a score is opened.
 */
import type { VerovioToolkit } from "verovio/esm";
import type { TimeMapEntry } from "verovio";

let toolkitPromise: Promise<VerovioToolkit> | null = null;

function getToolkit(): Promise<VerovioToolkit> {
  toolkitPromise ??= (async () => {
    const [{ default: createVerovioModule }, { VerovioToolkit }] = await Promise.all([
      import("verovio/wasm"),
      import("verovio/esm"),
    ]);
    const verovioModule = await createVerovioModule();
    return new VerovioToolkit(verovioModule);
  })();
  return toolkitPromise;
}

export interface RenderOptions {
  /** Available width in CSS pixels. */
  width: number;
  /** Verovio scale in percent (40 ≈ a printed page at desktop size). */
  scale: number;
  /** Crop the page to the music (for single notes / short snippets). */
  fit?: boolean;
}

export interface Engraving {
  pages: string[];
  /** Note on/off and measure starts in quarter notes, for playback. */
  timemap: TimeMapEntry[];
}

/** Engrave MusicXML into one SVG string per page, plus its timemap. */
export async function renderScore(musicxml: string, { width, scale, fit = false }: RenderOptions): Promise<Engraving> {
  const tk = await getToolkit();
  tk.setOptions({
    pageWidth: Math.max(500, Math.round((width * 100) / scale)),
    scale,
    adjustPageHeight: true,
    adjustPageWidth: fit,
    breaks: "auto",
    header: "none",
    footer: "none",
    pageMarginTop: 40,
    pageMarginBottom: 40,
    pageMarginLeft: 20,
    pageMarginRight: 20,
    fingeringScale: 0.8,
    // Lets the app tell which note each fingering / direction belongs to.
    svgAdditionalAttribute: ["fing@startid", "dir@startid", "measure@n"],
  });
  if (!tk.loadData(musicxml)) throw new Error("render_failed");

  const pages: string[] = [];
  const count = tk.getPageCount();
  for (let page = 1; page <= count; page++) pages.push(tk.renderToSVG(page));
  return { pages, timemap: tk.renderToTimemap({ includeMeasures: true }) };
}
