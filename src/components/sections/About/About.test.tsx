import { afterEach, describe, it, expect, vi } from "vitest";
import { renderWithProviders, screen } from "@/test/test-utils";
import i18n from "@/i18n/config";
import esHome from "@/i18n/locales/es/home.json";
import enHome from "@/i18n/locales/en/home.json";
import esCommon from "@/i18n/locales/es/common.json";
import enCommon from "@/i18n/locales/en/common.json";
import { links } from "@/config/links";
import { SITE } from "@/config/site";
import { About } from "./About";
import { HOUR_ATTRIBUTE, HOUR_SCRIPT } from "./aboutHour";

/** Reglas inyectadas, también las de dentro de `@media`: jsdom no lo evalúa. */
function allRules(): CSSStyleRule[] {
  const walk = (rules: CSSRuleList): CSSStyleRule[] =>
    [...rules].flatMap((rule) =>
      rule instanceof CSSStyleRule
        ? [rule]
        : "cssRules" in rule
          ? walk((rule as CSSGroupingRule).cssRules)
          : [],
    );
  return [...document.styleSheets].flatMap((sheet) => walk(sheet.cssRules));
}

/** Rótulos: no son párrafos. */
const HEADINGS = ["title", "kit"];

/** Los párrafos de la página, en el orden del JSON: todas las claves de
 *  `Home.about` salvo los rótulos. Derivados del JSON y no de una lista escrita
 *  aquí, para que un párrafo nuevo entre solo en los candados de veracidad. */
function paragraphsOf(copy: Record<string, string>): string[] {
  return Object.entries(copy)
    .filter(([clave]) => !HEADINGS.includes(clave))
    .map(([, texto]) => texto);
}

