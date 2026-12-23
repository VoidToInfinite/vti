/** Punto en que la portada pasa a su composición de escritorio. */
export const wide = "@media (min-width: 64em)";

/** Punto en que el cartel de «¿Qué es…?» pasa a dos columnas de texto. */
export const medium = "@media (min-width: 40em)";

/** Letra muy ampliada en pantalla estrecha: 320 px con el texto al 200 %. */
export const enlarged = "@media (max-width: 17em)";

/**
 * `measure`: ancho máximo de un párrafo de la portada, unos 75 caracteres.
 * `prose`: 56ch realizan unos 65 caracteres por línea en Hanken Grotesk
 * (65 / (1,259 caracteres por ch x 0,92 de llenado con bandera derecha)).
 */
export const grid = {
  measure: "34em",
  prose: "56ch",
} as const;
