import { describe, expect, it } from "vitest";
import { NAV_GROUPS } from "@/config/navigation";
import esHome from "@/i18n/locales/es/home.json";
import { renderWithProviders, screen, within } from "@/test/test-utils";
import { Features } from "./Features";

const { features, story } = esHome.Home;

describe("Features", () => {
  it("recibe los tres destinos de «Descubre» con un titular que admite foco", () => {
    const { container } = renderWithProviders(<Features />);
    const targets = NAV_GROUPS.flatMap((group) => group.items)
      .filter((item) => item.kind === "feature")
      .map((item) => item.href.replace("/", ""));
    expect(targets).toHaveLength(3);
    for (const target of targets) {
      const title = container.querySelector<HTMLElement>(target);
      expect(title?.tagName).toBe("H3");
      expect(title?.tabIndex).toBe(-1);
    }
  });

  it.each(["learning", "imagination", "gaming"] as const)(
    "%s cuenta su texto, sus cuatro ideas y una salida a Contacto",
    (key) => {
      renderWithProviders(<Features />);
      const copy = features[key];
      const region = within(screen.getByRole("article", { name: copy.title }));
      expect(region.getByText(copy.body)).toBeInTheDocument();
      expect(
        region.getAllByRole("listitem").map((item) => item.textContent),
      ).toEqual(Object.values(copy.bullets));
      expect(region.getByRole("link", { name: copy.cta })).toHaveAttribute(
        "href",
        "#contact",
      );
    },
  );

  it("conserva los cuatro pilares y la declaración", () => {
    const { container } = renderWithProviders(<Features />);
    for (const { title, body } of Object.values(story.pillars)) {
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText(body)).toBeInTheDocument();
    }
    expect(container).toHaveTextContent(
      Object.values(story.statement).join(" "),
    );
  });

  it("«Imagina» no hereda el ancho de la columna de texto, más estrecha que la palabra", () => {
    renderWithProviders(<Features />);
    const word = screen.getByRole("heading", {
      name: features.imagination.title,
    });
    const limits = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => rule.cssText.includes("max-width: 27em"))
      .map((rule) => (rule as CSSStyleRule).selectorText);
    expect(limits).toHaveLength(1);
    expect(word.matches(limits[0])).toBe(false);
    expect(word.parentElement?.matches(limits[0])).toBe(false);
    expect(word.nextElementSibling?.matches(limits[0])).toBe(true);
  });
});
