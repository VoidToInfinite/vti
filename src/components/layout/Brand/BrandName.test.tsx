import { describe, expect, it } from "vitest";
import { renderWithProviders, screen } from "@/test/test-utils";
import { BrandName } from "./BrandName";

describe("BrandName", () => {
  it("escribe la marca en un solo texto, así que se lee sin espacios", () => {
    renderWithProviders(<BrandName />);
    expect(screen.getByText("VoidToInfinite").childElementCount).toBe(0);
  });
});
