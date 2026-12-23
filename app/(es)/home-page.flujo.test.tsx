import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "@testing-library/react";
import {
  renderWithProviders,
  screen,
  type RenderResult,
} from "@/test/test-utils";
import { EN_ROUTES } from "@/config/site";
import i18n from "@/i18n/config";
import HomePage from "./page";
import { LocaleShell } from "../providers";

/*
 * Lente end-to-end: la pagina COMPLETA, no cada seccion por separado. Los
 * tests de Hero/Story/Journey/Features/Contact/HomeSections cuentan
 * encabezados o regiones dentro de SU contenedor, asi que ninguno puede ver
 * un segundo h1 en la pagina ni comprobar el flujo completo hero -> gate por
 * tema -> footer. Estos casos cubren ese hueco.
 *
 * REESCRITURA (spec 2026-07-28-landing-v2-secciones-design.md, D1/D2/D3,
 * tarea Flow F): la version anterior de este archivo asumia que `Story` era
 * una superficie SIEMPRE oscura (ThemeProvider anidado forzado) y que
 * `About` existia entre `Features` y `Contact`. Las dos premisas dejaron de
 * ser ciertas -- `About` se elimina (D1) y las 4 secciones de tema claro
 * (`Story`/`Journey`/`Features`/`Contact`, D2) ahora se montan o no segun el
 * tema de la PAGINA completa (`HomeSections`, D3): claro monta las 4, en
 * orden, entre el hero y el footer; oscuro no monta ninguna (el encargo del
 * usuario, spec §1, es "tema oscuro: solo hero y footer").
 *
 * ENMIENDA 2026-08-14: vuelve a haber una seccion `About` entre `Features` y
 * `Contact`, y NO es la que D1 elimino. Aquella era una declaracion de marca
 * (funcion que el tagline del pie ya cubria, motivo por el que se retiro);
 * esta es el bloque de hechos verificables de F3.3 del plan premium, que el
 * mockup no podia prever porque su encargo es posterior. El porque completo
 * vive en el docblock de `src/components/sections/About/About.tsx`. Los dos
 * casos de abajo la incluyen en su lista de secciones.
 */

function stubMatchMedia(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  stubMatchMedia();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  // i18n es un singleton del proceso de test: sin esto el idioma se filtra
  // a los demas archivos de la suite.
  if (i18n.language !== "es") {
    await act(async () => {
      await i18n.changeLanguage("es");
    });
  }
});

/*
 * `HomePage` monta `Navbar` y `Hero`. Los dos consumian `useStage()`
 * (tareas C4/C5) hasta la revision 2026-08-11: primero Navbar/Hero pasaron
 * su intro de carga a CSS estatico (Task 10), y despues la maquina entera
 * (`useStage()`/`StageProvider`) se retiro por quedarse sin consumidores
 * reales (Task 27) -- `HeroBackdrop`, el ultimo que le avisaba, dejo de
 * hacerlo. Se renderiza `<HomePage />` directamente, sin ningun envoltorio
 * de proveedor propio de este archivo.
 */
function renderHomePage(): RenderResult {
  /*
   * El envoltorio `LocaleShell locale="es"` reproduce `app/(es)/layout.tsx`
   * (2026-09-04): desde el frente del presupuesto de JS, la cáscara del sitio
   * (`Navbar`/`Footer`) la monta ese layout y no la página, porque es el
   * ancestro común de las ocho páginas y es lo que impide que Turbopack la
   * emita dos veces en las portadas (ver el docblock de `app/providers.tsx`).
   * Montar la página sin él dejaría este fichero comprobando un árbol que en
   * producción no existe.
   */
  return renderWithProviders(
    <LocaleShell locale="es">
      <HomePage />
    </LocaleShell>,
  );
}

