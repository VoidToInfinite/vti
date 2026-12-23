import type { HeroPreload } from "@/theme/resolveTheme";
import type { Layer } from "@/components/scenes/materia/Layers";

/** Lienzo de 1440. Columnas 36 · 27 · 36: papel, tinta y pixel. */
export const HERO_LAYERS: readonly Layer[] = [
  {
    src: "hero-plancha",
    skin: "shared",
    x: 430,
    y: -84,
    w: 820,
    d: 300,
    width: 1093,
    height: 1334,
    ink: true,
  },
  {
    src: "hero-aros",
    skin: "shared",
    x: 430,
    y: -84,
    w: 820,
    d: 230,
    width: 1093,
    height: 1334,
    ink: true,
  },
  {
    src: "hero-figura-rosa",
    skin: "both",
    x: 469,
    y: 10,
    w: 505.6,
    d: 150,
    width: 632,
    height: 985,
    ink: true,
    kind: "figure",
  },
  {
    src: "hero-figura-azul",
    skin: "both",
    x: 462,
    y: 4,
    w: 505.6,
    d: 120,
    width: 632,
    height: 985,
    ink: true,
    kind: "figure",
  },
  {
    src: "hero-pixel",
    skin: "both",
    x: 780,
    y: -84,
    w: 660,
    d: 260,
    width: 660,
    height: 1020,
    pixel: true,
    kind: "backdrop",
  },
  {
    src: "hero-figura-pixel",
    skin: "shared",
    x: 794,
    y: -10,
    w: 266,
    d: 90,
    width: 266,
    height: 804,
    pixel: true,
    kind: "figure",
  },
  {
    src: "hero-papel",
    skin: "both",
    x: 0,
    y: -84,
    w: 832,
    d: 170,
    width: 1040,
    height: 1220,
    kind: "backdrop",
  },
  {
    src: "hero-figura-papel",
    skin: "both",
    x: 222,
    y: -12,
    w: 536,
    d: 60,
    width: 670,
    height: 1005,
    kind: "figure",
  },
  {
    src: "gema",
    skin: "shared",
    x: 922,
    y: 346,
    w: 126,
    d: -150,
    width: 144,
    height: 144,
    pixel: true,
    kind: "figure",
  },
];

export const HERO_STRIP_LAYERS: readonly Layer[] = [
  {
    src: "franja-pixel",
    skin: "both",
    x: 900,
    y: 0,
    w: 560,
    width: 560,
    height: 340,
    pixel: true,
  },
  {
    src: "franja-papel",
    skin: "both",
    x: 0,
    y: 20,
    w: 800,
    width: 1000,
    height: 420,
  },
];

/** Lo que se ve primero: la hoja del fondo y la figura de papel. */
const PRELOADED = [
  { name: "hero-papel", width: 1040, sizes: "58vw" },
  { name: "hero-figura-papel", width: 670, sizes: "38vw" },
] as const;

function preloads(folder: "claro" | "oscuro"): readonly HeroPreload[] {
  return PRELOADED.map(({ name, width, sizes }) => ({
    srcSet: `/e/${folder}/${name}.webp ${width}w`,
    sizes,
  }));
}

export const HERO_PRELOADS = {
  light: preloads("claro"),
  dark: preloads("oscuro"),
} as const;
