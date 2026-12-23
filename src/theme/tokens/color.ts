/**
 * Los dos colores de estado: el paso oscuro es el del tema claro y el 500, el
 * del oscuro. Los de marca, texto y superficies salen del arte y viven en
 * `materia.ts`.
 */
export const color = {
  warning: { 500: "oklch(0.737 0.16 70)", 800: "oklch(0.5 0.115 70)" },
  error: { 500: "oklch(0.737 0.24 12)", 700: "oklch(0.53 0.197 12)" },
} as const;
