/**
 * Escala de capas del sitio. Cada peldaño tiene al menos un consumidor real:
 * lo comprueba `scalars.test.ts`.
 */
export const zIndex = {
  raised: 10,
  stickyNav: 100,
  dropdown: 200,
  overlay: 900,
  modal: 1000,
} as const;
