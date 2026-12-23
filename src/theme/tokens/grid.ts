/** Punto en que la portada pasa a su composición de escritorio. */
export const wide = "@media (min-width: 64em)";

/** Pantalla de escritorio, también con la letra ampliada: la usa el dibujo de
 *  la portada, que no depende de la letra. */
export const stage = "@media (min-width: 64em), (min-width: 1024px)";

/** Punto en que el cartel de «¿Qué es…?» pasa a dos columnas de texto. */
export const medium = "@media (min-width: 40em)";

/** Dos columnas de piezas cortas: notas, paradas alternas. */
export const compact = "@media (min-width: 34em)";

/** Más columnas que las del escritorio más estrecho. */
export const broad = "@media (min-width: 80em)";

/** Letra muy ampliada en pantalla estrecha: 320 px con el texto al 200 %. */
export const enlarged = "@media (max-width: 17em)";

/**
 * `measure`: ancho máximo de un párrafo de la portada, unos 75 caracteres.
 * `prose`: 56ch realizan unos 65 caracteres por línea en Hanken Grotesk
 * (65 / (1,259 caracteres por ch x 0,92 de llenado con bandera derecha)).
 */
export const grid = {
  measure: "34em",
  /** Medida del texto que comparte el ancho con una figura. */
  column: "27em",
  /** Cuadro de texto: formulario, notas de Aprende y diálogo de Juega. */
  box: "34rem",
  prose: "56ch",
} as const;
