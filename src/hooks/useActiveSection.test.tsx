import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useActiveSectionKey } from "./useActiveSection";

const VIEWPORT = 900;

/** Coloca cada sección con su borde superior e inferior respecto al viewport. */
function place(rects: Record<string, readonly [number, number]>): void {
  document.body.replaceChildren();
  for (const [id, [top, bottom]] of Object.entries(rects)) {
    const section = document.createElement("section");
    section.id = id;
    section.getBoundingClientRect = () =>
      ({ top, bottom, height: bottom - top }) as DOMRect;
    document.body.append(section);
  }
}

function moveTo(
  rects: Record<string, readonly [number, number]>,
  event = "scroll",
): void {
  act(() => {
    place(rects);
    window.dispatchEvent(new Event(event));
  });
}

beforeEach(() => {
  vi.stubGlobal("innerHeight", VIEWPORT);
  vi.stubGlobal("scrollY", 1);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("useActiveSectionKey", () => {
  it("no marca nada mientras el centro del viewport sigue en el hero", () => {
    place({ story: [451, 1200] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBeNull();

    moveTo({ story: [450, 1200] });
    expect(result.current).toBe("story");
  });

  it("arriba del todo no marca nada aunque el hero sea bajo", () => {
    vi.stubGlobal("scrollY", 0);
    place({ story: [400, 1200] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBeNull();
  });

  it("gana la sección que contiene el centro, no la que asoma por abajo", () => {
    place({ journey: [-300, 648], contact: [648, 1500] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBe("journey");
  });

  it("el cambio ocurre en el reparto exacto: ahí gana la de abajo", () => {
    place({ journey: [-300, 451], contact: [451, 1500] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBe("journey");

    moveTo({ journey: [-300, 450], contact: [450, 1500] });
    expect(result.current).toBe("contact");
  });

  it("con el centro en un hueco decide la superficie visible, y en empate la de abajo", () => {
    place({ features: [-500, 300], journey: [700, 1500] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBe("features");

    moveTo({ features: [-500, 300], journey: [600, 1500] });
    expect(result.current).toBe("journey");
  });

  it("una sección corta colocada bajo la barra gana a la que contiene el centro", () => {
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      scrollPaddingTop: "80px",
    } as CSSStyleDeclaration);
    place({ story: [80, 422], features: [422, 3000] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBe("story");

    moveTo({ story: [-1, 341], features: [341, 2919] });
    expect(result.current).toBe("features");
    vi.restoreAllMocks();
  });

  it("vuelve a null cuando ninguna sección está en pantalla, también con resize", () => {
    place({ contact: [0, 900] });
    const { result } = renderHook(() => useActiveSectionKey());
    expect(result.current).toBe("contact");

    moveTo({ contact: [-900, 0] }, "resize");
    expect(result.current).toBeNull();
  });

  it("comparte un único listener de scroll y lo retira con el último suscriptor", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const count = (spy: typeof add | typeof remove): number =>
      spy.mock.calls.filter(([type]) => type === "scroll").length;

    const first = renderHook(() => useActiveSectionKey());
    const second = renderHook(() => useActiveSectionKey());
    expect(count(add)).toBe(1);

    first.unmount();
    expect(count(remove)).toBe(0);
    second.unmount();
    expect(count(remove)).toBe(1);
  });
});
