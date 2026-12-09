import type { Locale } from "@/i18n/config";

/** What the composer page says about each composer in the catalog, keyed by `composerKey`. */
export interface ComposerInfo {
  /** "1685–1750"; a leading "c." marks approximate years. */
  years: string;
  origin: Record<Locale, string>;
  /** Two or three sentences, with an eye on what matters to a violinist. */
  bio: Record<Locale, string>;
}

export const COMPOSERS: Record<string, ComposerInfo> = {
  "bach-j": {
    years: "1685–1750",
    origin: { es: "Alemania · Barroco", en: "Germany · Baroque" },
    bio: {
      es: "Organista y maestro de capilla en Leipzig, llevó el contrapunto a su punto más alto. Sus seis sonatas y partitas para violín solo son la cima del repertorio del instrumento: una sola línea que hace sonar varias voces a la vez.",
      en: "Organist and cantor in Leipzig, he took counterpoint as far as it has ever gone. His six sonatas and partitas for solo violin are the summit of the instrument's repertoire: a single line that makes several voices sound at once.",
    },
  },
  "beethoven-l": {
    years: "1770–1827",
    origin: { es: "Alemania · Clasicismo y Romanticismo", en: "Germany · Classical to Romantic" },
    bio: {
      es: "Nació en Bonn y trabajó toda su vida en Viena, donde llevó las formas clásicas hacia el Romanticismo y siguió componiendo ya sordo. Para el violín dejó un concierto, diez sonatas y dieciséis cuartetos de cuerda.",
      en: "Born in Bonn, he worked all his life in Vienna, where he pushed the Classical forms towards Romanticism and kept composing after going deaf. For the violin he left a concerto, ten sonatas and sixteen string quartets.",
    },
  },
  "brahms-j": {
    years: "1833–1897",
    origin: { es: "Alemania · Romanticismo", en: "Germany · Romantic" },
    bio: {
      es: "Pianista de Hamburgo instalado en Viena, combinó el rigor de las formas antiguas con una expresión plenamente romántica. Escribió su Concierto para violín para su amigo Joseph Joachim, que lo aconsejó en la parte solista.",
      en: "A pianist from Hamburg who settled in Vienna, he joined the rigour of the old forms to a fully Romantic voice. He wrote his Violin Concerto for his friend Joseph Joachim, who advised him on the solo part.",
    },
  },
  "corelli-a": {
    years: "1653–1713",
    origin: { es: "Italia · Barroco", en: "Italy · Baroque" },
    bio: {
      es: "Violinista en Roma y el primer compositor que se hizo famoso solo con música instrumental. Sus sonatas y concerti grossi fijaron la manera de tocar el violín que estudió toda Europa durante un siglo.",
      en: "A violinist in Rome and the first composer to become famous on instrumental music alone. His sonatas and concerti grossi set the way of playing the violin that all of Europe studied for a century.",
    },
  },
  "dvorak-a": {
    years: "1841–1904",
    origin: { es: "Bohemia (hoy Chequia) · Romanticismo", en: "Bohemia (now Czechia) · Romantic" },
    bio: {
      es: "Violista de orquesta antes que compositor, llevó las danzas y melodías checas a la sala de conciertos. Dirigió un conservatorio en Nueva York, donde escribió la Sinfonía «Del Nuevo Mundo»; su Humoresque n.º 7 es una de las piezas más tocadas en violín.",
      en: "An orchestral violist before he was a composer, he brought Czech dances and melodies into the concert hall. He ran a conservatory in New York, where he wrote the “New World” Symphony; his Humoresque No. 7 is among the most played pieces on the violin.",
    },
  },
  "foster-s": {
    years: "1826–1864",
    origin: { es: "Estados Unidos · canción popular", en: "United States · popular song" },
    bio: {
      es: "El primer gran autor de canciones de Estados Unidos, con más de doscientas, entre ellas «Oh! Susanna» y «Beautiful Dreamer». Sus melodías pasaron a la tradición popular y se tocan desde siempre en violín.",
      en: "The first great American songwriter, with more than two hundred songs, among them “Oh! Susanna” and “Beautiful Dreamer”. His tunes passed into folk tradition and have always been played on the fiddle.",
    },
  },
  "gruber-f": {
    years: "1787–1863",
    origin: { es: "Austria · Romanticismo", en: "Austria · Romantic" },
    bio: {
      es: "Maestro de escuela y organista de pueblo cerca de Salzburgo. En la Nochebuena de 1818 puso música a un poema del cura Joseph Mohr: «Noche de paz», estrenada con guitarra.",
      en: "A village schoolmaster and organist near Salzburg. On Christmas Eve 1818 he set a poem by the priest Joseph Mohr to music: “Silent Night”, first sung to a guitar.",
    },
  },
  "haydn-j": {
    years: "1732–1809",
    origin: { es: "Austria · Clasicismo", en: "Austria · Classical" },
    bio: {
      es: "Pasó casi treinta años al servicio de la familia Esterházy y allí dio forma a la sinfonía y al cuarteto de cuerda tal como los conocemos. Sus sesenta y ocho cuartetos son la escuela de todo violinista de cámara.",
      en: "He spent almost thirty years in the service of the Esterházy family, where he shaped the symphony and the string quartet as we know them. His sixty-eight quartets are the school of every chamber violinist.",
    },
  },
  "hill-p": {
    years: "1868–1946",
    origin: { es: "Estados Unidos · canción infantil", en: "United States · children's song" },
    bio: {
      es: "Patty Hill, pedagoga, y su hermana Mildred (1859–1916), pianista y compositora, publicaron en 1893 «Good Morning to All» para saludar a los chicos del jardín de infantes. Con otra letra, la melodía se volvió «Cumpleaños feliz».",
      en: "Patty Hill, an educator, and her sister Mildred (1859–1916), a pianist and composer, published “Good Morning to All” in 1893 as a greeting for kindergarten children. With new words, the tune became “Happy Birthday to You”.",
    },
  },
  "johnson-j": {
    years: "1873–1954",
    origin: { es: "Estados Unidos", en: "United States" },
    bio: {
      es: "Compositor, cantante y arreglador formado en Boston, figura del teatro musical afroamericano. En 1900 puso música a un poema de su hermano James Weldon Johnson: «Lift Every Voice and Sing».",
      en: "A composer, singer and arranger trained in Boston, and a figure of African American musical theatre. In 1900 he set a poem by his brother James Weldon Johnson to music: “Lift Every Voice and Sing”.",
    },
  },
  liliuokalani: {
    years: "1838–1917",
    origin: { es: "Hawái", en: "Hawaii" },
    bio: {
      es: "Última reina de Hawái y autora de más de ciento cincuenta canciones. «Aloha ʻOe», de 1878, es su despedida más conocida.",
      en: "The last queen of Hawaii and the author of more than a hundred and fifty songs. “Aloha ʻOe”, from 1878, is her best-known farewell.",
    },
  },
  "lusitano-v": {
    years: "c. 1520–c. 1561",
    origin: { es: "Portugal · Renacimiento", en: "Portugal · Renaissance" },
    bio: {
      es: "Compositor y teórico portugués de ascendencia africana, activo en Roma. Publicó motetes y un tratado de música, y se lo recuerda por su debate público con Nicola Vicentino sobre los géneros de la música antigua.",
      en: "A Portuguese composer and theorist of African descent, active in Rome. He published motets and a treatise on music, and is remembered for his public debate with Nicola Vicentino over the genera of ancient music.",
    },
  },
  "monti-v": {
    years: "1868–1922",
    origin: { es: "Italia", en: "Italy" },
    bio: {
      es: "Violinista y mandolinista napolitano que hizo carrera en París como director. Hoy se lo conoce por una sola pieza: la Csárdás de 1904, inspirada en la danza húngara, lenta al principio y vertiginosa después.",
      en: "A Neapolitan violinist and mandolinist who made his career in Paris as a conductor. He is known today for a single piece: the Csárdás of 1904, modelled on the Hungarian dance, slow at first and then headlong.",
    },
  },
  "mozart-w": {
    years: "1756–1791",
    origin: { es: "Austria · Clasicismo", en: "Austria · Classical" },
    bio: {
      es: "Hijo de Leopold Mozart, autor del método de violín más importante de su siglo, tocaba el violín y el teclado desde chico. Escribió cinco conciertos para violín a los diecinueve años y veintitrés cuartetos de cuerda.",
      en: "The son of Leopold Mozart, author of the most important violin method of the century, he played violin and keyboard from early childhood. He wrote five violin concertos at nineteen, and twenty-three string quartets.",
    },
  },
  "offenbach-j": {
    years: "1819–1880",
    origin: { es: "Alemania y Francia · opereta", en: "Germany and France · operetta" },
    bio: {
      es: "Violonchelista nacido en Colonia que triunfó en París con sus operetas. El galop final de «Orfeo en los infiernos» (1858) es la música que todos asocian al cancán.",
      en: "A cellist born in Cologne who triumphed in Paris with his operettas. The closing galop of “Orpheus in the Underworld” (1858) is the music everyone knows as the can-can.",
    },
  },
  "pachelbel-j": {
    years: "1653–1706",
    origin: { es: "Alemania · Barroco", en: "Germany · Baroque" },
    bio: {
      es: "Organista de Núremberg y uno de los grandes compositores para órgano antes de Bach. Su Canon en re mayor, para tres violines sobre un bajo que se repite, estuvo olvidado hasta el siglo XX.",
      en: "An organist from Nuremberg and one of the great organ composers before Bach. His Canon in D, for three violins over a repeating bass, lay forgotten until the twentieth century.",
    },
  },
  "petzold-c": {
    years: "1677–1733",
    origin: { es: "Alemania · Barroco", en: "Germany · Baroque" },
    bio: {
      es: "Organista de la corte de Dresde. Su Minueto en sol mayor aparece en el cuaderno de Anna Magdalena Bach y durante mucho tiempo se le atribuyó a Johann Sebastian.",
      en: "Court organist in Dresden. His Minuet in G major appears in the notebook of Anna Magdalena Bach and was long attributed to Johann Sebastian.",
    },
  },
  "pierpont-j": {
    years: "1822–1893",
    origin: { es: "Estados Unidos", en: "United States" },
    bio: {
      es: "Organista y autor de canciones nacido en Boston. Publicó «Jingle Bells» en 1857 con el título «One Horse Open Sleigh».",
      en: "An organist and songwriter born in Boston. He published “Jingle Bells” in 1857 under the title “One Horse Open Sleigh”.",
    },
  },
  "tchaikovsky-p": {
    years: "1840–1893",
    origin: { es: "Rusia · Romanticismo", en: "Russia · Romantic" },
    bio: {
      es: "El compositor ruso más tocado, autor de ballets, sinfonías y óperas. Escribió su Concierto para violín en 1878 a orillas del lago Lemán; el violinista al que lo dedicó lo consideró intocable, y hoy es uno de los más queridos.",
      en: "The most performed Russian composer, with ballets, symphonies and operas to his name. He wrote his Violin Concerto in 1878 by Lake Geneva; the violinist he dedicated it to thought it unplayable, and today it is one of the best loved.",
    },
  },
  "vivaldi-a": {
    years: "1678–1741",
    origin: { es: "Italia · Barroco", en: "Italy · Baroque" },
    bio: {
      es: "Violinista virtuoso y sacerdote veneciano, enseñó en el Ospedale della Pietà, para cuyas alumnas escribió buena parte de sus cerca de quinientos conciertos. «Las cuatro estaciones» se publicó en 1725.",
      en: "A virtuoso violinist and Venetian priest, he taught at the Ospedale della Pietà, for whose pupils he wrote many of his five hundred or so concertos. “The Four Seasons” was published in 1725.",
    },
  },
};
