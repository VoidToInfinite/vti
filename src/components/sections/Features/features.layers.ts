import type { Layer } from "@/components/scenes/materia/Layers";

export const PILLARS = [
  { key: "learn", y: 0, d: -14 },
  { key: "create", y: 26, d: -44 },
  { key: "grow", y: -8, d: -22 },
  { key: "practice", y: 20, d: -56 },
] as const;

export const BULLETS = ["one", "two", "three", "four"] as const;

export const PRINT_DISC = { x: 620, y: 148, w: 820, d: 60 } as const;
export const STATEMENT_DISC = { x: 930, y: -88, w: 520, d: 90 } as const;

export const PRINT_LAYERS: readonly Layer[] = [
  {
    src: "imagina-figura-rosa",
    skin: "both",
    x: 893,
    y: 174,
    w: 295,
    d: 40,
    width: 422,
    height: 1216,
    ink: true,
  },
  {
    src: "imagina-figura-azul",
    skin: "both",
    x: 883,
    y: 164,
    w: 295,
    d: 14,
    width: 422,
    height: 1216,
    ink: true,
  },
  {
    src: "imagina-banda",
    skin: "light",
    x: 0,
    y: 768,
    w: 1440,
    width: 1920,
    height: 360,
    ink: true,
    kind: "band",
  },
  {
    src: "imagina-banda",
    skin: "dark",
    x: 0,
    y: 768,
    w: 1440,
    width: 1920,
    height: 360,
    kind: "band",
  },
];

export const LEVEL_LAYERS: readonly Layer[] = [
  {
    src: "cielo",
    skin: "both",
    x: 0,
    y: 0,
    w: 1440,
    d: 120,
    width: 1440,
    height: 960,
    pixel: true,
  },
  {
    src: "nube",
    skin: "both",
    x: 560,
    y: 302,
    w: 360,
    d: 150,
    width: 480,
    height: 224,
    pixel: true,
  },
  {
    src: "montes-lejos",
    skin: "both",
    x: 0,
    y: 442,
    w: 1440,
    d: 90,
    width: 1440,
    height: 520,
    pixel: true,
  },
  {
    src: "montes-cerca",
    skin: "both",
    x: 0,
    y: 482,
    w: 1440,
    d: 55,
    width: 1440,
    height: 520,
    pixel: true,
  },
  {
    src: "colinas",
    skin: "both",
    x: 0,
    y: 512,
    w: 1440,
    d: 25,
    width: 1440,
    height: 520,
    pixel: true,
  },
];

export const LEVEL_HERO = { x: 940, y: 231, w: 256, d: -26 } as const;
export const LEVEL_BLOCKS = 4;
