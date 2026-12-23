import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HistoryScrollRestoration } from "./HistoryScrollRestoration";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

function Page(): React.ReactElement {
  return (
    <>
      <HistoryScrollRestoration />
      <main
        id="main"
        tabIndex={-1}
      />
      <button>Fuera</button>
      <footer>
        <a href="/privacidad">Privacidad</a>
      </footer>
    </>
  );
}

function navigateFrom(role: "link" | "button"): void {
  pathname = "/";
  const { rerender } = render(<Page />);
  screen.getByRole(role).focus();
  pathname = "/privacidad";
  rerender(<Page />);
}

describe("HistoryScrollRestoration", () => {
  it("al cambiar de ruta desde el pie, el foco pasa al contenido", () => {
    navigateFrom("link");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("fuera del pie no mueve el foco", () => {
    navigateFrom("button");
    expect(screen.getByRole("button")).toHaveFocus();
  });
});
