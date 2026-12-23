import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderWithProviders, screen, waitFor } from "@/test/test-utils";
import esHome from "@/i18n/locales/es/home.json";
import { STORAGE_KEYS } from "@/config/storage";
import { FRAGMENT_LANDING_SETTLE_MS } from "@/hooks/useFragmentLanding";
import { THEME_ATTRIBUTE } from "@/theme/resolveTheme";
import { HomeSections } from "./HomeSections";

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

/*
 * `<html data-theme>` NO se limpiaba entre tests, y jsdom no recrea el
 * documento dentro de un mismo fichero. Los tres tests que fijan
 * `vti-theme = "dark"` hacen que `ThemeProvider` escriba `data-theme="dark"`
 * en `<html>` (es su efecto de corrección de tema), y ese atributo sobrevivía
 * a los tests siguientes, que montan la rama CLARA. Desde el 2026-09-06 eso
 * importa de verdad: `isMountedBranchEffective` compara la rama montada con
 * ese atributo, así que un valor heredado del test anterior describe una
 * página que no es la que se está montando.
 */
function clearResolvedTheme(): void {
  document.documentElement.removeAttribute(THEME_ATTRIBUTE);
}

beforeEach(() => {
  window.localStorage.clear();
  clearResolvedTheme();
  stubMatchMedia();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  clearResolvedTheme();
  window.location.hash = "";
});

