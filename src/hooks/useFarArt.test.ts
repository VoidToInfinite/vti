import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFarArt } from "./useFarArt";

function placeSection(top: number): void {
  document.body.innerHTML = '<section id="features"></section>';
  const section = document.getElementById("features") as HTMLElement;
  section.getBoundingClientRect = () => ({ top }) as DOMRect;
}

describe("useFarArt", () => {
  beforeEach(() => {
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("scrollY", 0);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("espera al primer desplazamiento y no vuelve a esconder el arte", () => {
    placeSection(1500);
    const { result } = renderHook(() => useFarArt("features"));
    expect(result.current).toBe(true);

    act(() => {
      vi.stubGlobal("scrollY", 1);
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(false);

    act(() => {
      vi.stubGlobal("scrollY", 0);
      window.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toBe(false);
  });

  it("no espera si la sección ya asoma sin desplazarse", () => {
    placeSection(700);
    const { result } = renderHook(() => useFarArt("features"));
    expect(result.current).toBe(false);
  });
});
