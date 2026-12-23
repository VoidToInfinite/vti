import { describe, expect, it } from "vitest";
import { productionSources } from "@/test/productionSources";
import { glassDark, glassLight } from "./glass";
import { grid } from "./grid";
import { materiaDark, materiaLight } from "./materia";

describe("cristal", () => {
  it("comparte desenfoque y toma velo y filo de la materia de cada tema", () => {
    expect(glassLight.blur).toBe("blur(14px) saturate(1.3)");
    expect(glassDark.blur).toBe(glassLight.blur);
    expect(glassLight.bg).toBe(materiaLight.glass);
    expect(glassDark.bg).toBe(materiaDark.glass);
    expect(glassLight.border).toContain(materiaLight.edge);
    expect(glassDark.border).toContain(materiaDark.edge);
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