describe("Home (pagina completa)", () => {
  it("tiene UN solo h1 en toda la pagina y precede al primer h2", () => {
    const { container } = renderHomePage();

    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Void To Infinite");

    const encabezados = Array.from(container.querySelectorAll("h1,h2"));
    expect(encabezados.length).toBeGreaterThan(1);
    expect(encabezados[0]).toBe(h1s[0]);
    expect(encabezados[1].tagName).toBe("H2");
    expect(
      h1s[0].compareDocumentPosition(encabezados[1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  /*
   * EL IDIOMA SE CAMBIA NAVEGANDO (2026-08-18). Sustituye a "cambiar el idioma
   * desde la barra reescribe los dos escalones del hero", que montaba la home
   * castellana, pulsaba el `<button>` de inglés y comprobaba que la copia del
   * hero cambiaba EN SITIO.
   *
   * Ese comportamiento se retiró a propósito, no se rompió: el idioma vivía
   * solo en memoria, así que el inglés no tenía URL -- no se podía compartir,
   * ni marcar, ni indexar, y Atrás no lo deshacía (tres críticas seguidas lo
   * midieron). Ahora el control es un `<a href>` y el inglés de la portada
   * vive en `/en`, un documento propio horneado por el build; lo que este
   * fichero puede comprobar desde jsdom -- donde no hay navegación real -- es
   * que el destino existe y es el correcto. Que ese destino RENDERIZA inglés
   * en el primer render lo mide `app/en/en-routes.test.tsx`, sobre la página
   * inglesa de verdad.
   */
  it("el selector del hero ofrece el inglés como NAVEGACIÓN a /en, no como conmutador en memoria", () => {
    renderHomePage();

    /*
     * `hidden: true` desde la hoja de navegación móvil (Task 10, regla 40).
     * El selector de idioma de la BARRA es mobile-first: su regla base es
     * `display: none` y solo vuelve dentro de `@media md` (bajo 768 px el
     * idioma vive dentro de la hoja, ver `NavSheet.tsx`). jsdom no evalúa
     * ningún `@media` (regla 36), así que computa siempre la regla base y
     * `getByRole` sin `hidden` no encontraría ese enlace.
     */
    const enlaceEn = screen.getAllByRole("link", {
      name: /english/i,
      hidden: true,
    });
    expect(enlaceEn.length).toBeGreaterThan(0);
    for (const enlace of enlaceEn) {
      expect(enlace).toHaveAttribute("href", EN_ROUTES.home);
      expect(enlace).toHaveAttribute("hreflang", "en");
    }
  });

  /*
   * Gate por tema (D3, tarea Flow F): CLARO es el arranque por defecto (sin
   * nada guardado en localStorage) -- `HomeSections` monta las 4 secciones
   * de tema claro, en el orden D2, entre el hero y el footer.
   */
  it("con el tema de pagina en CLARO (por defecto), se montan las 4 secciones en orden entre el hero y el footer", () => {
    const { container } = renderHomePage();

    const h1 = container.querySelector("h1");
    expect(h1).not.toBeNull();

    const seccionIds = ["story", "features", "journey", "contact", "about"];
    const secciones = seccionIds.map((id) => {
      const el = container.querySelector(`section#${id}`);
      expect(el, `falta la seccion #${id}`).not.toBeNull();
      return el as HTMLElement;
    });

    // Orden real en el documento: cada seccion sigue a la anterior, y la
    // primera sigue al h1 del hero.
    let anterior: Element = h1 as Element;
    for (const seccion of secciones) {
      expect(
        anterior.compareDocumentPosition(seccion) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      anterior = seccion;
    }

    const footer = container.querySelector("footer");
    expect(footer, "falta el footer").not.toBeNull();
    expect(
      anterior.compareDocumentPosition(footer as Element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("con el tema de pagina en OSCURO (real), se montan las 4 secciones ademas del hero y el footer", () => {
    window.localStorage.setItem("vti-theme", "dark");
    const { container } = renderHomePage();

    expect(container.querySelector("h1")).not.toBeNull();
    expect(container.querySelector("footer")).not.toBeNull();
    for (const id of ["story", "features", "journey", "contact", "about"]) {
      expect(container.querySelector(`section#${id}`)).not.toBeNull();
    }
  });
});
