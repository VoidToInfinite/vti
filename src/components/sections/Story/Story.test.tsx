import { describe, expect, it } from "vitest";
import { links } from "@/config/links";
import esCommon from "@/i18n/locales/es/common.json";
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

  it("la salida a la comunidad avisa de que abre otra pestaña", () => {
    renderWithProviders(<Story />);
    expect(
      screen.getByRole("link", {
        name: `${story.communityLink} ${esCommon.Common.Nav.newTab}`,
      }),
    ).toHaveAttribute("href", links.discord);
  });
});
