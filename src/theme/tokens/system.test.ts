import { describe, expect, it } from "vitest";
import { productionSources } from "@/test/productionSources";
import { glass } from "./glass";
import { grid } from "./grid";
import { materia } from "./materia";

describe("cristal", () => {
  it("toma velo y filo de la materia del tema", () => {
    expect(glass.bg).toBe(materia.glass);
    expect(glass.border).toContain(materia.edge);
  });
});

describe("medida de prosa", () => {
  it("56ch realiza unos 65 caracteres por línea", () => {
    const CHARACTERS_PER_CH = 1.259;
    const RAGGED_FILL = 0.92;
    expect(
      Math.round(parseInt(grid.prose, 10) * CHARACTERS_PER_CH * RAGGED_FILL),
    ).toBe(65);
  });

  /* `text-wrap: balance` deja de llenar la caja y anula `prose`: solo en
     titulares y piezas cortas, y cada una declarada aquí. */
  it("solo estos ficheros equilibran líneas", () => {
    const balanced = productionSources()
      .filter(({ code }) => /text-wrap(-style)?:\s*balance/.test(code))
      .map(({ path }) => path)
      .sort();
    expect(balanced).toEqual([
      "src/components/legal/legalPage.parts.tsx",
      "src/components/scenes/materia/Paper.tsx",
      "src/components/sections/Journey/Journey.tsx",
      "src/components/ui/Typography/Typography.tsx",
    ]);
  });
});
