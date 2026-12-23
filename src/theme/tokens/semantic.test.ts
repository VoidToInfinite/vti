import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { semanticDark, semanticLight } from "./semantic";

/* El texto contra sus fondos lo mide `contrast.test.ts`. */
describe("roles semánticos", () => {
  it("los dos temas exponen los mismos roles", () => {
    expect(Object.keys(semanticDark)).toEqual(Object.keys(semanticLight));
  });

  it.each([
    ["claro", semanticLight],
    ["oscuro", semanticDark],
  ] as const)(
    "%s: el contorno de un campo se distingue de su relleno y de la página (WCAG 1.4.11)",
    (_name, semantic) => {
      for (const background of [semantic.surface, semantic.bg]) {
        expect(
          contrastRatio(semantic.borderStrong, background),
        ).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it.each([
    ["claro", semanticLight],
    ["oscuro", semanticDark],
  ] as const)(
    "%s: la tinta de marca se lee sobre la página",
    (_n, semantic) => {
      expect(
        contrastRatio(semantic.brandText, semantic.bg),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});