describe("About", () => {
  it("es una region con nombre accesible, anclada en #about", () => {
    const { container } = renderWithProviders(<About />);

    const section = container.querySelector("section");
    expect(section).toHaveAttribute("id", "about");
    expect(screen.getByRole("region", { name: esHome.Home.about.title })).toBe(
      section,
    );
  });

  /* Encabezados REALES: es lo que permite que un buscador o un asistente cite
     la página como respuesta a "¿qué es VoidToInfinite?". */
  it("el título es el h1 de la página y el Kit su h2", () => {
    renderWithProviders(<About />);

    expect(
      screen.getByRole("heading", { level: 1, name: esHome.Home.about.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: esHome.Home.about.kit }),
    ).toBeInTheDocument();
  });

  /* Igualdad exacta y en orden, no `toContain`: así una clave del JSON que el
     componente no pinta, un párrafo pintado dos veces o dos párrafos
     cambiados de sitio se ponen en rojo. Se comprueba en los dos idiomas
     porque el orden de claves de cada JSON es independiente. */
  it.each([
    ["es", esHome.Home.about, esCommon.Common.Nav.newTab],
    ["en", enHome.Home.about, enCommon.Common.Nav.newTab],
  ] as const)(
    "pinta en %s cada párrafo del JSON, en su orden y sin sobrantes",
    async (idioma, copy, newTab) => {
      await i18n.changeLanguage(idioma);
      try {
        const { container } = renderWithProviders(<About />);

        const pintados = Array.from(container.querySelectorAll("p"), (p) =>
          p.textContent?.replace(` ${newTab}`, "").trim(),
        );
        expect(pintados).toEqual(paragraphsOf(copy));
      } finally {
        // Un fallo no puede dejar el resto del fichero en inglés.
        await i18n.changeLanguage("es");
      }
    },
  );

  /*
   * CANDADOS DE VERACIDAD. El resto de este fichero no comprueba que el
   * componente funcione: comprueba que no MIENTA. Son las tres afirmaciones
   * que el dueño respondió en la Fase 0 (`PRODUCT.md` §10, puntos 12, 15 y
   * 21) y que un copy futuro podría deshacer sin que ningún test de render lo
   * notara.
   */
  describe("veracidad del bloque de hechos", () => {
    /* Punto 15: el SDK no se enlazaba porque el 2026-08-13 era un placeholder.
       El 2026-12-23 ya publica componentes y documentación. */
    it.each(["es", "en"])(
      "en %s enlaza a su autor y al SDK, y a nadie más",
      async (idioma) => {
        await i18n.changeLanguage(idioma);
        try {
          const { container } = renderWithProviders(<About />);
          const newTab = i18n.t("common:Common.Nav.newTab");

          expect(
            Array.from(container.querySelectorAll("a"), (a) => [
              a.textContent,
              a.getAttribute("href"),
            ]),
          ).toEqual([
            [`${SITE.author} ${newTab}`, links.linkedin],
            [`${esHome.Home.about.kit} ${newTab}`, links.sdk],
          ]);
        } finally {
          await i18n.changeLanguage("es");
        }
      },
    );

    /* Punto 21: no hay métricas reales y no se inventa ninguna. La ausencia de
       prueba social fabricada es de lo poco que las tres auditorías del
       2026-08-08 elogian sin reservas, así que se protege con un candado en
       vez de con buena voluntad.

       El año declarado (2020, punto 17) es el ÚNICO número admitido: es un
       hecho del dueño, no una métrica. Desde el texto del 2026-09-13 el
       bloque ya no lo nombra, así que se admite sin exigirse. Cualquier otra
       cifra sería una afirmación cuantitativa que nadie puede sostener. */
    it("no contiene ninguna cifra salvo el año declarado", () => {
      for (const [idioma, copy] of [
        ["es", esHome.Home.about],
        ["en", enHome.Home.about],
      ] as const) {
        const texto = paragraphsOf(copy).join(" ");
        const cifras = (texto.match(/\d+/g) ?? []).filter((n) => n !== "2020");

        expect(cifras, `${idioma}: cifras encontradas`).toEqual([]);
      }
    });

    /* 2026-09-30, decisión SEO del dueño: el primer párrafo dice con qué
       otros nombres se conoce la marca, junto a quien la firma. Es la misma
       lista que el JSON-LD declara como `alternateName`, y la invariante cruza
       `site.ts` y los dos `home.json` (regla 41). */
    it("el primer párrafo nombra la marca con sus nombres alternativos y a su autor", () => {
      for (const [idioma, copy] of [
        ["es", esHome.Home.about],
        ["en", enHome.Home.about],
      ] as const) {
        for (const nombre of [SITE.name, ...SITE.alternateNames, SITE.author]) {
          expect(copy.what, `${idioma}: falta «${nombre}»`).toContain(nombre);
        }
      }
    });

    /* Punto 12: no existe una plataforma detrás de las menciones de Features.
       El bloque describe un proyecto y un recorrido; declararlo "plataforma",
       "producto" o "servicio" en positivo lo convertiría en la misma promesa
       vacía que esta entrega vino a retirar. */
    it("no se presenta como plataforma, producto ni servicio", () => {
      const prohibidas = {
        es: ["nuestra plataforma", "el producto", "nuestro servicio"],
        en: ["our platform", "the product", "our service"],
      };

      for (const [idioma, copy] of [
        ["es", esHome.Home.about],
        ["en", enHome.Home.about],
      ] as const) {
        const texto = paragraphsOf(copy).join(" ").toLowerCase();
        for (const frase of prohibidas[idioma]) {
          expect(texto, `${idioma}: "${frase}"`).not.toContain(frase);
        }
      }
    });
  });

  describe("variante por hora", () => {
    afterEach(() => {
      vi.restoreAllMocks();
      document.documentElement.removeAttribute(HOUR_ATTRIBUTE);
    });

    it.each([
      [0, "even"],
      [13, "odd"],
      [22, "even"],
      [23, "odd"],
    ])("a las %i marca %s antes de pintar", (hour, expected) => {
      vi.spyOn(Date.prototype, "getHours").mockReturnValue(hour);
      new Function(HOUR_SCRIPT)();
      expect(document.documentElement).toHaveAttribute(
        HOUR_ATTRIBUTE,
        expected,
      );
    });

    /* `display: none` es además lo que evita descargar el arte que no toca. */
    it("sin marca queda la figura; en horas impares, el orbe o el ojo", () => {
      const { container } = renderWithProviders(<About />);
      const displayOf = (art: string): (string | undefined)[] => {
        const box = container.querySelector(`img[src*="${art}"]`)
          ?.parentElement as HTMLElement;
        return allRules()
          .filter((rule) => box.matches(rule.selectorText))
          .map((rule) => rule.style.display)
          .filter(Boolean);
      };

      expect(displayOf("que-es-ojo-azul").at(-1)).toBe("none");
      document.documentElement.setAttribute(HOUR_ATTRIBUTE, "odd");
      expect(displayOf("que-es-ojo-azul").at(-1)).toBe("block");
      expect(displayOf("imagina-figura-azul").at(-1)).toBe("none");
      document.documentElement.setAttribute(HOUR_ATTRIBUTE, "even");
      expect(displayOf("que-es-ojo-azul").at(-1)).toBe("none");
      expect(displayOf("imagina-figura-azul").at(-1)).toBe("block");
    });
  });

  /* Una regla por tema anidada en la de la hora pide un `:root` dentro de otro
     y no casa nunca: así salió el campo azul partido en dos tonos. */
  it("ningún selector exige un :root dentro de otro", () => {
    renderWithProviders(<About />);
    const nested = allRules()
      .map((rule) => rule.selectorText)
      .filter((selector) =>
        selector.split(",").some((part) => part.split(":root").length > 2),
      );
    expect(nested).toEqual([]);
  });

  it("con colores forzados las líneas del título no se pisan", () => {
    renderWithProviders(<About />);
    const forced = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter(
        (rule): rule is CSSMediaRule =>
          rule instanceof CSSMediaRule &&
          rule.media.mediaText.includes("forced-colors: active"),
      )
      .flatMap((rule) => [...rule.cssRules] as CSSStyleRule[]);
    const title = screen.getByRole("heading", { level: 1 });

    for (const element of [title, title.lastElementChild as Element]) {
      expect(
        forced
          .filter((rule) => element.matches(rule.selectorText))
          .map((rule) => rule.style.getPropertyValue("line-height")),
      ).toContain("normal");
    }
  });

  it("el bloque existe completo en los dos idiomas", async () => {
    const claves = Object.keys(esHome.Home.about) as Array<
      keyof typeof esHome.Home.about
    >;
    expect(Object.keys(enHome.Home.about)).toEqual(claves);

    for (const clave of claves) {
      expect(esHome.Home.about[clave].trim()).not.toBe("");
      expect(enHome.Home.about[clave].trim()).not.toBe("");
      // Traducido de verdad, no copiado: si coincidieran, o falta la
      // traduccion o alguien duplico el español.
      // `kit` es el nombre propio del System Design Kit.
      if (clave === "kit") continue;
      expect(enHome.Home.about[clave]).not.toBe(esHome.Home.about[clave]);
    }

    await i18n.changeLanguage("en");
    renderWithProviders(<About />);
    expect(
      screen.getByRole("heading", { level: 1, name: enHome.Home.about.title }),
    ).toBeInTheDocument();
    await i18n.changeLanguage("es");
  });
});
