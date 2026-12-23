import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Layer } from "@/components/scenes/materia/Layers";
import {
  FIGURE_LAYERS,
  VISION_LAYERS,
} from "@/components/sections/About/about.layers";
import {
  LEVEL_LAYERS,
  PRINT_LAYERS,
} from "@/components/sections/Features/features.layers";
import {
  HERO_LAYERS,
  HERO_STRIP_LAYERS,
} from "@/components/sections/Hero/hero.layers";
import { productionSources } from "./productionSources";

const ART = join(process.cwd(), "public", "e");
const LIGHT_LIMIT = 1_500_000;
const DARK_LIMIT = 3_000_000;

const files = readdirSync(ART, { recursive: true, encoding: "utf8" })
  .map((file) => file.replace(/\\/g, "/"))
  .filter((file) => file.endsWith(".webp"));

function weight(...folders: string[]): number {
  return files
    .filter((file) => folders.includes(file.split("/")[0]))
    .reduce((total, file) => total + readFileSync(join(ART, file)).length, 0);
}

/** Tamaño real de un WebP, leído de su cabecera (VP8, VP8L o VP8X). */
function sizeOf(file: string): { width: number; height: number } {
  const bytes = readFileSync(join(ART, file));
  const kind = bytes.toString("latin1", 12, 16);
  if (kind === "VP8X") {
    return {
      width: bytes.readUIntLE(24, 3) + 1,
      height: bytes.readUIntLE(27, 3) + 1,
    };
  }
  if (kind === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return {
    width: bytes.readUInt16LE(26) & 0x3fff,
    height: bytes.readUInt16LE(28) & 0x3fff,
  };
}

const FOLDERS = {
  both: ["claro", "oscuro"],
  light: ["claro"],
  dark: ["oscuro"],
  shared: ["comun"],
} as const satisfies Record<Layer["skin"], readonly string[]>;

describe("arte de la home", () => {
  it("una visita clara y una oscura caben en su presupuesto", () => {
    expect(weight("claro", "comun")).toBeGreaterThan(100_000);
    expect(weight("claro", "comun")).toBeLessThanOrEqual(LIGHT_LIMIT);
    expect(weight("oscuro", "comun")).toBeLessThanOrEqual(DARK_LIMIT);
  });

  it.each(
    [
      ...HERO_LAYERS,
      ...HERO_STRIP_LAYERS,
      ...PRINT_LAYERS,
      ...LEVEL_LAYERS,
      ...FIGURE_LAYERS,
      ...VISION_LAYERS,
    ].flatMap((layer) =>
      FOLDERS[layer.skin].map(
        (folder) => [`${folder}/${layer.src}.webp`, layer] as const,
      ),
    ),
  )("%s existe y reserva su proporción real", (file, layer) => {
    const real = sizeOf(file);
    expect(layer.width / layer.height).toBeCloseTo(real.width / real.height, 1);
  });

  it("no se publica ninguna imagen que el código no pida", () => {
    const code = productionSources()
      .map((source) => source.code)
      .join("\n");
    const orphans = files.filter((file) => {
      const name = file.replace(/^.*\/|\.webp$/g, "");
      /* Sellos y notas se numeran en el código. */
      return !code.includes(name) && !code.includes(name.replace(/\d+$/, ""));
    });
    expect(orphans).toEqual([]);
  });
});
