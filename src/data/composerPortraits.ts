/**
 * Portraits shown beside each composer in the library, keyed by `composerKey`.
 * Every file under /public/composers is marked public domain on Wikimedia Commons; `source` is its page there.
 * Composers without one get a monogram.
 */
export const COMPOSER_PORTRAITS: Record<string, { file: string; source: string }> = {
  "bach-j": { file: "bach-j.jpg", source: "https://commons.wikimedia.org/wiki/File:Johann_Sebastian_Bach.jpg" },
  "beethoven-l": { file: "beethoven-l.jpg", source: "https://commons.wikimedia.org/wiki/File:Joseph_Karl_Stieler%27s_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg" },
  "brahms-j": { file: "brahms-j.jpg", source: "https://commons.wikimedia.org/wiki/File:JohannesBrahms_(cropped).jpg" },
  "corelli-a": { file: "corelli-a.jpg", source: "https://commons.wikimedia.org/wiki/File:Arcangelo_Corelli,_portrait_by_Hugh_Howard_(1697).jpg" },
  "dvorak-a": { file: "dvorak-a.jpg", source: "https://commons.wikimedia.org/wiki/File:Dvorak.jpg" },
  "foster-s": { file: "foster-s.jpg", source: "https://commons.wikimedia.org/wiki/File:Stephen_Foster.jpg" },
  "gruber-f": { file: "gruber-f.jpg", source: "https://commons.wikimedia.org/wiki/File:Franz_Xaver_Gruber_(1787-1863).jpg" },
  "haydn-j": { file: "haydn-j.jpg", source: "https://commons.wikimedia.org/wiki/File:Joseph_Haydn.jpg" },
  "johnson-j": { file: "johnson-j.jpg", source: "https://commons.wikimedia.org/wiki/File:Coleandjohnson.jpg" },
  "liliuokalani": { file: "liliuokalani.jpg", source: "https://commons.wikimedia.org/wiki/File:Liliuokalani,_c._1891.jpg" },
  "mozart-w": { file: "mozart-w.jpg", source: "https://commons.wikimedia.org/wiki/File:The_Mozart_Family_-_Wolfgang_Amadeus_Mozart_headshot.jpg" },
  "offenbach-j": { file: "offenbach-j.jpg", source: "https://commons.wikimedia.org/wiki/File:Jacques_Offenbach_by_Nadar.jpg" },
  "pierpont-j": { file: "pierpont-j.jpg", source: "https://commons.wikimedia.org/wiki/File:James_Lord_Pierpont.jpg" },
  "tchaikovsky-p": { file: "tchaikovsky-p.jpg", source: "https://commons.wikimedia.org/wiki/File:Tchaikovsky_by_Reutlinger_(cropped).jpg" },
  "vivaldi-a": { file: "vivaldi-a.jpg", source: "https://commons.wikimedia.org/wiki/File:Vivaldi.jpg" },
};
