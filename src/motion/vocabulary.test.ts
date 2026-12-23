import { describe, expect, it } from "vitest";
import { motion } from "@/theme/tokens/motion";
import { OVERLAY, PRESS } from "./vocabulary";

describe("vocabulario de movimiento", () => {
  it("los paneles abren más despacio de lo que cierran, con peldaños del token", () => {
    expect(OVERLAY).toEqual({
      openMs: motion.durationMs.base,
      closeMs: motion.durationMs.fast,
      closedScale: 0.97,
    });
    expect(OVERLAY.openMs).toBeGreaterThan(OVERLAY.closeMs);
  });

  it("pulsar responde con la duración corta y la curva que se asienta", () => {
    expect(PRESS).toEqual({
      durationMs: motion.durationMs.fast,
      easing: motion.easing.settle,
      activeScale: 0.98,
      hoverGuard: "(hover: hover) and (pointer: fine)",
    });
  });
});
