/**
 * Escala de la interfaz y de las páginas de texto. Los rótulos de la home no
 * pasan por aquí: se miden sobre el lienzo de cada escena (`--s`) y llevan la
 * letra de su materia. `type.test.ts` exige un consumidor real por peldaño y
 * que `DESIGN.md` §4 enumere exactamente estos.
 */
export type TypeVariant =
  "h1" | "h2" | "wordmark" | "body" | "bodySm" | "caption" | "overline";

/**
 * Cuerpo de lectura de la portada: crece con el lienzo entre su valor a 1440 y
 * 1,2 veces ese valor, para no despegarse de la barra y del formulario.
 */
function growing(px: number, floor = px / 16): string {
  return `max(${floor}rem, min(calc(${px} * var(--s)), ${(px * 1.2) / 16}rem))`;
}

/** Rótulo: crece con el lienzo sin tope y nunca baja de su suelo en rem. */
function poster(px: number, floor: string): string {
  return `max(${floor}, calc(${px} * var(--s)))`;
}

interface TypeStyle {
  size: string;
  weight: number;
  lineHeight: number;
  tracking: string;
}

const WORDMARK = "1.15rem";

/** Texto de lectura por debajo del escritorio: 1 rem en el móvil. Una pantalla
 *  ancha con la letra ampliada también cae aquí, y crece hasta su papel. */
function narrowReading(px: number, floor = "1rem"): string {
  return `clamp(${floor}, calc(${floor} + 100vw - 1024px), ${px / 16}rem)`;
}

export const type = {
  fontBody: "var(--font-body)",
  /** Papel (aprender), impresión (imaginar) y pixel (jugar). */
  fontPaper: "var(--font-paper)",
  fontPrint: "var(--font-print)",
  fontPixel: "var(--font-pixel)",
  /** Letra de la portada. Los rótulos llevan la letra de su materia. */
  canvas: {
    stop: growing(16, 0.875),
    text: growing(18),
    lead: growing(20),
    list: growing(22),
    intro: growing(22, 1),
    note: poster(25, "1.3rem"),
    quote: poster(30, "1.6rem"),
    label: poster(34, "1.6rem"),
    subtitle: poster(56, "2rem"),
    title: poster(86, "2.5rem"),
    pixelTitle: poster(86, "3.2rem"),
    statement: poster(158, "2.5rem"),
    learn: poster(176, "min(5rem, 21vw)"),
    imagine: poster(216, "min(6rem, 27vw, (100vw - 2 * var(--m)) / 3.22)"),
    play: poster(250, "min(7.5rem, 32vw)"),
    poster: growing(17, 1),
    /** Nombre en el cartel: de lado a lado, o partido en dos líneas. */
    posterName: poster(215, "min(12rem, 14.8vw)"),
    posterSplit: poster(200, "6rem"),
    posterSplitNarrow: "min(12rem, 17vw)",
    posterLead: poster(84, "clamp(1.75rem, 6.5vw, 3.5rem)"),
    posterKit: poster(37, "clamp(1.75rem, 5.2vw, 2.5rem)"),
    contact: poster(82, "min(2.6rem, 12.4vw, (100vw - 2 * var(--m)) / 6.95)"),
  },
  /** Interlineado de los rótulos, según su letra y su cuerpo. */
  leading: {
    poster: 1,
    title: 1.02,
    quote: 1.1,
    note: 1.12,
    print: 1.15,
    kit: 1.2,
  },
  reading: {
    text: narrowReading(18),
    lead: narrowReading(20),
    list: narrowReading(22),
    intro: narrowReading(22, WORDMARK),
  },
  scale: {
    h1: { size: "2.5rem", weight: 700, lineHeight: 1.1, tracking: "-0.018em" },
    h2: { size: "1.5rem", weight: 600, lineHeight: 1.2, tracking: "-0.012em" },
    wordmark: {
      size: WORDMARK,
      weight: 700,
      lineHeight: 1.2,
      tracking: "0.02em",
    },
    body: { size: "1rem", weight: 400, lineHeight: 1.6, tracking: "0" },
    bodySm: { size: "0.875rem", weight: 400, lineHeight: 1.55, tracking: "0" },
    caption: {
      size: "0.75rem",
      weight: 500,
      lineHeight: 1.4,
      tracking: "0.01em",
    },
    overline: {
      size: "0.6875rem",
      weight: 600,
      lineHeight: 1.2,
      tracking: "0.18em",
    },
  } satisfies Record<TypeVariant, TypeStyle>,
} as const;
