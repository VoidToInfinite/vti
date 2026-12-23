import styled from "styled-components";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/test-utils";
import { drifts, leaves, skinImage, tornSheet } from "./materia.styles";

const ScDrift = styled.i`
  ${drifts}
`;
const ScLeave = styled.i`
  ${leaves}
`;
const ScSkin = styled.i`
  ${skinImage("papel")}
`;

const ScTorn = styled.i`
  ${tornSheet("hoja", "9", "11px", "22px")}
`;

/** Condiciones (`@media`, `@supports`) que rodean cada `animation` inyectada. */
function animationGuards(rules: CSSRuleList, guards: string[] = []): string[] {
  return [...rules].flatMap((rule) => {
    const group = rule as CSSMediaRule;
    if (group.cssRules && !/^@keyframes/.test(rule.cssText)) {
      const condition = rule.cssText.slice(0, rule.cssText.indexOf("{"));
      return animationGuards(group.cssRules, [...guards, condition]);
    }
    return /animation(-timeline)?:/.test(rule.cssText) &&
      !/^@keyframes/.test(rule.cssText)
      ? [guards.join(" ")]
      : [];
  });
}

describe("movimiento de las capas", () => {
  it("solo existe con líneas de tiempo de scroll y sin «reducir movimiento»", () => {
    renderWithProviders(
      <>
        <ScDrift />
        <ScLeave />
      </>,
    );
    const guards = [...document.styleSheets].flatMap((sheet) =>
      animationGuards(sheet.cssRules),
    );
    expect(guards.length).toBeGreaterThanOrEqual(2);
    for (const guard of guards) {
      expect(guard).toContain("prefers-reduced-motion: no-preference");
      expect(guard).toContain("animation-timeline: view()");
    }
  });
});

describe("skinImage", () => {
  it("cambia de carpeta con el tema del documento, no con el de React", () => {
    renderWithProviders(<ScSkin />);
    const css = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      .join("\n");
    expect(css).toMatch(/\/e\/claro\/papel\.webp/);
    expect(css).toMatch(
      /:root\[data-theme="dark"\][^{]*\{[^}]*\/e\/oscuro\/papel\.webp/,
    );
  });
});

describe("tornSheet", () => {
  it("da al rasgado su grosor de escritorio dentro del corte ancho", () => {
    renderWithProviders(<ScTorn />);
    const wideRules = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => rule.cssText.startsWith("@media (min-width: 64em)"))
      .map((rule) => rule.cssText)
      .join("\n");
    expect(wideRules).toMatch(/border-image-width: 22px/);
  });
});

describe("tema oscuro sin JavaScript", () => {
  it("el arte oscuro responde también a la preferencia del sistema", () => {
    renderWithProviders(<ScSkin />);
    const withoutScript = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter(
        (rule): rule is CSSMediaRule =>
          rule instanceof CSSMediaRule &&
          rule.media.mediaText.includes("scripting: none") &&
          rule.media.mediaText.includes("prefers-color-scheme: dark"),
      )
      .map((rule) => rule.cssText)
      .join("");
    expect(withoutScript).toContain("/e/oscuro/papel.webp");
  });
});
