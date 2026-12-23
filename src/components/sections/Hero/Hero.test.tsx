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
});
