import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderWithProviders, screen } from "@/test/test-utils";
import { Hero } from "./Hero";
import { HERO_PRELOADS } from "./hero.layers";

describe("Hero", () => {
  it("se lee «Void To Infinite», con espacios, aunque cada palabra tenga su letra", () => {
    renderWithProviders(<Hero />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Void To Infinite",
    );
  });

  it("todo su arte es decorativo", () => {
    const { container } = renderWithProviders(<Hero />);
    const art = container.querySelectorAll("img");
    expect(art.length).toBeGreaterThan(10);
    for (const image of art) expect(image).toHaveAttribute("alt", "");
  });

  it.each(["light", "dark"] as const)(
    "precarga en %s imágenes que el propio hero pinta",
    (skin) => {
      const { container } = renderWithProviders(<Hero />);
      const painted = [...container.querySelectorAll("img")].map((image) =>
        image.getAttribute("src"),
      );
      for (const { srcSet } of HERO_PRELOADS[skin]) {
        const [file] = srcSet.split(" ");
        expect(painted).toContain(file);
        expect(existsSync(join(process.cwd(), "public", file))).toBe(true);
      }
    },
  );

  it("con la letra ampliada, una pantalla de escritorio conserva el alto de la portada", () => {
    renderWithProviders(<Hero />);
    const css = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .map((rule) => rule.cssText)
      .filter((rule) => rule.includes("height: var(--hero)"));
    expect(css.join("\n")).toContain("(min-width: 1024px)");
  });

  it("«Infinite» crece hacia la izquierda si el lector amplía el espaciado", () => {
    renderWithProviders(<Hero />);
    const style = getComputedStyle(screen.getByText("Infinite"));
    expect(style.display).toBe("flex");
    expect(style.justifyContent).toBe("flex-end");
  });
});
