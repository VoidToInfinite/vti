import { describe, expect, it } from "vitest";
import { OVERLAY, PRESS } from "@/motion/vocabulary";
import { motion } from "@/theme/tokens/motion";
import { productionSources } from "./productionSources";

const sources = productionSources();

function consumers(pattern: RegExp, owner: string): string[] {
  return sources
    .filter(({ path, code }) => path !== owner && pattern.test(code))
    .map(({ path }) => path);
}

/* Un valor que nadie lee es un nombre que promete un movimiento que no existe.
   Se mide por campo: un grupo vivo escondía campos muertos. */
describe("todo valor de movimiento tiene un consumidor real", () => {
  it("el barrido ve el código de producción", () => {
    expect(sources.length).toBeGreaterThan(50);
    expect(consumers(/\bPRESS\.inexistente\b/, "")).toEqual([]);
  });

  it.each([
    ...Object.keys(OVERLAY).map((field) => `OVERLAY.${field}`),
    ...Object.keys(PRESS).map((field) => `PRESS.${field}`),
  ])("%s", (name) => {
    expect(
      consumers(
        new RegExp(`\\b${name.replace(".", "\\.")}\\b`),
        "src/motion/vocabulary.ts",
      ),
    ).not.toEqual([]);
  });

  it.each(Object.keys(motion.durationMs))("motion.duration.%s", (step) => {
    expect(
      consumers(
        new RegExp(`\\bduration(?:Ms)?\\.${step}\\b`),
        "src/theme/tokens/motion.ts",
      ),
    ).not.toEqual([]);
  });

  it.each(Object.keys(motion.easing))("motion.easing.%s", (step) => {
    expect(
      consumers(
        new RegExp(`\\beasing\\.${step}\\b`),
        "src/theme/tokens/motion.ts",
      ),
    ).not.toEqual([]);
  });
});
