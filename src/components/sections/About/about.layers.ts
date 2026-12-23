import type { Layer } from "@/components/scenes/materia/Layers";

/** Figura de la variante de horas pares: misma tinta y arte que Imagina. */
const FIGURE = { skin: "both", w: 295, width: 422, height: 1216 } as const;

export const FIGURE_LAYERS: readonly Layer[] = [
  { ...FIGURE, src: "imagina-figura-rosa", x: 10, y: 10 },
  { ...FIGURE, src: "imagina-figura-azul", x: 0, y: 0 },
];

/** Horas impares: orbe en claro y ojo en oscuro. */
const ORB = {
  skin: "light",
  x: 45,
  y: -20,
  w: 1350,
  width: 1640,
  height: 923,
} as const;
const EYE = {
  skin: "dark",
  x: 190,
  y: 10,
  w: 1060,
  width: 1640,
  height: 923,
} as const;

export const VISION_LAYERS: readonly Layer[] = [
  { ...ORB, src: "que-es-manos" },
  { ...ORB, src: "que-es-orbe-disco" },
  { ...ORB, src: "que-es-orbe-rosa" },
  { ...ORB, src: "que-es-orbe-azul" },
  { ...EYE, src: "que-es-ojo-azul" },
  { ...EYE, src: "que-es-ojo-rosa" },
  { ...EYE, src: "que-es-ojo-logo" },
];
