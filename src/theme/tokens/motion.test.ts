import { describe, expect, it } from "vitest";
import { motion } from "./motion";

describe("motion", () => {
  it("duration y durationMs son la misma escala en dos formatos", () => {
    expect(motion.durationMs).toEqual({
      fast: 100,
      base: 200,
      spin: 700,
      spinReduced: 2100,
    });
    expect(motion.duration).toEqual(
      Object.fromEntries(
        Object.entries(motion.durationMs).map(([step, ms]) => [
          step,
          `${ms}ms`,
        ]),
      ),
    );
  });

  it("ninguna curva sobrepasa su destino: la interfaz no rebota", () => {
    expect(motion.easing).toEqual({
      standard: "cubic-bezier(0.4, 0, 0.2, 1)",
      settle: "cubic-bezier(0.23, 1, 0.32, 1)",
    });
    for (const curve of Object.values(motion.easing)) {
      const [, y1, , y2] = curve.match(/[\d.]+/g)!.map(Number);
      expect(Math.max(y1, y2)).toBeLessThanOrEqual(1);
    }
  });
});
