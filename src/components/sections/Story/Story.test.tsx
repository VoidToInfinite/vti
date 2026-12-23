import { describe, expect, it } from "vitest";
import { links } from "@/config/links";
import { ROUTES, SITE } from "@/config/site";
import i18n from "@/i18n/config";
import esCommon from "@/i18n/locales/es/common.json";
import enCommon from "@/i18n/locales/en/common.json";
import enHome from "@/i18n/locales/en/home.json";
import esHome from "@/i18n/locales/es/home.json";
import { renderWithProviders, screen } from "@/test/test-utils";
import { Story } from "./Story";

const { cta, hero, story } = esHome.Home;

describe("Story", () => {
  it("abre con la frase del proyecto y un botón que lleva a su titular", () => {
    const { container } = renderWithProviders(<Story />);
    expect(screen.getByText(hero.tagline)).toBeInTheDocument();

    const target = screen
      .getByRole("link", { name: cta.story })
      .getAttribute("href");
    const title = container.querySelector<HTMLElement>(target ?? "");
    expect(title).toHaveTextContent(`${story.titleLead} ${story.titleAccent}`);
    expect(title?.tabIndex).toBe(-1);
  });

  it("«Leer la historia» queda fuera de #story: el Tab tras el enlace del menú no vuelve arriba", () => {
    const { container } = renderWithProviders(<Story />);
    const section = container.querySelector("section#story");
    expect(section).toContainElement(screen.getByRole("heading"));
    expect(section).not.toContainElement(
      screen.getByRole("link", { name: cta.story }),
    );
  });

  /* El título de la portada promete autor, diseño, tecnología y sistema de
     diseño; el rediseño del 2026-12-23 dejó el texto sin ninguno de los cuatro. */
  it.each([
    [
      "es",
      esHome.Home.story.context,
      esCommon.Common.Navigation.about,
      ROUTES.about,
      ["diseño", "tecnología", "sistema de diseño"],
    ],
    [
      "en",
      enHome.Home.story.context,
      enCommon.Common.Navigation.about,
      "/en/what-is",
      ["design", "technology", "design system"],
    ],
  ] as const)(
    "en %s dice quién y qué, y enlaza a la página que lo explica",
    async (locale, context, label, href, terms) => {
      await i18n.changeLanguage(locale);
      try {
        renderWithProviders(<Story />);
        expect(screen.getByText(context)).toBeInTheDocument();
        for (const term of [SITE.author, ...terms, "System Design Kit"]) {
          expect(context).toContain(term);
        }
        expect(screen.getByRole("link", { name: label })).toHaveAttribute(
          "href",
          href,
        );
      } finally {
        await i18n.changeLanguage("es");
      }
    },
  );

  it("la salida a la comunidad avisa de que abre otra pestaña", () => {
    renderWithProviders(<Story />);
    expect(
      screen.getByRole("link", {
        name: `${story.communityLink} ${esCommon.Common.Nav.newTab}`,
      }),
    ).toHaveAttribute("href", links.discord);
  });
});
