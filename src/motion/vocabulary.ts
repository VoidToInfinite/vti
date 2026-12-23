import { motion } from "@/theme/tokens/motion";

/**
 * Vocabulario de movimiento de la interfaz, por ROL y sobre los peldaños de
 * `motion.ts`. El movimiento del arte (parallax y ciclos) no pasa por aquí:
 * es CSS atado al scroll y vive en `scenes/materia/materia.styles.ts`.
 *
 * Sin `"use client"`: son literales puros y los importa quien quiera.
 */

/** Paneles y hoja móvil: abren más despacio de lo que cierran. */
export const OVERLAY = {
  openMs: motion.durationMs.base,
  closeMs: motion.durationMs.fast,
  closedScale: 0.97,
} as const;

/**
 * Respuesta al pulsar. `hoverGuard` limita el hover a punteros que de verdad
 * lo tienen: en táctil el estado se queda pegado tras el toque.
 */
export const PRESS = {
  durationMs: motion.durationMs.fast,
  easing: motion.easing.settle,
  activeScale: 0.98,
  hoverGuard: "(hover: hover) and (pointer: fine)",
} as const;
