/**
 * El único sitio donde nacen una duración o una curva de interfaz (regla 48).
 * `duration` y `durationMs` son el mismo objeto leído como cadena CSS y como
 * número: un cambio llega a los dos.
 */
const DURATION_MS = {
  fast: 100,
  base: 200,
  spin: 700,
  spinReduced: 2100,
} as const;

export const motion = {
  duration: {
    fast: `${DURATION_MS.fast}ms`,
    base: `${DURATION_MS.base}ms`,
    spin: `${DURATION_MS.spin}ms`,
    spinReduced: `${DURATION_MS.spinReduced}ms`,
  },
  durationMs: DURATION_MS,
  easing: {
    standard: "cubic-bezier(0.4, 0, 0.2, 1)",
    /** Sale disparada y se asienta: paneles y respuesta al pulsar. */
    settle: "cubic-bezier(0.23, 1, 0.32, 1)",
  },
} as const;
