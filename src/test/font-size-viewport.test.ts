import { describe, expect, it } from "vitest";
import { type as typeTokens } from "@/theme/tokens/type";
import { productionSources } from "./productionSources";

/*
 * Un tamaño de letra que depende del ancho de la ventana (`vw`, o `--s`, que
 * es `100vw / 1440`) lleva siempre un suelo en rem: sin él no crece cuando el
 * lector agranda el texto (WCAG 1.4.4), y un suelo en píxeles tampoco crece.
 */
const VIEWPORT = /\d(?:vw|vh|dvh|svh|lvh|vmin|vmax)\b|var\(--[su]\)/;

/** El título del hero es un rótulo que encaja con la ilustración: su texto se
 *  repite a tamaño de lectura en la barra y en «Qué es». */
const EXEMPT = "src/components/sections/Hero/Hero.tsx";

/** Un peldaño de la escala cuenta por lo que vale, no por su nombre. */
function tokenSize(step: string): string {
  return typeTokens.scale[step as keyof typeof typeTokens.scale].size;
}

function fluidSizes(code: string): string[] {
  return [...code.matchAll(/(?<![\w-])font(?:-size)?:\s*([^;]+);/g)]
    .map(([, value]) =>
      value
        .replace(/\s+/g, " ")
        .replace(/\$\{type\.scale\.(\w+)\.size\}/g, (_, step: string) =>
          tokenSize(step),
        )
        .replace(
          /\$\{type\.canvas\.(\w+)\}/g,
          (_, step: string) =>
            typeTokens.canvas[step as keyof typeof typeTokens.canvas],
        ),
    )
    .filter((value) => VIEWPORT.test(value));
}

function breaksRule(value: string): boolean {
  return !/\drem\b|\}rem\b/.test(value) || /\dpx\b/.test(value);
}

describe("letra fluida", () => {
  const found = productionSources().flatMap(({ path, code }) =>
    fluidSizes(code).map((value) => ({ path, value })),
  );

  it("lleva un suelo en rem y ningún píxel, salvo el rótulo del hero", () => {
    expect(found.length).toBeGreaterThan(12);
    expect(
      found.filter(({ path, value }) => path !== EXEMPT && breaksRule(value)),
    ).toEqual([]);
    expect(found.filter(({ path }) => path === EXEMPT)).toHaveLength(3);
  });

  it("la escala del tema cumple la misma regla", () => {
    const sizes = [
      ...Object.values(typeTokens.scale).map((step) => step.size),
      ...Object.values(typeTokens.canvas),
    ].filter((size) => VIEWPORT.test(size));
    expect(sizes.length).toBeGreaterThan(12);
    expect(sizes.filter(breaksRule)).toEqual([]);
  });

  it.each([
    ["font-size: clamp(34px, 7vw, 258px);", true],
    ["font: 800 calc(86 * var(--s)) / 1 serif;", true],
    ["font-size: max(2rem, calc(56 * var(--s)));", false],
    ["font-size: max(${type.scale.body.size}, 13vw);", false],
    ["font-size: max(${type.fontPaper}, 13vw);", true],
  ])("la regla distingue %s", (code, broken) => {
    expect(fluidSizes(code).map(breaksRule)).toEqual([broken]);
  });

  it("ignora lo que no depende de la ventana", () => {
    expect(fluidSizes("font-size: 18px; padding: 5vw;")).toEqual([]);
  });
});
