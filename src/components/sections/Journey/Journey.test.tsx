import { describe, expect, it } from "vitest";
import esHome from "@/i18n/locales/es/home.json";
import { renderWithProviders, screen } from "@/test/test-utils";
import { Journey } from "./Journey";

const { journey } = esHome.Home;

describe("Journey", () => {
  it("recorre las seis paradas en orden y numeradas", () => {
    renderWithProviders(<Journey />);
    expect(
      screen.getAllByRole("listitem").map((stop) => stop.textContent),
    ).toEqual(
      Object.values(journey.steps).map(
        ({ label, body }, index) => `${index + 1}. ${label}${body}`,
      ),
    );
  });

  it("las flechas de la ruta giran hacia la siguiente parada", () => {
    renderWithProviders(<Journey />);
    expect(
      screen
        .getAllByRole("listitem")
        .slice(1)
        .map((stop) =>
          Math.cos(
            (parseFloat(stop.style.getPropertyValue("--turn")) * Math.PI) / 180,
          ) > 0.5
            ? "derecha"
            : "abajo o izquierda",
        ),
    ).toEqual([
      "derecha",
      "derecha",
      "abajo o izquierda",
      "abajo o izquierda",
      "abajo o izquierda",
    ]);
  });

  it("da nombre a la sección y conserva la cita", () => {
    const { container } = renderWithProviders(<Journey />);
    expect(screen.getByRole("region", { name: journey.title })).toHaveAttribute(
      "id",
      "journey",
    );
    expect(container.querySelector("blockquote")).toHaveTextContent(
      journey.quote,
    );
  });
});