describe("HomeSections", () => {
  /*
   * CANDADO DE LA CRÍTICA #6, P0-1. `About` estuvo entre Features y Contacto
   * desde su entrega (Fase 3, 2026-08-14) y en la rama OSCURA era invisible:
   * la cadena de solapes hace que cada sección suba 100dvh sobre la cola de la
   * anterior, y Contacto —que mide exactamente un viewport y sube exactamente
   * un viewport— cubría About entera. Medido: `#about` en 15471→16003 y
   * `#contact` en 15103→16003 con z-index 3 contra 2, sin ninguna posición de
   * scroll en la que About se viera.
   *
   * Por qué este test y no uno de visibilidad: jsdom no hace layout ni pinta,
   * así que NO puede detectar un solape. Lo que sí puede atar es la invariante
   * estructural que lo evita — **About va después de Contacto, fuera de la
   * cadena** —, y esa invariante es exactamente lo que se rompió.
   *
   * Si alguien vuelve a mover About dentro de la cadena, este test se pone en
   * rojo antes de que nadie tenga que abrir un navegador en tema oscuro.
   */
  it("About va DESPUÉS de Contacto: dentro de la cadena de solapes quedaría tapada en oscuro", () => {
    const { container } = renderWithProviders(<HomeSections />);
    const ids = [...container.querySelectorAll("section[id]")].map((n) => n.id);
    const iContacto = ids.indexOf("contact");
    const iAbout = ids.indexOf("about");
    expect(
      iContacto,
      "no se encontró la sección de contacto",
    ).toBeGreaterThanOrEqual(0);
    expect(iAbout, "no se encontró la sección about").toBeGreaterThanOrEqual(0);
    expect(
      iAbout,
      "About vuelve a estar dentro de la cadena de solapes: en oscuro la cubre Contacto",
    ).toBeGreaterThan(iContacto);
  });

  it("en tema claro (por defecto, sin nada guardado) monta las 5 secciones, en orden story/features/journey/contact/about", () => {
    const { container } = renderWithProviders(<HomeSections />);

    const ids = Array.from(container.querySelectorAll("section")).map(
      (el) => el.id,
    );
    expect(ids).toEqual(["story", "features", "journey", "contact", "about"]);
  });

  it("en tema claro, el titulo real de Story esta presente (region con nombre accesible)", () => {
    renderWithProviders(<HomeSections />);

    const region = screen.getByRole("region", {
      name: (accessibleName) =>
        accessibleName.includes(esHome.Home.story.titleLead) &&
        accessibleName.includes(esHome.Home.story.titleAccent),
    });
    expect(region).toHaveAttribute("id", "story");
  });

  it("en tema oscuro (guardado en localStorage) monta las MISMAS 5 secciones que en claro, en el mismo orden", async () => {
    window.localStorage.setItem("vti-theme", "dark");
    const { container } = renderWithProviders(<HomeSections />);

    await waitFor(() => {
      const ids = Array.from(container.querySelectorAll("section")).map(
        (el) => el.id,
      );
      expect(ids).toEqual(["story", "features", "journey", "contact", "about"]);
      expect(document.documentElement.dataset.theme).toBe("dark");
    });
  });

  /*
   * CANDADO DE CABLEADO DEL HALLAZGO A (crítica externa #11): este componente
   * es el que decide qué rama de tema se monta, así que es el que tiene que
   * consumir `useFragmentLanding`. El mecanismo (cuándo, cuántas veces, las
   * guardas) se prueba entero en `src/hooks/useFragmentLanding.test.ts`; lo
   * único que este test protege es que el hook siga ENCHUFADO aquí -- si
   * alguien lo retira, la navegación con fragmento vuelve a aterrizar a miles
   * de píxeles del destino en tema oscuro y ningún test del hook se enteraría.
   *
   * Se ejercita por el TOPE y no por los frames: `vi.useFakeTimers` con solo
   * `setTimeout`/`clearTimeout` falseados deja la cola de `requestAnimationFrame`
   * de jsdom sin avanzar en un test síncrono, que es exactamente el camino de
   * "pestaña sin frames" que el hook cubre con su temporizador de seguridad.
   *
   * jsdom no maqueta ni implementa la navegación por fragmento, así que aquí
   * NO se puede afirmar dónde aterriza el lector -- solo a quién se le pide el
   * desplazamiento y con qué opciones. La comprobación de píxeles es en
   * navegador real (regla 44).
   */
  it("crítica #11: consume useFragmentLanding, así que una carga con fragmento reposiciona su destino", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      /* La rama EFECTIVA de esta carga, declarada como la declara el script
         anti-flash en el sitio real: sin `vti-theme` guardado y con
         `matchMedia` en `false`, la rama que `ThemeProvider` resuelve es la
         clara, y la puerta de `isMountedBranchEffective` solo arma cuando las
         dos coinciden. */
      document.documentElement.setAttribute(THEME_ATTRIBUTE, "light");
      window.location.hash = "#contact";
      const { container } = renderWithProviders(<HomeSections />);

      const destino = container.querySelector<HTMLElement>("#contact");
      expect(destino, "no se encontró la sección de contacto").not.toBeNull();
      const scrollIntoView = vi.fn();
      destino!.scrollIntoView = scrollIntoView;

      act(() => {
        vi.advanceTimersByTime(FRAGMENT_LANDING_SETTLE_MS);
      });

      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: "instant",
        block: "start",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  /*
   * CANDADO DE CABLEADO DEL P1 #2 (crítica externa #19, 2026-09-06), hermano
   * exacto del de arriba y por el mismo motivo: este componente es el que
   * decide qué rama de tema se monta, así que es el que tiene que consumir
   * `useReloadLanding`. El mecanismo entero (qué se anota, cuándo se decide
   * restituir, las guardas, los dos relojes) se prueba en
   * `src/hooks/useReloadLanding.test.ts`; lo único que este test protege es
   * que el hook siga ENCHUFADO aquí -- si alguien lo retira, la recarga en
   * tema oscuro vuelve a dejar al lector 3.377 px arriba y una sección atrás,
   * y ningún test del hook se enteraría.
   *
   * Se ejercita por el CAMINO SIN ANCLA (`anchor: null` en la posición
   * anotada), y no es un atajo: jsdom no hace layout, así que los `rect` de
   * las secciones reales son todos ceros y la aritmética del ancla resolvería
   * a "no hacía falta corregir" -- un verde que no probaría nada. El respaldo
   * por `scrollY` es el único camino de este hook cuya salida es observable
   * sin maquetado, y sirve igual para lo que aquí se afirma: que el hook
   * corre.
   *
   * Por el TOPE y no por los frames, misma razón que el candado de la #11:
   * `vi.useFakeTimers` con solo `setTimeout`/`clearTimeout` falseados deja la
   * cola de `requestAnimationFrame` de jsdom sin avanzar en un test síncrono,
   * que es exactamente el camino de "pestaña sin frames".
   */
  it("crítica #19: consume useReloadLanding, así que una recarga restituye la posición anotada", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const navegacion = vi
      .spyOn(window.performance, "getEntriesByType")
      .mockReturnValue([{ type: "reload" } as unknown as PerformanceEntry]);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    /* jsdom no expone la Navigation API: el almacén conserva el formato de
       una sola posición (F20-A solo lo cambia donde esa API existe). */
    window.sessionStorage.setItem(
      STORAGE_KEYS.readingPosition,
      JSON.stringify({
        pathname: window.location.pathname,
        scrollY: 4321,
        anchor: null,
      }),
    );

    try {
      /* La rama EFECTIVA de esta carga, por el mismo motivo que en el candado
         de la #11: sin `vti-theme` guardado, `ThemeProvider` resuelve la rama
         clara, y la puerta de `isMountedBranchEffective` solo arma cuando la
         rama montada coincide con la que anuncia `<html>`. */
      document.documentElement.setAttribute(THEME_ATTRIBUTE, "light");
      renderWithProviders(<HomeSections />);

      act(() => {
        vi.advanceTimersByTime(FRAGMENT_LANDING_SETTLE_MS);
      });

      expect(scrollTo).toHaveBeenCalledWith({
        top: 4321,
        behavior: "instant",
      });
    } finally {
      navegacion.mockRestore();
      window.sessionStorage.clear();
      vi.useRealTimers();
    }
  });
});
