/**
 * Escala de la interfaz y de las páginas de texto. Los rótulos de la home no
 * pasan por aquí: se miden sobre el lienzo de cada escena (`--s`) y llevan la
 * letra de su materia. `type.test.ts` exige un consumidor real por peldaño y
 * que `DESIGN.md` §4 enumere exactamente estos.
 */
export type TypeVariant =
  "h1" | "h2" | "wordmark" | "body" | "bodySm" | "caption" | "overline";

interface TypeStyle {
  size: string;
  weight: number;
  lineHeight: number;
  tracking: string;
}

export const type = {
  fontBody: "var(--font-body)",
  /** Papel (aprender), impresión (imaginar) y pixel (jugar). */
  fontPaper: "var(--font-paper)",
  fontPrint: "var(--font-print)",
  fontPixel: "var(--font-pixel)",
  scale: {
    h1: { size: "2.5rem", weight: 700, lineHeight: 1.1, tracking: "-0.018em" },
    h2: { size: "1.5rem", weight: 600, lineHeight: 1.2, tracking: "-0.012em" },
    wordmark: {
      size: "1.15rem",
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
