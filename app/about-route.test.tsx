import { describe, expect, it } from "vitest";
import { renderWithProviders, screen } from "@/test/test-utils";
import { SITE } from "@/config/site";
import { metadata as esMetadata } from "./(es)/que-es/page";
import { AboutRoute } from "./AboutRoute";
import { metadata as enMetadata } from "./en/what-is/page";

describe("página «¿Qué es VoidToInfinite?»", () => {
  it.each([
    ["es", esMetadata, "/que-es", "¿Qué es VoidToInfinite?"],
    ["en", enMetadata, "/en/what-is", "What is VoidToInfinite?"],
  ])("en %s declara su título y su canónica", (_, metadata, path, title) => {
    expect(metadata.title).toBe(title);
    expect(metadata.alternates?.canonical).toBe(`${SITE.url}${path}`);
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
  });

  it("tiene un solo h1 dentro del destino del enlace de salto", () => {
    renderWithProviders(<AboutRoute locale="es" />);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toContainElement(screen.getByRole("heading", { level: 1 }));
  });
});
