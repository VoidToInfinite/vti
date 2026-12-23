export const STEPS = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100,
] as const;
export type Step = (typeof STEPS)[number];
type Ramp = Record<Step, string>;

/* Luminosidad compartida por las rampas; 700 está en 0.53 para llegar a AA
   sobre los fondos claros. */
const L = [
  0.985, 0.96, 0.92, 0.86, 0.78, 0.737, 0.66, 0.53, 0.5, 0.42, 0.32, 0.22,
];
/* Multiplicador de croma: pico en 500, decae hacia los extremos. */
const CMUL = [0.1, 0.2, 0.42, 0.66, 0.9, 1, 0.94, 0.82, 0.72, 0.62, 0.5, 0.36];

function ramp(hue: number, peakChroma: number): Ramp {
  const out = {} as Ramp;
  STEPS.forEach((step, i) => {
    out[step] = `oklch(${L[i]} ${+(peakChroma * CMUL[i]).toFixed(3)} ${hue})`;
  });
  return out;
}

/**
 * Solo los dos colores de estado. Los de marca, texto y superficies salen del
 * arte y viven en `materia.ts`.
 */
export const color = {
  warning: ramp(70, 0.16),
  error: ramp(12, 0.24),
} as const;
export type ColorPrimitives = typeof color;
