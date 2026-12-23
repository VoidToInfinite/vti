/** Punto en que la portada pasa a su composición de escritorio. */
export const wide = "@media (min-width: 64em)";

/**
 * `measure`: ancho máximo de un párrafo de la portada, unos 75 caracteres.
 * `prose`: 56ch realizan unos 65 caracteres por línea en Hanken Grotesk
 * (65 / (1,259 caracteres por ch x 0,92 de llenado con bandera derecha)).
 */
export const grid = {
  measure: "34em",
  prose: "56ch",
} as const;
