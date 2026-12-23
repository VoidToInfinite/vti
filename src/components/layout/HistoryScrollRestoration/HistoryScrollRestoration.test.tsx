import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HistoryScrollRestoration } from "./HistoryScrollRestoration";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

function Page(): React.ReactElement {
  return (
    <>
      <HistoryScrollRestoration />
      <header>
        <a href="/que-es">Qué es</a>
      </header>
      <main
        id="main"
        tabIndex={-1}
      />
      <section id="journey" />
      <button>Fuera</button>
      <footer>
        <a href="/privacidad">Privacidad</a>
      </footer>
    </>
  );
}

function navigateFrom(role: "link" | "button", name: string): void {
  pathname = "/";
  const { rerender } = render(<Page />);
  screen.getByRole(role, { name }).focus();
  pathname = "/privacidad";
  rerender(<Page />);
}

describe("HistoryScrollRestoration", () => {
  it.each(["Qué es", "Privacidad"])(
    "al cambiar de ruta desde «%s» el foco pasa al contenido",
    (name) => {
      navigateFrom("link", name);
      expect(screen.getByRole("main")).toHaveFocus();
    },
  );

  it("si el foco se había perdido, también pasa al contenido", () => {
    pathname = "/";
    const { rerender } = render(<Page />);
    expect(document.body).toHaveFocus();
    pathname = "/que-es";
    rerender(<Page />);
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("Atrás entre anclas lleva el foco a la sección de la URL", () => {
    pathname = "/";
    window.history.replaceState(null, "", "/#journey");
    render(<Page />);
    screen.getByRole("button").focus();
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(document.getElementById("journey")).toHaveFocus();

    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("fuera de la barra y del pie no mueve el foco", () => {
    navigateFrom("button", "Fuera");
    expect(screen.getByRole("button")).toHaveFocus();
  });
});
