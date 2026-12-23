import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import {
  materia,
  materiaDark,
  materiaDeclarations,
  materiaInk,
  materiaLight,
} from "./materia";

describe.each([
  ["claro", materiaLight],
  ["oscuro", materiaDark],
] as const)("materia en %s", (_name, colors) => {
  it.each([
    ["ink", "paper"],
    ["body", "paper"],
    ["ink", "card"],
    ["body", "card"],
    ["inverse", "ink"],
    ["ink", "solid"],
  ] as const)("%s sobre %s se lee a cualquier tamaño (4,5:1)", (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["paper", "card"] as const)(
    "el violeta de los rótulos y enlaces llega a 4,5:1 sobre %s",
    (bg) => {
      expect(contrastRatio(colors.violet, colors[bg])).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );

  it("el anillo de foco se distingue del papel (3:1)", () => {
    expect(contrastRatio(colors.accent, colors.paper)).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("declara una variable CSS por rol, con el nombre que leen los componentes", () => {
    const css = materiaDeclarations(colors);
    for (const [role, reference] of Object.entries(materia)) {
      const name = /^var\((--e-[a-z]+)\)$/.exec(reference)?.[1];
      expect(css).toContain(`${name}: ${colors[role as keyof typeof colors]};`);
    }
  });
});

it("el hueso de «To» se lee sobre el azul fijo del hero en los dos temas", () => {
  expect(
    contrastRatio(materiaInk.bone, materiaInk.blue),
  ).toBeGreaterThanOrEqual(4.5);
});
