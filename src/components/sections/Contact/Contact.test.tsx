import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "@testing-library/react";
/* Render de SERVIDOR: reproduce el HTML horneado del export estático, que es
   lo único que recibe un visitante sin JavaScript. Nació como única vía de ver
   el contenido de un `<noscript>` (React trata sus hijos como texto y un
   render de cliente los deja fuera del DOM); ese `<noscript>` se retiró en la
   crítica externa #11 y el helper se quedó atando que el aviso viaja horneado
   -- ver `markupDeServidor` en el describe de la crítica externa #9. */
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import {
  renderWithProviders,
  screen,
  within,
  fireEvent,
} from "@/test/test-utils";
import { ThemeProvider } from "@/theme/ThemeProvider";
import esHome from "@/i18n/locales/es/home.json";
import enHome from "@/i18n/locales/en/home.json";
import esCommon from "@/i18n/locales/es/common.json";
import enCommon from "@/i18n/locales/en/common.json";
import i18n from "@/i18n/config";
import { links } from "@/config/links";
import { STORAGE_KEYS } from "@/config/storage";
import { Contact } from "./Contact";
import {
  MAILTO_URL_MAX,
  MESSAGE_MAX,
  MESSAGE_WARN,
  buildMailtoUrl,
  exceedsMailtoBudget,
  messageLimit,
} from "./ContactForm";
import { themes } from "@/theme/themes";
import { motion } from "@/theme/tokens/motion";

/*
 * Reescritura completa (spec 2026-07-28 §7.4, mockup `#contact` L212-238):
 * la tarjeta de degradado pastel y la figura con anillos concéntricos
 * sustituyen al Contact viejo (título + párrafo + Button + Socials).
 * `Socials` ya no vive aquí (se muda al footer, spec §7.5).
 *
 * Dentro de esa tarjeta, el chip de correo + CTA del mockup duraron hasta la
 * Task 16 (2026-08-11), que los sustituyó por el formulario real y las dos
 * salidas de comunidad de la rama oscura -- ver el describe "Task 16, el
 * formulario real vive también en la rama clara", más abajo, y el candado
 * inverso dentro del describe "Contact".
 */

/**
 * jsdom no implementa `window.matchMedia` -- lo necesitan tanto las guardas
 * de `prefers-reduced-motion` de los componentes como, desde esta entrega,
 * `useSectionProgress` (D7, se llama de forma INCONDICIONAL en `Contact()`,
 * también en la rama clara que la mayoría de estos tests ejercita).
 * `matches: false` en todas las queries: ningún test de este bloque quiere
 * reduced-motion activo por defecto -- los tests que SÍ verifican ese guard
 * lo hacen por TEXTO del CSS inyectado, no por el valor de retorno de
 * `matchMedia` (jsdom no evalúa `@media`, lección repo 2026-07-27), así que
 * este stub no interfiere con ellos.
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
  stubMatchMedia();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Texto CSS de las reglas que styled-components inyectó para un elemento
 * (lección 2026-07-27: jsdom no evalúa NINGÚN `@media`, así que un guard de
 * `prefers-reduced-motion` solo se puede atar inspeccionando el TEXTO de la
 * regla, nunca con `getComputedStyle`). Mismo helper que ya usa
 * `Story.test.tsx`.
 */
function cssRuleTextFor(el: HTMLElement): string {
  const classes = Array.from(el.classList);
  return Array.from(document.styleSheets)
    .flatMap((sheet) => {
      try {
        return Array.from(sheet.cssRules).map((rule) => rule.cssText);
      } catch {
        return [];
      }
    })
    .filter((text) => classes.some((cls) => text.includes(`.${cls}`)))
    .join("\n");
}

/**
 * Reglas de estilo declaradas DENTRO de un `@media (scripting: none)`. Mismo
 * helper y mismo motivo que `ThemeToggle.test.tsx` y `aura.parts.test.tsx`:
 * jsdom no evalua NINGUN `@media` (regla 36) y tampoco conoce el feature
 * `scripting`, asi que la unica via es leer el CSSOM acotando al bloque
 * concreto -- nunca por substring del CSS inyectado (regla 35).
 *
 * Vive en el modulo desde la critica externa #12 (2026-08-18): lo consumen dos
 * describes distintos de este mismo fichero -- el aviso sin JavaScript
 * (hallazgo B2 de la #11, que lo REVELA) y el boton de envio (#12, que se
 * RETIRA) -- y una copia por describe habria sido la tercera del repo.
 */
function reglasSinScripting(): CSSStyleRule[] {
  const out: CSSStyleRule[] = [];
  const walk = (rules: CSSRuleList, dentro: boolean): void => {
    Array.from(rules).forEach((rule) => {
      const media = (rule as CSSMediaRule).media;
      const aqui =
        dentro || (media ? /scripting:\s*none/.test(media.mediaText) : false);
      const anidadas = (rule as CSSGroupingRule).cssRules;
      if (anidadas) {
        walk(anidadas, aqui);
        return;
      }
      if (aqui && (rule as CSSStyleRule).selectorText !== undefined) {
        out.push(rule as CSSStyleRule);
      }
    });
  };
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      walk(sheet.cssRules, false);
    } catch {
      /* hoja inaccesible: no aporta */
    }
  });
  return out;
}

/*
 * Mensaje de los tests que ejercitan un envio COMPLETO. Desde la critica
 * externa #8 (Nielsen, 2026-08-17) el formulario tiene DOS campos
 * obligatorios: escribir solo el correo ya no navega a ninguna parte, asi que
 * todo test de "envio valido" tiene que escribir tambien el mensaje. Lleva un
 * `&` y un salto de linea A PROPOSITO: son los dos caracteres que partirian la
 * URL del mailto en parametros que nadie escribio si el cuerpo dejara de
 * codificarse con encodeURIComponent.
 */
const MENSAJE_VALIDO = "Tengo una idea & una pregunta.\nQue tal el martes?";

/**
 * Escribe el mensaje en el textarea real (consultado por su etiqueta, como el
 * campo de correo) y lo devuelve. Sin argumento usa `MENSAJE_VALIDO`.
 */
function escribirMensaje(texto: string = MENSAJE_VALIDO): HTMLTextAreaElement {
  const textarea = screen.getByLabelText(
    esHome.Home.contact.form.messageLabel,
  ) as HTMLTextAreaElement;
  fireEvent.change(textarea, { target: { value: texto } });
  return textarea;
}

/**
 * Texto de TODAS las regiones live del formulario, en orden del DOM.
 *
 * Desde la critica externa #15 (hallazgo B3 P3) las dos regiones de error
 * estan montadas SIEMPRE, vacias en reposo, para que un lector de pantalla
 * anuncie el CAMBIO de su contenido -- tambien cuando lo cambia la
 * revalidacion al salir del campo, que no mueve el foco. La consecuencia
 * directa es que `getByRole("status")` en singular ya no puede ser univoca:
 * hay dos regiones (mas el panel de respaldo cuando existe). Se consulta
 * siempre en plural.
 */
function anunciados(): string[] {
  return screen.getAllByRole("status").map((nodo) => nodo.textContent ?? "");
}

/**
 * El panel de respaldo, identificado por su propio texto entre las regiones
 * live -- no por ser "el unico status", que dejo de serlo.
 */
function panelDeRespaldo(): HTMLElement {
  const panel = screen
    .getAllByRole("status")
    .find((nodo) =>
      (nodo.textContent ?? "").includes(esHome.Home.contact.form.fallbackLead),
    );
  expect(panel, "no esta montado el panel de respaldo").toBeDefined();
  return panel as HTMLElement;
}

/* El borrador del formulario no pasa de un caso a otro. */
afterEach(() => window.sessionStorage.clear());

describe("Contact", () => {
  it("es una region con su nombre accesible real (no un aria-labelledby colgando)", () => {
    renderWithProviders(<Contact />);
    const region = screen.getByRole("region", {
      name: (accessibleName) =>
        accessibleName.includes(esHome.Home.contact.titleLead) &&
        accessibleName.includes(esHome.Home.contact.titleAccent),
    });
    expect(region).toHaveAccessibleName();
    expect(region).toHaveAttribute("id", "contact");
  });

  it("en escritorio el titular no parte «Construyamos», más ancha que su columna", () => {
    renderWithProviders(<Contact />);
    const [clase] = [
      ...(document.getElementById("contact-title")?.classList ?? []),
    ].slice(-1);
    const reglas = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .map((rule) => rule.cssText)
      .filter(
        (css) =>
          css.startsWith("@media (min-width: 64em)") && css.includes(clase),
      );
    expect(reglas.join("\n")).toMatch(/overflow-wrap: normal/);
  });

  it("en ingles renderiza la copia inglesa, no la espanola (mitad del contrato de paridad)", async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
    try {
      renderWithProviders(<Contact />);
      expect(
        screen.getByText(enHome.Home.contact.cards.community.title),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enHome.Home.contact.titleAccent),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(esHome.Home.contact.titleAccent),
      ).not.toBeInTheDocument();
    } finally {
      await act(async () => {
        await i18n.changeLanguage("es");
      });
    }
  });
});

/*
 * Task 16 (unificación de contenido parte 2, 2026-08-11): la rama CLARA
 * monta el MISMO bloque de canales que la oscura -- formulario real con
 * validación, panel de dirección copiable y las dos salidas de comunidad.
 * Estos tests son el equivalente claro de los que el bloque "Contact en tema
 * oscuro" ya tenía: no comprueban estructura, comprueban el FLUJO (escribir,
 * enviar, fallar, corregir, copiar) sobre la rama que hasta hoy no tenía
 * ninguno de los dos.
 */
describe("Contact: Task 16, el formulario real vive también en la rama clara", () => {
  /*
   * Contrato ampliado por la critica externa #8 (Nielsen, 2026-08-17): el
   * formulario pasa de UN campo a DOS. `toHaveLength(2)` no se relaja nunca a
   * `toBeGreaterThan` (regla 40): quien anada un tercer campo actualiza este
   * numero y declara por que, en vez de aflojar la asercion.
   *
   * D4 (decision del dueno, 2026-09-02): de los dos campos, solo el MENSAJE
   * es obligatorio. El `not.toHaveAttribute("required")` del correo no es una
   * asercion aflojada sino la contraria -- afirma la decision: el atributo
   * tiene que estar AUSENTE, y devolverlo pone este test en rojo.
   */
  it("monta un formulario con dos campos -- correo OPCIONAL, mensaje obligatorio -- y un boton type=submit", () => {
    const { container } = renderWithProviders(<Contact />);

    const form = container.querySelector("form") as HTMLFormElement;
    expect(form).toBeInTheDocument();

    const controls = within(form).getAllByRole("textbox");
    expect(controls).toHaveLength(2);
    expect(controls[0]).toHaveAttribute("type", "email");
    // D4: opcional. `type="email"` se queda (describe el campo y da el
    // teclado correcto en movil); `required` no.
    expect(controls[0]).not.toHaveAttribute("required");
    expect(controls[0]).toHaveAccessibleName(esHome.Home.contact.form.label);
    expect(controls[1].tagName).toBe("TEXTAREA");
    expect(controls[1]).toHaveAttribute("required");
    expect(controls[1]).toHaveAccessibleName(
      esHome.Home.contact.form.messageLabel,
    );
    expect(form.querySelectorAll('button[type="submit"]')).toHaveLength(1);
  });

  it("al enviar un correo invalido NO navega y pinta el error accesible; corregirlo lo retira", () => {
    const originalLocation = window.location;
    const assignSpy = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });
    try {
      const { container } = renderWithProviders(<Contact />);
      const form = container.querySelector("form") as HTMLFormElement;
      const input = screen.getByLabelText(esHome.Home.contact.form.label);

      // El mensaje SI es valido: asi el unico error posible es el del correo
      // y `getByRole("status")` sigue siendo una consulta univoca.
      escribirMensaje();
      fireEvent.change(input, { target: { value: "no-es-un-correo" } });
      fireEvent.submit(form);

      expect(assignSpy).not.toHaveBeenCalled();
      expect(anunciados()).toContain(esHome.Home.contact.form.emailError);
      expect(input).toHaveAttribute("aria-invalid", "true");

      fireEvent.change(input, { target: { value: "visitante@test.com" } });
      expect(
        screen.queryByText(esHome.Home.contact.form.emailError),
      ).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("un envio valido navega al mailto y revela el panel con la direccion en texto plano y el boton Copiar", () => {
    const originalLocation = window.location;
    const assignSpy = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });
    try {
      const { container } = renderWithProviders(<Contact />);
      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      fireEvent.change(input, { target: { value: "visitante@test.com" } });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      expect(assignSpy).toHaveBeenCalledTimes(1);
      expect(assignSpy.mock.calls[0][0].startsWith(links.email)).toBe(true);

      const panel = panelDeRespaldo();
      expect(panel).toHaveTextContent(esHome.Home.contact.form.fallbackLead);
      expect(panel).toHaveTextContent(links.email.replace(/^mailto:/, ""));
      expect(
        within(panel).getByRole("button", {
          name: esHome.Home.contact.form.copyAddress,
        }),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("el boton Copiar escribe la direccion real (sin mailto:) y cambia su texto a la clave copied", async () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: vi.fn() },
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    try {
      const { container } = renderWithProviders(<Contact />);
      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      fireEvent.change(input, { target: { value: "visitante@test.com" } });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      await act(async () => {
        fireEvent.click(
          screen.getByRole("button", {
            name: esHome.Home.contact.form.copyAddress,
          }),
        );
      });

      expect(writeText).toHaveBeenCalledWith(
        links.email.replace(/^mailto:/, ""),
      );
      expect(
        screen.getByRole("button", { name: esHome.Home.contact.form.copied }),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
    }
  });

  it("monta las 2 salidas de comunidad con los href de links.discord/github y su texto de i18n", () => {
    const { container } = renderWithProviders(<Contact />);

    const discord = container.querySelector(
      `a[href="${links.discord}"]`,
    ) as HTMLAnchorElement;
    const github = container.querySelector(
      `a[href="${links.github}"]`,
    ) as HTMLAnchorElement;

    expect(discord).toBeInTheDocument();
    expect(github).toBeInTheDocument();
    expect(discord).toHaveTextContent(
      esHome.Home.contact.cards.community.title,
    );
    expect(github).toHaveTextContent(esHome.Home.contact.cards.code.title);
    // Mismo contrato que la rama oscura: se abren fuera, con rel seguro.
    [discord, github].forEach((link) => {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });
});

/*
 * Task 18 (M5, "privacidad radical a la superficie", 2026-08-12): línea
 * factual junto al formulario, en las DOS ramas (mismo bloque compartido
 * `contactChannels` que Task 16 unificó) y en los dos idiomas -- ver el
 * docblock de `ScPrivacyNote` en `Contact.tsx` para la fuente completa (gate
 * F2, auditoría `design-taste-frontend` 2026-08-08) y la razón de la
 * precisión del texto.
 */
describe("Contact: Task 18, la linea de privacidad junto al formulario", () => {
  it("se muestra después del formulario", () => {
    const { container } = renderWithProviders(<Contact />);
    const note = screen.getByText(esHome.Home.contact.privacyNote);
    expect(note).toBeInTheDocument();

    const form = container.querySelector("form") as HTMLFormElement;

    expect(
      form.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("en ingles muestra la copia inglesa de la nota, no la espanola (paridad es/en)", async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
    try {
      renderWithProviders(<Contact />);
      expect(
        screen.getByText(enHome.Home.contact.privacyNote),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(esHome.Home.contact.privacyNote),
      ).not.toBeInTheDocument();
    } finally {
      await act(async () => {
        await i18n.changeLanguage("es");
      });
    }
  });

  /*
   * Precisión del texto (brief, punto 1): la frase no puede leerse como "tus
   * datos nunca salen de aquí" en general -- el formulario abre el cliente
   * de correo del PROPIO VISITANTE (ver `handleSubmit`), y eso no es "cero
   * salida de datos" sin matiz. Candado de CONTENIDO, no de presencia: la
   * clave tiene que acotar el claim a la navegación Y declarar la segunda
   * cláusula que aclara el matiz del formulario -- las DOS mitades, no solo
   * una.
   *
   * Corrección de revisión (fix de la Task 18, mismo día): la primera
   * versión de este test solo ataba la mitad del matiz -- comprobaba que el
   * texto mencionara "navegar"/"browsing" y que NO contuviera "nunca sale
   * nada"/"never leaves", pero nunca comprobó que la SEGUNDA cláusula (la
   * que aclara que escribir abre el cliente de correo del visitante)
   * siguiera ahí. Con esa cobertura, borrar la segunda cláusula entera --
   * dejando solo "Navegar por esta web no envía ningún dato tuyo a
   * terceros: no hay analítica ni rastreo." -- habría dejado el test en
   * verde, reintroduciendo justo la ambigüedad que el brief pedía evitar
   * (detectado en revisión, no por este agente). Se añaden las dos
   * aserciones que faltaban (`toContain("cliente de correo")` /
   * `toContain("email client")`), verificadas con el bug inyectado real:
   * borrar la segunda cláusula de las dos claves puso este test en rojo
   * (`expected ... to include 'cliente de correo'` / `'email client'`);
   * restaurado, volvió a verde.
   */
  it("el texto acota el claim a NAVEGAR y declara la segunda clausula (cliente de correo del visitante) en los dos idiomas", () => {
    const es = esHome.Home.contact.privacyNote.toLowerCase();
    const en = enHome.Home.contact.privacyNote.toLowerCase();

    // Primera clausula: el claim se acota a NAVEGAR, nunca a una promesa
    // mas amplia que el sitio no puede sostener.
    expect(es).toContain("navegar");
    expect(en).toContain("browsing");
    expect(es).not.toContain("nunca sale nada");
    expect(en).not.toContain("never leaves");

    // Segunda clausula: el matiz del formulario (abre el cliente de correo
    // DEL VISITANTE) tiene que seguir presente -- sin ella, la primera
    // clausula por si sola es exactamente la ambiguedad que el brief pedia
    // evitar.
    expect(es).toContain("cliente de correo");
    expect(en).toContain("email client");
  });
});

/*
 * CRITICA EXTERNA #8 (Nielsen, 2026-08-17). Dos defectos, cerrados juntos
 * porque el segundo dejaba al primero sin forma de fallar visiblemente:
 *
 * 1. El formulario pedia el correo y NADA MAS, asi que el mailto se abria con
 *    un cuerpo que solo repetia esa direccion: el mensaje -- lo unico que el
 *    destinatario necesita -- habia que redactarlo desde cero en el cliente
 *    de correo. Se anade el campo de mensaje y su texto viaja en el body.
 * 2. El form no declaraba noValidate, asi que la validacion NATIVA ganaba: el
 *    navegador atrapaba el envio antes de handleSubmit y mostraba su propio
 *    globo, dejando INALCANZABLE la UI de error propia del repo para los dos
 *    casos mas comunes (campo vacio, correo malformado).
 *
 * ALCANCE: hay UN SOLO form en toda la seccion -- `contactChannels` es un
 * unico arbol de JSX que las dos ramas de tema montan tal cual (Task 16) --
 * asi que el comportamiento se ejercita en la rama clara, y de la oscura se
 * comprueba que monta el MISMO control y el MISMO atributo en vez de duplicar
 * cada escenario.
 */
describe("Contact: critica #8, el mensaje viaja en el mailto y la validacion propia es alcanzable", () => {
  function mockAssign(): {
    assignSpy: ReturnType<typeof vi.fn>;
    restore: () => void;
  } {
    const originalLocation = window.location;
    const assignSpy = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });
    return {
      assignSpy,
      restore: () =>
        Object.defineProperty(window, "location", {
          configurable: true,
          value: originalLocation,
        }),
    };
  }

  it("el form declara noValidate: sin el, el navegador se adelanta a handleSubmit y la UI de error propia no llega a verse", () => {
    const { container } = renderWithProviders(<Contact />);
    const form = container.querySelector("form") as HTMLFormElement;

    // Atributo Y propiedad: el atributo es lo que el JSX declara, la
    // propiedad es lo que el navegador consulta antes de validar.
    expect(form).toHaveAttribute("novalidate");
    expect(form.noValidate).toBe(true);

    // Los atributos nativos que quedan NO se retiran: siguen describiendo el
    // campo para un lector de pantalla. Lo que noValidate apaga es el bloqueo
    // y el globo. El `required` del correo si se retiro, pero por D4 (el
    // campo dejo de ser obligatorio), no por esta regla.
    const email = screen.getByLabelText(esHome.Home.contact.form.label);
    expect(email).not.toHaveAttribute("required");
    expect(email).toHaveAttribute("type", "email");
    expect(
      screen.getByLabelText(esHome.Home.contact.form.messageLabel),
    ).toHaveAttribute("required");
  });

  it("un envio valido lleva el mensaje en el body del mailto, decodificable, y conserva el subject existente", () => {
    const { assignSpy, restore } = mockAssign();
    try {
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      expect(assignSpy).toHaveBeenCalledTimes(1);
      /*
       * Se PARSEA la URL en vez de comparar cadenas: searchParams deshace el
       * porcentaje-codificado, asi que el assert lee el texto TAL CUAL lo
       * escribio el visitante. Y es exactamente lo que caza un
       * encodeURIComponent perdido: MENSAJE_VALIDO lleva un ampersand, que
       * sin codificar abriria un parametro nuevo y truncaria el cuerpo ahi.
       */
      const url = new URL(assignSpy.mock.calls[0][0] as string);
      expect(url.protocol).toBe("mailto:");
      expect(url.searchParams.get("subject")).toBe(
        esHome.Home.contact.form.subject,
      );
      const body = url.searchParams.get("body");
      expect(body).toContain(MENSAJE_VALIDO);
      expect(body).toContain("visitante@test.com");
      // La plantilla resolvio las DOS interpolaciones: ningun marcador crudo
      // llega al cliente de correo del visitante.
      expect(body).not.toContain("{{");
    } finally {
      restore();
    }
  });

  it("con el mensaje vacio (aunque sean espacios) NO navega y pinta el error propio del mensaje", () => {
    const { assignSpy, restore } = mockAssign();
    try {
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      // Solo espacios: producen un correo igual de vacio que no escribir nada.
      const textarea = escribirMensaje("   ");
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      expect(assignSpy).not.toHaveBeenCalled();
      expect(anunciados()).toContain(esHome.Home.contact.form.messageError);
      expect(textarea).toHaveAttribute("aria-invalid", "true");
      // El error del correo NO se enciende: el correo era valido.
      expect(
        screen.queryByText(esHome.Home.contact.form.emailError),
      ).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("escribir el mensaje retira su error de inmediato, y el siguiente envio ya navega", () => {
    const { assignSpy, restore } = mockAssign();
    try {
      const { container } = renderWithProviders(<Contact />);
      const form = container.querySelector("form") as HTMLFormElement;
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      fireEvent.submit(form);
      expect(anunciados()).toContain(esHome.Home.contact.form.messageError);

      escribirMensaje();
      expect(
        screen.queryByText(esHome.Home.contact.form.messageError),
      ).not.toBeInTheDocument();

      fireEvent.submit(form);
      expect(assignSpy).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });

  it("las tres claves nuevas tienen paridad es/en con texto propio de cada idioma, y la plantilla del cuerpo interpola los dos datos en los dos idiomas", () => {
    const nuevas = [
      "messageLabel",
      "messagePlaceholder",
      "messageError",
    ] as const;

    for (const clave of nuevas) {
      const es = esHome.Home.contact.form[clave];
      const en = enHome.Home.contact.form[clave];
      expect(es.trim(), `es: ${clave} vacia`).not.toBe("");
      expect(en.trim(), `en: ${clave} vacia`).not.toBe("");
      // Una traduccion copiada literal del espanol es el fallo que la paridad
      // de RUTAS (locales.test.ts) no puede ver: aqui se compara el VALOR.
      expect(en, `en: ${clave} sin traducir`).not.toBe(es);
    }

    for (const plantilla of [
      esHome.Home.contact.form.body,
      enHome.Home.contact.form.body,
    ]) {
      expect(plantilla).toContain("{{email}}");
      expect(plantilla).toContain("{{message}}");
    }
  });

  it("en ingles, el campo de mensaje se etiqueta en ingles (la otra mitad del contrato de paridad)", async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
    try {
      renderWithProviders(<Contact />);
      expect(
        screen.getByLabelText(enHome.Home.contact.form.messageLabel),
      ).toBeInTheDocument();
      expect(
        screen.queryByLabelText(esHome.Home.contact.form.messageLabel),
      ).not.toBeInTheDocument();
    } finally {
      await act(async () => {
        await i18n.changeLanguage("es");
      });
    }
  });
});

/*
 * CRITICA EXTERNA #9 (Nielsen + craft, 2026-08-17). Siete hallazgos sobre esta
 * seccion, todos con su candado aqui:
 *
 * P1 -- sin JavaScript el formulario destruia el mensaje en silencio (envio
 *       nativo sin `name`, sin `<noscript>` en todo el documento).
 * P2 -- el foco no viajaba al primer campo invalido tras un envio fallido.
 * P2 -- los mensajes de error median 12px (`caption`).
 * P2 -- `aria-describedby` SUSTITUIA la ayuda por el error en vez de sumarlos.
 * P2 -- 3 de los 16 enlaces a pestaña nueva del sitio (los de esta seccion) no
 *       llevaban el aviso que los otros 13 si.
 * Craft -- la entradilla se leia a 82,6 caracteres por linea (sin tope).
 * Craft -- dos animaciones declaraban `ease-in-out`, una curva fuera de token.
 */
describe("Contact: critica externa #9", () => {
  /**
   * Render de SERVIDOR, con los mismos proveedores reales que
   * `renderWithProviders`. Es exactamente el camino que genera el HTML del
   * export estatico -- el unico artefacto que un visitante sin JavaScript
   * llega a recibir, porque sin JS no hay hidratacion que cambie nada.
   *
   * NACIO por el `<noscript>`: era la unica via capaz de ver su contenido,
   * porque React trata los hijos de esa etiqueta como contenido de TEXTO
   * (`shouldSetTextContent` devuelve `true`) y un render de cliente -- el de
   * Testing Library -- la dejaba VACIA. Ese `<noscript>` se retiro en la
   * critica externa #11 (hallazgo B2: se vaciaba tambien en el navegador, en
   * cualquier re-render de cliente -- ver la lapida en el docblock de
   * `ScNoJsNote`). El helper SOBREVIVE porque lo que ahora ata es otra cosa:
   * que el aviso viaja de verdad HORNEADO en el HTML servido, no solo montado
   * por el cliente.
   */
  function markupDeServidor(): string {
    return renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <Contact />
        </ThemeProvider>
      </I18nextProvider>,
    );
  }

  describe("P1: salida real sin JavaScript", () => {
    /*
     * CONTRATO REVERTIDO, NO RELAJADO (regla 40; critica externa #11, hallazgo
     * B2, 2026-08-18). Este test exigia lo contrario -- que el HTML horneado
     * llevara un `<noscript>` dentro del formulario -- y se invierte con la
     * medicion delante, no porque estorbara: en navegador real,
     * `noscript.textContent.length` valia 268 en el HTML servido, 0 tras
     * conmutar el tema y 0 al volver. Lo que aquel candado protegia (que el
     * aviso y el mailto real viajan horneados dentro del formulario) sigue
     * atado aqui, palabra por palabra; lo unico que cambia es la etiqueta que
     * los transporta.
     */
    it("el HTML horneado lleva el aviso y el mailto real de src/config dentro del formulario, y YA NO en un <noscript>", () => {
      const markup = markupDeServidor();

      // La lapida: la etiqueta que se vaciaba sola no vuelve por la puerta de
      // atras. Si alguien la reintroduce, este test lo dice.
      expect(markup).not.toContain("<noscript");

      const form = markup.match(/<form[\s\S]*?<\/form>/)?.[0] ?? "";
      expect(form, "no hay ningun <form> en el markup").not.toBe("");
      expect(form).toContain(esHome.Home.contact.form.noscript);
      // La direccion NO se escribe a mano en el componente: sale de
      // `links.email`, y el texto visible deriva de el.
      expect(form).toContain(`href="${links.email}"`);
      expect(form).toContain(links.email.replace(/^mailto:/, ""));
    });

    it("en ingles el aviso sale en ingles (paridad es/en con texto propio de cada idioma)", async () => {
      await act(async () => {
        await i18n.changeLanguage("en");
      });
      try {
        expect(markupDeServidor()).toContain(enHome.Home.contact.form.noscript);
        expect(enHome.Home.contact.form.noscript).not.toBe(
          esHome.Home.contact.form.noscript,
        );
      } finally {
        await act(async () => {
          await i18n.changeLanguage("es");
        });
      }
    });

    it("los dos campos declaran name: sin el, un envio nativo recarga con la query VACIA y lo escrito se pierde", () => {
      renderWithProviders(<Contact />);

      expect(
        screen.getByLabelText(esHome.Home.contact.form.label),
      ).toHaveAttribute("name", "email");
      expect(
        screen.getByLabelText(esHome.Home.contact.form.messageLabel),
      ).toHaveAttribute("name", "message");
    });

    /*
     * CONTRATO REVERTIDO EN SU MITAD DE `method`, NO RELAJADO (regla 40;
     * critica externa #12, 2026-08-18). Este test exigia que el form NO
     * declarara `method` -- "la decision es GET al propio documento" --, y esa
     * decision se revoca con la medicion delante: ese GET publicaba el correo
     * y el mensaje del visitante en la URL (y con ella en el historial y en
     * los logs del host). La mitad de `action` sigue exactamente igual, con su
     * motivo intacto; la de `method` pasa a exigir el valor que apaga el envio
     * nativo entero. Ver el docblock de `handleSubmit` para la medicion en dos
     * motores y para el caso Enter, y el describe "Contact: critica externa
     * #12" (mas abajo) para el candado del boton y el del ancestro `<dialog>`.
     */
    it("el form NO declara action (no un mailto: como action) y declara method=dialog (envio nativo apagado)", () => {
      /*
       * Candado de la DECISION documentada en el docblock de `handleSubmit`:
       * con `action="mailto:..."` el algoritmo de envio de formularios
       * SUSTITUYE la query del mailto por los datos del formulario, asi que
       * los campos solo llegarian al cliente de correo si se llamaran como
       * los parametros de mailto (`subject`, `body`), y el visitante sin JS
       * veria abrirse un correo vacio -- peor que no abrir nada. Si alguien
       * lo reintroduce, este test lo dice.
       */
      const { container } = renderWithProviders(<Contact />);
      const form = container.querySelector("form") as HTMLFormElement;

      expect(form).not.toHaveAttribute("action");
      expect(form).toHaveAttribute("method", "dialog");
      // La otra mitad de la decision sigue en pie: la validacion propia es la
      // unica que se ve, asi que `noValidate` no se retira.
      expect(form.noValidate).toBe(true);
    });
  });

  describe("P2: el foco viaja al primer campo invalido", () => {
    function submitCon(email: string, mensaje: string): void {
      const { container } = renderWithProviders(<Contact />);
      const form = container.querySelector("form") as HTMLFormElement;
      if (email) {
        fireEvent.change(
          screen.getByLabelText(esHome.Home.contact.form.label),
          { target: { value: email } },
        );
      }
      if (mensaje) escribirMensaje(mensaje);
      fireEvent.submit(form);
    }

    it("con el correo invalido, el foco va al correo (primero en orden del DOM), no al boton de envio", () => {
      submitCon("no-es-un-correo", MENSAJE_VALIDO);

      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      expect(document.activeElement).toBe(input);
      // Sonda del defecto original: el foco se quedaba en el disparador.
      expect(document.activeElement).not.toBe(
        screen.getByRole("button", {
          name: esHome.Home.contact.form.submitAria,
        }),
      );
    });

    it("con el correo valido y el mensaje vacio, el foco va al MENSAJE: es el primer invalido que queda", () => {
      submitCon("visitante@test.com", "");

      expect(document.activeElement).toBe(
        screen.getByLabelText(esHome.Home.contact.form.messageLabel),
      );
    });

    it("con los DOS invalidos, el foco va al correo y los DOS errores siguen pintados a la vez", () => {
      // D4: "invalido" en el correo ya solo puede significar MAL ESCRITO --
      // vacio dejo de suspender, asi que el caso de los dos a la vez se
      // reproduce con un correo con forma incorrecta.
      submitCon("no-es-un-correo", "");

      expect(document.activeElement).toBe(
        screen.getByLabelText(esHome.Home.contact.form.label),
      );
      const anunciados = screen
        .getAllByRole("status")
        .map((nodo) => nodo.textContent);
      expect(anunciados).toContain(esHome.Home.contact.form.emailError);
      expect(anunciados).toContain(esHome.Home.contact.form.messageError);
    });
  });

  describe("P2: aria-describedby SUMA el error a la ayuda, no la sustituye", () => {
    it("sin error, el campo describe solo la ayuda -- y la ayuda existe de verdad en el DOM", () => {
      renderWithProviders(<Contact />);
      const input = screen.getByLabelText(esHome.Home.contact.form.label);

      expect(input).toHaveAttribute("aria-describedby", "contact-email-help");
      expect(document.getElementById("contact-email-help")).toHaveTextContent(
        esHome.Home.contact.form.help,
      );
    });

    it("con error, describe los DOS: el error PRIMERO y la ayuda DESPUES, y los dos nodos existen", () => {
      const { container } = renderWithProviders(<Contact />);
      escribirMensaje();
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "no-es-un-correo" },
      });
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      expect(input).toHaveAttribute(
        "aria-describedby",
        "contact-email-error contact-email-help",
      );
      // Un describedby que apunta a un id inexistente no describe nada: los
      // DOS destinos tienen que estar montados a la vez, que es exactamente
      // lo que el `message = error ?? help` de `Field` impedia.
      expect(document.getElementById("contact-email-error")).toHaveTextContent(
        esHome.Home.contact.form.emailError,
      );
      expect(document.getElementById("contact-email-help")).toHaveTextContent(
        esHome.Home.contact.form.help,
      );
    });

    it("el campo de mensaje describe su error con el id que declara, y aria-invalid sigue atado al mismo estado", () => {
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      const textarea = screen.getByLabelText(
        esHome.Home.contact.form.messageLabel,
      );
      /*
       * El contador de caracteres se SUMA a esta descripción desde la ola P
       * (2026-09-04) -- regla 40: quien añade un elemento actualiza la fuente
       * de verdad del test, no relaja la aserción. El orden es el mismo
       * criterio que ya sigue el campo de correo justo arriba: primero el
       * mensaje bloqueante, después el informativo.
       */
      expect(textarea).toHaveAttribute(
        "aria-describedby",
        "contact-message-error contact-message-counter",
      );
      expect(textarea).toHaveAttribute("aria-invalid", "true");
      expect(
        document.getElementById("contact-message-error"),
      ).toHaveTextContent(esHome.Home.contact.form.messageError);
    });
  });

  describe("P2: los mensajes del formulario dejan de medir 12px", () => {
    it("el error de campo y la ayuda resuelven type.scale.bodySm, no caption", () => {
      const { container } = renderWithProviders(<Contact />);
      escribirMensaje();
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "no-es-un-correo" },
      });
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      const error = document.getElementById(
        "contact-email-error",
      ) as HTMLElement;
      const ayuda = document.getElementById(
        "contact-email-help",
      ) as HTMLElement;

      [error, ayuda].forEach((nodo) => {
        const css = cssRuleTextFor(nodo);
        expect(css).toContain(
          `font-size: ${themes.light.type.scale.bodySm.size}`,
        );
        // Falsable de verdad: los dos peldaños son valores DISTINTOS
        // (0.875rem vs 0.75rem), asi que revertir al viejo pone esto en rojo.
        expect(css).not.toContain(
          `font-size: ${themes.light.type.scale.caption.size}`,
        );
      });
    });

    it("el mensaje de fallo del boton Copiar sube al mismo peldaño (un solo tamaño de error por formulario)", async () => {
      const originalLocation = window.location;
      Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...originalLocation, assign: vi.fn() },
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
      try {
        const { container } = renderWithProviders(<Contact />);
        fireEvent.change(
          screen.getByLabelText(esHome.Home.contact.form.label),
          { target: { value: "visitante@test.com" } },
        );
        escribirMensaje();
        fireEvent.submit(container.querySelector("form") as HTMLFormElement);
        await act(async () => {
          fireEvent.click(
            screen.getByRole("button", {
              name: esHome.Home.contact.form.copyAddress,
            }),
          );
        });

        const css = cssRuleTextFor(
          screen.getByText(esHome.Home.contact.form.copyError),
        );
        expect(css).toContain(
          `font-size: ${themes.light.type.scale.bodySm.size}`,
        );
        expect(css).not.toContain(
          `font-size: ${themes.light.type.scale.caption.size}`,
        );
      } finally {
        Object.defineProperty(window, "location", {
          configurable: true,
          value: originalLocation,
        });
      }
    });
  });

  describe("P2: los 3 enlaces a pestaña nueva avisan como los otros 13 del sitio", () => {
    it("cada tarjeta de canal lleva el aviso de Common.Nav.newTab y este forma parte de su nombre accesible", () => {
      const { container } = renderWithProviders(<Contact />);

      [links.discord, links.github, links.linkedin].forEach((href) => {
        const enlace = container.querySelector(
          `a[href="${href}"]`,
        ) as HTMLAnchorElement;
        expect(enlace, `falta el enlace a ${href}`).toBeInTheDocument();
        // Presencia del nodo...
        expect(
          within(enlace).getByText(esCommon.Common.Nav.newTab),
        ).toBeInTheDocument();
        // ...y que de verdad se ANUNCIE: el aviso cierra el nombre accesible.
        expect(enlace).toHaveAccessibleName(
          new RegExp(`${esCommon.Common.Nav.newTab}$`),
        );
      });
    });

    it("el aviso sale del namespace common (el mismo que usan Navbar/Footer/Story), no de una clave propia de la seccion", async () => {
      await act(async () => {
        await i18n.changeLanguage("en");
      });
      try {
        const { container } = renderWithProviders(<Contact />);
        const enlace = container.querySelector(
          `a[href="${links.discord}"]`,
        ) as HTMLAnchorElement;
        expect(
          within(enlace).getByText(enCommon.Common.Nav.newTab),
        ).toBeInTheDocument();
      } finally {
        await act(async () => {
          await i18n.changeLanguage("es");
        });
      }
    });
  });
});

/*
 * CRITICA EXTERNA #11 (2026-08-18). Dos hallazgos P1 sobre esta seccion, los
 * dos reproducidos en navegador real antes de tocar nada:
 *
 * A  -- el panel de respaldo que revela un envio VALIDO sobrevivia a un
 *       reenvio RECHAZADO por la validacion: la pantalla afirmaba a la vez
 *       "si no se ha abierto tu aplicacion de correo, escribeme a ..." (de un
 *       envio anterior) y "escribe un correo valido" (del intento actual).
 * B2 -- el aviso sin JavaScript vivia en un `<noscript>`, y React vacia los
 *       hijos de esa etiqueta en CUALQUIER re-render de cliente. Medido sobre
 *       el HTML servido: `noscript.textContent.length` = 268, conmutar el tema
 *       -> 0, volver -> 0. Si el JavaScript moria despues de la primera
 *       interaccion, el aviso ya no estaba.
 */
describe("Contact: critica externa #11", () => {
  describe("hallazgo A (P1): un reenvio rechazado retira el panel de respaldo", () => {
    /*
     * `assign` doblado, nunca `href` (un setter de propiedad no se puede
     * espiar -- ver el docblock de `handleSubmit`). En beforeEach/afterEach y
     * no en un try/finally por test porque los tres tests de este bloque
     * necesitan exactamente lo mismo.
     */
    const originalLocation = window.location;
    let assignSpy: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      assignSpy = vi.fn();
      Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...originalLocation, assign: assignSpy },
      });
    });

    afterEach(() => {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    });

    /** Rellena los dos campos con valores validos y envia. Devuelve el form. */
    function envioValido(): HTMLFormElement {
      const { container } = renderWithProviders(<Contact />);
      const form = container.querySelector("form") as HTMLFormElement;
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      escribirMensaje();
      fireEvent.submit(form);
      return form;
    }

    it("con el correo cambiado a uno invalido: el error aparece y el panel del envio anterior se va", () => {
      const form = envioValido();
      // Reproduccion, paso 1: el panel esta ahi.
      expect(panelDeRespaldo()).toHaveTextContent(
        esHome.Home.contact.form.fallbackLead,
      );
      expect(assignSpy).toHaveBeenCalledTimes(1);

      // Reproduccion, paso 2: correo `roto` y Enviar.
      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      fireEvent.change(input, { target: { value: "roto" } });
      fireEvent.submit(form);

      // El cableado de errores que dos rondas midieron como ejemplar sigue
      // intacto: atributo, mensaje anunciado y foco en el campo que fallo.
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(anunciados()).toContain(esHome.Home.contact.form.emailError);
      expect(document.activeElement).toBe(input);

      // Y el panel, que describia un envio anterior, se retira entero --
      // texto y boton.
      expect(
        screen.queryByText(esHome.Home.contact.form.fallbackLead),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", {
          name: esHome.Home.contact.form.copyAddress,
        }),
      ).not.toBeInTheDocument();
      // El rechazo no navego: sigue habiendo un unico assign, el del valido.
      expect(assignSpy).toHaveBeenCalledTimes(1);
    });

    it("con el mensaje vaciado: mismo resultado por el otro campo, y el foco viaja al mensaje", () => {
      const form = envioValido();
      expect(panelDeRespaldo()).toHaveTextContent(
        esHome.Home.contact.form.fallbackLead,
      );

      const textarea = escribirMensaje("   ");
      fireEvent.submit(form);

      expect(textarea).toHaveAttribute("aria-invalid", "true");
      expect(document.activeElement).toBe(textarea);
      expect(
        screen.queryByText(esHome.Home.contact.form.fallbackLead),
      ).not.toBeInTheDocument();
    });

    it("ciclo completo: aparece, se retira con el rechazo y vuelve EN REPOSO -- el boton Copiar no hereda su estado anterior", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });
      try {
        const form = envioValido();

        // Se pulsa Copiar: el boton pasa a su texto de exito DENTRO del panel.
        await act(async () => {
          fireEvent.click(
            screen.getByRole("button", {
              name: esHome.Home.contact.form.copyAddress,
            }),
          );
        });
        expect(
          screen.getByRole("button", { name: esHome.Home.contact.form.copied }),
        ).toBeInTheDocument();

        // Rechazo: se va el panel, con su boton dentro.
        const input = screen.getByLabelText(esHome.Home.contact.form.label);
        fireEvent.change(input, { target: { value: "roto" } });
        fireEvent.submit(form);
        expect(
          screen.queryByText(esHome.Home.contact.form.fallbackLead),
        ).not.toBeInTheDocument();

        // Se corrige y se reenvia: el panel vuelve, y vuelve limpio. Si
        // `copyStatus` no se reiniciara, este panel nuevo apareceria ya con el
        // boton en "Copiada" sin que nadie lo haya pulsado en este ciclo.
        fireEvent.change(input, { target: { value: "visitante@test.com" } });
        fireEvent.submit(form);

        expect(panelDeRespaldo()).toHaveTextContent(
          esHome.Home.contact.form.fallbackLead,
        );
        expect(
          screen.getByRole("button", {
            name: esHome.Home.contact.form.copyAddress,
          }),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole("button", {
            name: esHome.Home.contact.form.copied,
          }),
        ).not.toBeInTheDocument();
      } finally {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: undefined,
        });
      }
    });
  });

  describe("hallazgo B2 (P1): el aviso sin JavaScript es un elemento real con guard de CSS", () => {
    function montarAviso(): { form: HTMLFormElement; aviso: HTMLElement } {
      const { container } = renderWithProviders(<Contact />);
      return {
        form: container.querySelector("form") as HTMLFormElement,
        aviso: container.querySelector("[data-nojs-note]") as HTMLElement,
      };
    }

    it("SIN JavaScript se revela: display block dentro de @media (scripting: none), sobre su PROPIA clase", () => {
      const { aviso } = montarAviso();
      expect(
        aviso,
        "el formulario no monta ningun aviso sin JavaScript",
      ).not.toBeNull();
      const clases = Array.from(aviso.classList);

      const propias = reglasSinScripting().filter((regla) =>
        clases.some((cls) => regla.selectorText.includes(`.${cls}`)),
      );
      expect(
        propias.length,
        "el aviso no se revela sin JavaScript: no hay ninguna regla suya bajo scripting none",
      ).toBeGreaterThan(0);

      propias.forEach((regla) => {
        // Mismo elemento, nunca un descendiente (regla 35).
        expect(regla.selectorText).not.toMatch(/\s/);
        expect(regla.style.display).toBe("block");
      });
    });

    it("CON JavaScript no ocupa caja ni entra en el arbol de accesibilidad, y no se tapa con aria-hidden", () => {
      const { aviso } = montarAviso();

      expect(aviso).toBeInTheDocument();
      expect(getComputedStyle(aviso).display).toBe("none");
      expect(aviso).not.toBeVisible();

      // `display: none` ya lo saca del arbol de accesibilidad y del orden de
      // tabulacion: el enlace de dentro no se consulta por rol.
      expect(
        screen.queryByRole("link", {
          name: links.email.replace(/^mailto:/, ""),
        }),
        "el enlace del aviso se sigue anunciando con JavaScript activo",
      ).not.toBeInTheDocument();

      // Y NO se esconde con aria-hidden/hidden: esos seguirian puestos cuando
      // el CSS lo revela, y lo dejarian invisible justo para quien usa lector
      // de pantalla sin JavaScript.
      expect(aviso).not.toHaveAttribute("aria-hidden");
      expect(aviso).not.toHaveAttribute("hidden");
    });

    it("vive DENTRO del formulario y ANTES del boton de envio, con el texto de i18n y el mailto real de config", () => {
      const { form, aviso } = montarAviso();

      expect(form.contains(aviso)).toBe(true);
      expect(aviso).toHaveTextContent(esHome.Home.contact.form.noscript);

      const enlace = aviso.querySelector("a") as HTMLAnchorElement;
      expect(enlace).toHaveAttribute("href", links.email);
      expect(enlace).toHaveTextContent(links.email.replace(/^mailto:/, ""));

      const submit = form.querySelector(
        'button[type="submit"]',
      ) as HTMLButtonElement;
      expect(
        aviso.compareDocumentPosition(submit) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("ningun re-render de cliente lo vacia: es el defecto EXACTO que tumbo al <noscript>", () => {
      const { aviso } = montarAviso();
      const antes = aviso.textContent?.length ?? 0;
      expect(antes).toBeGreaterThan(0);

      // Re-renders reales del arbol: los dos campos son controlados, asi que
      // escribir en ellos reconstruye este JSX entero. Con un `<noscript>` el
      // contenido ni siquiera llegaba a existir en cliente (medido en
      // navegador real: 268 -> 0 al conmutar el tema).
      escribirMensaje("otra cosa");
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });

      const despues = document.querySelector("[data-nojs-note]") as HTMLElement;
      expect(despues.textContent?.length ?? 0).toBe(antes);
    });
  });
});

/*
 * Critica externa #12 (2026-08-18). Dos hallazgos de esta seccion:
 *
 * P1 (Nielsen) -- el sin-JS de Contacto MENTIA y publicaba el correo. Medido
 * en vivo por el evaluador: sin JavaScript el `<form>` (sin `action` ni
 * `method`) hacia un GET al propio documento, asi que el correo y el mensaje
 * del visitante acababan en la URL, en el historial y en los logs del host, y
 * la pagina volvia arriba con los campos vacios -- mientras el unico aviso
 * visible sin JS afirmaba que "el boton no envia nada".
 *
 * T2 -- el tope de contenido de la seccion escribia 1280px a mano teniendo el
 * token `grid.sectionMax` (creado en el commit `b31be06`) para nombrarlo.
 */
describe("Contact: critica externa #12", () => {
  describe("P1: sin JavaScript el envio nativo no puede ocurrir", () => {
    function montarFormulario(): {
      form: HTMLFormElement;
      submit: HTMLButtonElement;
    } {
      const { container } = renderWithProviders(<Contact />);
      return {
        form: container.querySelector("form") as HTMLFormElement,
        submit: container.querySelector(
          'button[type="submit"]',
        ) as HTMLButtonElement,
      };
    }

    /*
     * MITAD 1 (el control que no puede funcionar no se ofrece). Mismo
     * mecanismo y mismo candado que el conmutador de tema
     * (`ThemeToggle.test.tsx`) y el disparador de la hoja de navegacion
     * (`Navbar.test.tsx`): la regla se busca en el CSSOM acotando al bloque
     * `@media (scripting: none)`, porque jsdom no evalua ningun `@media`
     * (regla 36) ni conoce el feature `scripting`.
     */
    it("el boton de envio se RETIRA sin JavaScript: display none dentro de @media (scripting: none), sobre su PROPIA clase", () => {
      const { submit } = montarFormulario();
      expect(submit, "el formulario no monta boton de envio").not.toBeNull();
      const clases = Array.from(submit.classList);

      const propias = reglasSinScripting().filter((regla) =>
        clases.some((cls) => regla.selectorText.includes(`.${cls}`)),
      );
      expect(
        propias.length,
        "el boton de envio no se retira sin JavaScript: no hay ninguna regla suya bajo scripting none",
      ).toBeGreaterThan(0);

      propias.forEach((regla) => {
        // Mismo elemento, nunca un descendiente (regla 35).
        expect(regla.selectorText).not.toMatch(/\s/);
        expect(regla.style.display).toBe("none");
      });
    });

    it("CON JavaScript el boton sigue exactamente como estaba: el guard vive SOLO dentro del media query", () => {
      const { submit } = montarFormulario();

      expect(submit).toBeInTheDocument();
      expect(getComputedStyle(submit).display).not.toBe("none");
      // NO se usa `toBeVisible()` a proposito: el matcher tambien mira la
      // `opacity` de los ancestros, y en este render el reveal de la seccion
      // todavia no se ha disparado (`data-revealed` en false => opacity 0), asi
      // que diria "invisible" por un motivo que no tiene nada que ver con este
      // guard. Lo que aqui se afirma es la propiedad del guard: `display` no lo
      // toca fuera del media query.
      //
      // Y el boton tampoco se apaga por atributo: un `disabled` fijo dejaria el
      // formulario inservible tambien CON JavaScript, que es el 99% del
      // trafico real.
      expect(submit).not.toBeDisabled();
    });

    /*
     * MITAD 2 (la unica que cubre el caso Enter). Esconder el boton NO impide
     * el envio nativo: un `<input type="email">` dispara el envio IMPLICITO
     * con Enter aunque el boton este oculto o no exista. Medido en navegador
     * real sobre un fixture estatico SIN NINGUN SCRIPT (Chrome 151.0.7922.138
     * y WebKit 26.5, mismo resultado en los dos motores):
     *
     *     sin method,      boton OCULTO, Enter -> ENVIA  ?email=...&message=...
     *     method="dialog", boton OCULTO, Enter -> NO ENVIA, URL intacta
     *
     * `method="dialog"` solo es ese no-op mientras el formulario NO tenga un
     * `<dialog>` por ancestro; dentro de uno pasaria a CERRAR el dialogo. Las
     * DOS condiciones se atan aqui juntas a proposito: la segunda es
     * exactamente la que rompe un futuro refactor que mueva este JSX, y jsdom
     * no puede observar el envio nativo para avisarlo por su cuenta.
     */
    it("el form declara method=dialog y NO tiene ningun <dialog> por ancestro: las dos condiciones que apagan el envio nativo", () => {
      const { form } = montarFormulario();

      expect(form).toHaveAttribute("method", "dialog");
      expect(
        form.closest("dialog"),
        "el formulario vive dentro de un <dialog>: method=dialog dejaria de ser un no-op y pasaria a cerrarlo",
      ).toBeNull();
    });

    /*
     * LAPIDA DE LA COPIA ANTERIOR. El aviso prometia un comportamiento del
     * navegador ("el boton no envia nada") que el navegador no cumplia: el
     * boton enviaba, y por eso el correo acababa en la URL. La copia nueva
     * describe el ESTADO (necesita JavaScript, sin el no funciona) y da la
     * salida real, que es la direccion enlazada en el propio aviso. Si alguien
     * devuelve la promesa, este test lo dice -- en los dos idiomas.
     */
    it("la copia del aviso ya no promete un comportamiento del navegador (es y en)", () => {
      expect(esHome.Home.contact.form.noscript).not.toContain(
        "el botón no envía nada",
      );
      expect(enHome.Home.contact.form.noscript).not.toContain(
        "the button sends nothing",
      );
      // Sonda positiva: el aviso sigue existiendo y sigue nombrando la
      // condicion, no vaciandose para pasar el assert de arriba.
      expect(esHome.Home.contact.form.noscript).toContain("JavaScript");
      expect(enHome.Home.contact.form.noscript).toContain("JavaScript");
    });
  });
});

/*
 * Critica externa #13 (2026-08-19): el error del campo se borraba al teclear y
 * no volvia hasta el siguiente envio.
 *
 * Reproduccion del defecto: tras un envio invalido, `contact-email` quedaba
 * con `aria-invalid="true"` y su mensaje; al escribir `no-es-un-correo` los
 * dos desaparecian (eso es correcto y se conserva: mantener el error pintado
 * mientras se corrige afirma un estado que el usuario ya esta resolviendo), y
 * salir del campo NO revalidaba. El usuario solo volvia a enterarse al
 * reenviar -- el aviso llegaba tarde y en el peor momento.
 *
 * El arreglo: una vez que un campo ha suspendido un envio, revalida al SALIR
 * de el (`blur`). Nunca mientras se teclea: avisar en cada pulsacion marca en
 * rojo un correo a medio escribir, que es peor que el defecto que arregla.
 */
describe("Contact: critica #13 -- el campo ya reprobado revalida al salir", () => {
  function envioInvalidoDeCorreo(): HTMLInputElement {
    const { container } = renderWithProviders(<Contact />);
    const form = container.querySelector("form") as HTMLFormElement;
    const input = screen.getByLabelText(
      esHome.Home.contact.form.label,
    ) as HTMLInputElement;

    // El mensaje SI es valido: asi el unico error posible es el del correo.
    escribirMensaje();
    fireEvent.change(input, { target: { value: "no-es-un-correo" } });
    fireEvent.submit(form);
    return input;
  }

  it("teclear sigue retirando el error de inmediato (no se vuelve a validacion agresiva)", () => {
    const input = envioInvalidoDeCorreo();
    expect(input).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(input, { target: { value: "sigue-sin-ser-un-correo" } });

    // Mientras se teclea NO se juzga, aunque el valor siga siendo invalido.
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(
      screen.queryByText(esHome.Home.contact.form.emailError),
    ).not.toBeInTheDocument();
  });

  it("salir del campo con el valor todavia invalido devuelve el error, sin esperar a otro envio", () => {
    const input = envioInvalidoDeCorreo();
    fireEvent.change(input, { target: { value: "sigue-sin-ser-un-correo" } });
    expect(input).not.toHaveAttribute("aria-invalid");

    fireEvent.blur(input);

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByText(esHome.Home.contact.form.emailError),
    ).toBeInTheDocument();
    // Y el mensaje sigue asociado al control, no suelto en la pagina.
    expect(input).toHaveAttribute(
      "aria-describedby",
      "contact-email-error contact-email-help",
    );
  });

  it("pulsar el botón con el ratón no saca el foco del campo: el error no lo mueve y el clic llega", () => {
    envioInvalidoDeCorreo();
    const boton = screen.getByRole("button", {
      name: esHome.Home.contact.form.submitAria,
    });
    expect(fireEvent.mouseDown(boton)).toBe(false);
  });

  it("un dominio con dos puntos seguidos no es un correo", () => {
    const input = envioInvalidoDeCorreo();
    fireEvent.change(input, { target: { value: "a@b..com" } });
    fireEvent.blur(input);
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("salir del campo ya corregido lo deja limpio", () => {
    const input = envioInvalidoDeCorreo();
    fireEvent.change(input, { target: { value: "visitante@test.com" } });
    fireEvent.blur(input);

    expect(input).not.toHaveAttribute("aria-invalid");
    expect(
      screen.queryByText(esHome.Home.contact.form.emailError),
    ).not.toBeInTheDocument();
  });

  it("un campo que NUNCA ha suspendido no se valida al salir de el", () => {
    renderWithProviders(<Contact />);
    const input = screen.getByLabelText(
      esHome.Home.contact.form.label,
    ) as HTMLInputElement;

    // Sin ningun envio previo: escribir algo invalido y salir no marca nada.
    fireEvent.change(input, { target: { value: "todavia-escribiendo" } });
    fireEvent.blur(input);

    expect(input).not.toHaveAttribute("aria-invalid");
    expect(
      screen.queryByText(esHome.Home.contact.form.emailError),
    ).not.toBeInTheDocument();
  });

  it("el mensaje sigue el mismo criterio: revalida al salir solo si ya suspendio", () => {
    const { container } = renderWithProviders(<Contact />);
    const form = container.querySelector("form") as HTMLFormElement;
    const input = screen.getByLabelText(esHome.Home.contact.form.label);
    const textarea = escribirMensaje("");

    fireEvent.change(input, { target: { value: "visitante@test.com" } });
    fireEvent.submit(form);
    expect(textarea).toHaveAttribute("aria-invalid", "true");

    // Escribir espacios en blanco retira el error (se esta corrigiendo)...
    fireEvent.change(textarea, { target: { value: "   " } });
    expect(textarea).not.toHaveAttribute("aria-invalid");

    // ...y salir con el campo todavia vacio de contenido real lo devuelve.
    fireEvent.blur(textarea);
    expect(textarea).toHaveAttribute("aria-invalid", "true");
  });
});

/*
 * D4 (decision del dueno, 2026-09-02): el correo del formulario pasa a
 * OPCIONAL. El razonamiento -- el envio abre el cliente de correo del propio
 * visitante, que ya viaja con su direccion -- vive en el docblock de
 * `hasEmailFormatError` (Contact.tsx); aqui se atornillan las tres
 * consecuencias observables: no bloquea vacio, sigue bloqueando mal escrito,
 * y el cuerpo del mailto pierde la linea del correo cuando no hay ninguno.
 */
describe("Contact: D4 -- el correo del formulario es opcional (2026-09-02)", () => {
  function mockAssignD4(): {
    assignSpy: ReturnType<typeof vi.fn>;
    restore: () => void;
  } {
    const originalLocation = window.location;
    const assignSpy = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });
    return {
      assignSpy,
      restore: () =>
        Object.defineProperty(window, "location", {
          configurable: true,
          value: originalLocation,
        }),
    };
  }

  /** El `body=` del `mailto:` de la ultima navegacion, ya decodificado. */
  function cuerpoDelMailto(assignSpy: ReturnType<typeof vi.fn>): string {
    expect(assignSpy).toHaveBeenCalledTimes(1);
    const url = new URL(assignSpy.mock.calls[0][0] as string);
    expect(url.protocol).toBe("mailto:");
    return url.searchParams.get("body") ?? "";
  }

  it("la etiqueta y la ayuda del campo declaran que es opcional, en los DOS idiomas y con texto propio de cada uno", () => {
    // El contrato de copy de D4: la palabra "opcional" tiene que estar donde
    // se lee el campo. La comparacion es/en distinta es la mitad que la
    // paridad de RUTAS (locales.test.ts) no puede ver.
    expect(esHome.Home.contact.form.label.toLowerCase()).toContain("opcional");
    expect(enHome.Home.contact.form.label.toLowerCase()).toContain("optional");
    expect(esHome.Home.contact.form.help.toLowerCase()).toContain("opcional");
    expect(enHome.Home.contact.form.help.toLowerCase()).toContain("optional");
    (["label", "help", "emailError", "submitAria"] as const).forEach(
      (clave) => {
        expect(
          enHome.Home.contact.form[clave],
          `en: ${clave} sin traducir`,
        ).not.toBe(esHome.Home.contact.form[clave]);
      },
    );
  });

  it("con el correo VACIO y el mensaje escrito, envia -- y el cuerpo del mailto es el mensaje a secas, sin la linea del correo", () => {
    const { assignSpy, restore } = mockAssignD4();
    try {
      const { container } = renderWithProviders(<Contact />);
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      const body = cuerpoDelMailto(assignSpy);
      expect(body).toBe(MENSAJE_VALIDO);
      // La prosa de la plantilla (la parte fija que precede a {{email}}) no
      // viaja: se compara contra el texto REAL del locale, no contra una
      // copia escrita a mano aqui.
      const prosaDeLaPlantilla =
        esHome.Home.contact.form.body.split("{{email}}")[0];
      expect(body).not.toContain(prosaDeLaPlantilla.trim());
      expect(body).not.toContain("{{");
    } finally {
      restore();
    }
  });

  it("un correo de solo espacios cuenta como vacio: ni suspende el envio ni viaja al cuerpo", () => {
    const { assignSpy, restore } = mockAssignD4();
    try {
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "   " },
      });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      expect(cuerpoDelMailto(assignSpy)).toBe(MENSAJE_VALIDO);
      expect(
        screen.queryByText(esHome.Home.contact.form.emailError),
      ).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("con el correo ESCRITO y valido, el cuerpo conserva la plantilla con sus dos interpolaciones (la otra mitad del contrato)", () => {
    const { assignSpy, restore } = mockAssignD4();
    try {
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      const body = cuerpoDelMailto(assignSpy);
      expect(body).toContain("visitante@test.com");
      expect(body).toContain(MENSAJE_VALIDO);
      expect(body).not.toContain("{{");
    } finally {
      restore();
    }
  });

  it("un correo MAL ESCRITO sigue deteniendo el envio y pintando su error de formato", () => {
    const { assignSpy, restore } = mockAssignD4();
    try {
      const { container } = renderWithProviders(<Contact />);
      escribirMensaje();
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "no-es-un-correo" },
      });
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      expect(assignSpy).not.toHaveBeenCalled();
      expect(
        screen.getByText(esHome.Home.contact.form.emailError),
      ).toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("hallazgo A P2-3: vaciar un correo que YA suspendio y salir del campo retira el error -- vacio es una respuesta valida", () => {
    const { assignSpy, restore } = mockAssignD4();
    try {
      const { container } = renderWithProviders(<Contact />);
      const input = screen.getByLabelText(esHome.Home.contact.form.label);
      escribirMensaje();
      fireEvent.change(input, { target: { value: "no-es-un-correo" } });
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
      expect(input).toHaveAttribute("aria-invalid", "true");

      // Vaciar el campo y salir de el: la revalidacion al salir (critica #13)
      // sigue corriendo -- lo que cambia es su veredicto sobre el vacio.
      fireEvent.change(input, { target: { value: "" } });
      fireEvent.blur(input);
      expect(input).not.toHaveAttribute("aria-invalid");
      expect(
        screen.queryByText(esHome.Home.contact.form.emailError),
      ).not.toBeInTheDocument();

      // Y el envio siguiente ya sale.
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
      expect(assignSpy).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });
});

/*
 * Hallazgo A P2-4 de la critica externa #15 (2026-09-02): la confirmacion del
 * boton «Copiar direccion» tiene que CADUCAR. El porque -- una confirmacion
 * que no vuelve a reposo deja de serlo, y una segunda copia se quedaba sin
 * ninguna senal -- vive en el docblock de `COPY_FEEDBACK_MS` (Contact.tsx).
 */
describe("Contact: critica externa #15 -- el «Copiada» del boton caduca (2026-09-02)", () => {
  const COPIAR = esHome.Home.contact.form.copyAddress;
  const COPIADA = esHome.Home.contact.form.copied;

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    window.localStorage.clear();
  });

  /** Monta, envia un formulario valido y devuelve el espia de `writeText`. */
  function panelConCopia(): ReturnType<typeof vi.fn> {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const { container } = renderWithProviders(<Contact />);
    fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
      target: { value: "visitante@test.com" },
    });
    escribirMensaje();
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    return writeText;
  }

  async function pulsarCopiar(nombre: string): Promise<void> {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: nombre }));
    });
  }

  it("vuelve a su etiqueta de reposo pasados COPY_FEEDBACK_MS, y ni un milisegundo antes", async () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: vi.fn() },
    });
    vi.useFakeTimers();
    try {
      panelConCopia();
      await pulsarCopiar(COPIAR);
      expect(screen.getByRole("button", { name: COPIADA })).toBeInTheDocument();

      // Un instante ANTES del vencimiento sigue confirmando: sin esto, el
      // test pasaria igual con un reloj de 1 ms.
      act(() => {
        vi.advanceTimersByTime(motion.durationMs.spinReduced - 1);
      });
      expect(screen.getByRole("button", { name: COPIADA })).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByRole("button", { name: COPIAR })).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: COPIADA }),
      ).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("una SEGUNDA copia vuelve a confirmar: el defecto era justo que la segunda no decia nada", async () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: vi.fn() },
    });
    vi.useFakeTimers();
    try {
      const writeText = panelConCopia();
      await pulsarCopiar(COPIAR);
      act(() => {
        vi.advanceTimersByTime(motion.durationMs.spinReduced);
      });
      expect(screen.getByRole("button", { name: COPIAR })).toBeInTheDocument();

      await pulsarCopiar(COPIAR);
      expect(writeText).toHaveBeenCalledTimes(2);
      expect(screen.getByRole("button", { name: COPIADA })).toBeInTheDocument();

      // Y el segundo reloj tambien vence: no se queda pegado tras la 2a vez.
      act(() => {
        vi.advanceTimersByTime(motion.durationMs.spinReduced);
      });
      expect(screen.getByRole("button", { name: COPIAR })).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("el MENSAJE DE FALLO no caduca: es una instruccion que sigue siendo cierta, no una confirmacion", async () => {
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: vi.fn() },
    });
    vi.useFakeTimers();
    try {
      // Sin `navigator.clipboard`: el camino de fallo ya cubierto mas arriba.
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
      const { container } = renderWithProviders(<Contact />);
      fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
        target: { value: "visitante@test.com" },
      });
      escribirMensaje();
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);

      await pulsarCopiar(COPIAR);
      const fallo = esHome.Home.contact.form.copyError;
      expect(screen.getByText(fallo)).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(motion.durationMs.spinReduced * 3);
      });
      expect(screen.getByText(fallo)).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("COPY_FEEDBACK_MS deriva de la escala del sistema, no de un numero escrito a mano", async () => {
    /*
     * Candado de FUENTE, no de comportamiento (mismo criterio que la leccion
     * del 2026-08-12 sobre literales que resuelven al mismo valor que su
     * token): el CSS/JS renderizado no distingue `2100` de
     * `motion.durationMs.spinReduced`, asi que la procedencia solo se puede
     * afirmar leyendo el fichero -- con los comentarios despojados, para que
     * una cita en un docblock no gane la busqueda.
     */
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const { dirname, join } = await import("node:path");
    const aqui = dirname(fileURLToPath(import.meta.url));
    const fuente = readFileSync(join(aqui, "ContactForm.tsx"), "utf-8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");

    expect(fuente).toContain(
      "const COPY_FEEDBACK_MS = motion.durationMs.spinReduced",
    );
    expect(fuente).toContain('from "@/theme/tokens/motion"');
  });
});

/*
 * Hallazgo B3 P3 de la critica externa #15 (2026-09-02): los mensajes de error
 * tienen que anunciarse tambien cuando la revalidacion al salir del campo los
 * cambia SIN mover el foco. `role="status"` ya era `aria-live="polite"`
 * implicito; lo que faltaba era que la region estuviera VIVA antes del cambio.
 * El porque completo vive en el docblock de `ScLiveRegion` (Contact.tsx).
 */
describe("Contact: critica externa #15 -- la region live del error se actualiza, no se remonta", () => {
  /**
   * Las regiones live del formulario, en orden del DOM: la del error del
   * correo, la del error del mensaje y -- desde la ola P (2026-09-04) -- la
   * del contador de caracteres.
   */
  function regiones(): HTMLElement[] {
    return screen.getAllByRole("status");
  }

  it("las tres regiones existen desde el primer render, vacias y sin mensaje dentro", () => {
    renderWithProviders(<Contact />);
    const live = regiones();
    /*
     * TRES desde la ola P (2026-09-04), no dos: el contador de caracteres
     * estrena la suya con el mismo contrato que las dos de error -- montada
     * siempre, vacia en reposo. Regla 40: el contrato cerrado se actualiza en
     * el mismo commit que anade el elemento, nunca se relaja la asercion para
     * que vuelva a pasar.
     */
    expect(live).toHaveLength(3);
    live.forEach((region) => expect(region.textContent).toBe(""));
    // Ninguna declara aria-live a mano: `status` YA es polite + atomic, y
    // repetirlo solo duplicaria el mapeo del rol.
    live.forEach((region) => expect(region).not.toHaveAttribute("aria-live"));
  });

  it("al aparecer el error, el nodo de la region es EL MISMO de antes: lo que cambia es su contenido", () => {
    const { container } = renderWithProviders(<Contact />);
    const regionCorreoAntes = regiones()[0];

    escribirMensaje();
    fireEvent.change(screen.getByLabelText(esHome.Home.contact.form.label), {
      target: { value: "no-es-un-correo" },
    });
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);

    const mensaje = document.getElementById("contact-email-error");
    expect(
      mensaje,
      "no se pinto el mensaje de error del correo",
    ).not.toBeNull();
    // Que el mensaje cuelgue de la region capturada ANTES prueba las dos
    // mitades a la vez: que regiones()[0] es la del correo, y que esa region
    // sobrevivio al cambio en vez de ser sustituida por otra nueva.
    expect(regionCorreoAntes.contains(mensaje)).toBe(true);
    expect(regiones()[0]).toBe(regionCorreoAntes);
    expect(regionCorreoAntes.textContent).toBe(
      esHome.Home.contact.form.emailError,
    );
  });

  it("la REVALIDACION AL SALIR reutiliza esa misma region -- el caso exacto del hallazgo, sin foco que mueva nada", () => {
    const { container } = renderWithProviders(<Contact />);
    const input = screen.getByLabelText(esHome.Home.contact.form.label);
    escribirMensaje();
    fireEvent.change(input, { target: { value: "no-es-un-correo" } });
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);

    const region = regiones()[0];
    // Teclear retira el error (no se juzga mientras se escribe): la region
    // se queda montada y vacia.
    fireEvent.change(input, { target: { value: "sigue-sin-ser-un-correo" } });
    expect(regiones()[0]).toBe(region);
    expect(region.textContent).toBe("");

    // Salir del campo lo devuelve: mismo nodo, contenido nuevo. Es lo unico
    // que un lector de pantalla puede anunciar aqui -- el foco no viaja.
    fireEvent.blur(input);
    expect(regiones()[0]).toBe(region);
    expect(region.textContent).toBe(esHome.Home.contact.form.emailError);
  });

  it("la region del mensaje es la segunda y sigue el mismo contrato", () => {
    const { container } = renderWithProviders(<Contact />);
    const region = regiones()[1];
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);

    expect(regiones()[1]).toBe(region);
    expect(region.textContent).toBe(esHome.Home.contact.form.messageError);
    expect(
      region.contains(document.getElementById("contact-message-error")),
    ).toBe(true);
  });
});

/*
 * OLA P (2026-09-04): el mensaje que no cabe en la URL del `mailto:` sale por
 * el panel de rescate, no por un correo roto.
 *
 * EL DEFECTO QUE CIERRAN ESTOS CANDADOS. El formulario entrega el mensaje
 * abriendo un `mailto:` con `window.location.assign`. Un `mailto:` viaja como
 * URL, y la ruta que abre un esquema externo en Windows corta en 2.083
 * caracteres: por encima de ahi, el cliente de correo recibe el cuerpo
 * truncado o no recibe nada. El fallo NO ocurre en esta pagina -- ocurre en
 * otra aplicacion, despues de que el navegador entregue la URL --, asi que la
 * interfaz no puede detectarlo ni explicarlo a posteriori. O lo previene, o el
 * mensaje del visitante se pierde en silencio. Medido antes de tocar nada: un
 * mensaje de 2.280 caracteres produce una URL de 3.554 y uno de 7.200 produce
 * una de 11.061.
 *
 * LA DECISION DEL DUENO: sin tope duro, salida explicada. Nada de `maxLength`
 * ni de truncar; contador vivo con estado de aviso, y por encima del umbral el
 * envio deja de intentar el `mailto:` y abre directamente el panel de rescate
 * que ya existia.
 */
describe("ola P: el mensaje que no cabe en el mailto no rompe el correo, abre el rescate", () => {
  function mockAssign(): {
    assignSpy: ReturnType<typeof vi.fn>;
    restore: () => void;
  } {
    const originalLocation = window.location;
    const assignSpy = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });
    return {
      assignSpy,
      restore: () =>
        Object.defineProperty(window, "location", {
          configurable: true,
          value: originalLocation,
        }),
    };
  }

  /** Un correo de contacto tipico (29 caracteres), el del peor caso medido. */
  const CORREO = "nombre.apellido@miempresa.com";

  /*
   * Prosa espanola real, con sus acentos y su salto de linea: el PEOR CASO
   * REALISTA de la medicion (un caracter acentuado ocupa seis caracteres en la
   * URL, un salto de linea tres). No es un texto decorativo -- de el sale el
   * margen que justifica el valor de MESSAGE_MAX.
   */
  const PROSA_ES =
    "Hola, me gustaría hablar contigo sobre un proyecto nuevo para mi compañía; quiero saber más del proceso, la planificación y el precio aproximado.\n";

  /** Repite `muestra` hasta llegar exactamente a `caracteres`. */
  function mensajeDe(muestra: string, caracteres: number): string {
    let salida = "";
    while (salida.length < caracteres) salida += muestra;
    return salida.slice(0, caracteres);
  }

  /**
   * La URL que produciria ese mensaje, compuesta con las MISMAS piezas que usa
   * el componente: el builder exportado y las cadenas reales del JSON de
   * locales. La plantilla no se reescribe a mano, se resuelve la que existe.
   */
  function urlDe(mensaje: string, correo: string): string {
    const cuerpo = correo
      ? esHome.Home.contact.form.body
          .replace("{{email}}", correo)
          .replace("{{message}}", mensaje)
      : mensaje;
    return buildMailtoUrl(esHome.Home.contact.form.subject, cuerpo);
  }

  const contador = (): HTMLElement =>
    document.getElementById("contact-message-counter") as HTMLElement;

  /*
   * CANDADO DEL UMBRAL. Ata MESSAGE_MAX a la MEDICION que lo justifica, no a
   * un numero tecleado en el test: si alguien sube el umbral, la URL del peor
   * caso realista deja de caber y esto se pone en rojo con la cifra delante.
   */
  describe("el umbral esta atado a la medicion, no a un numero escrito a mano", () => {
    it("a MESSAGE_MAX caracteres de prosa espanola con acentos, la URL real todavia cabe en MAILTO_URL_MAX", () => {
      const mensaje = mensajeDe(PROSA_ES, MESSAGE_MAX);
      const url = urlDe(mensaje, CORREO);

      expect(mensaje).toHaveLength(MESSAGE_MAX);
      expect(
        url.length,
        `URL en el umbral: ${url.length} caracteres, techo ${MAILTO_URL_MAX}`,
      ).toBeLessThanOrEqual(MAILTO_URL_MAX);
      // Y no cabe por casualidad con un margen ridiculo: queda holgura real.
      expect(MAILTO_URL_MAX - url.length).toBeGreaterThan(100);
    });

    it("el predicado del envio cambia EXACTAMENTE en MESSAGE_MAX, ni antes ni despues", () => {
      const enElUmbral = mensajeDe("a", MESSAGE_MAX);
      const unoMas = mensajeDe("a", MESSAGE_MAX + 1);

      expect(exceedsMailtoBudget(enElUmbral, urlDe(enElUmbral, CORREO))).toBe(
        false,
      );
      expect(exceedsMailtoBudget(unoMas, urlDe(unoMas, CORREO))).toBe(true);
    });

    it("la SEGUNDA condicion existe porque el recuento de caracteres no basta: 400 acentos desbordan la URL muy por debajo del umbral", () => {
      const caro = mensajeDe("é", 400);
      const url = urlDe(caro, CORREO);

      // Las dos mitades del porque, medidas aqui mismo:
      expect(caro.length).toBeLessThan(MESSAGE_MAX);
      expect(
        url.length,
        `URL de 400 acentos: ${url.length} caracteres`,
      ).toBeGreaterThan(MAILTO_URL_MAX);
      // ...y aun asi el predicado lo caza.
      expect(exceedsMailtoBudget(caro, url)).toBe(true);
    });

    it("el limite que enseña el contador baja con lo que ocupa el texto en el enlace", () => {
      const caro = mensajeDe("é", 400);
      expect(messageLimit(caro, urlDe(caro, CORREO))).toBeLessThan(400);
      const justo = mensajeDe("é", 200);
      const tope = messageLimit(justo, urlDe(justo, CORREO));
      const enElTope = mensajeDe("é", tope);
      const pasado = mensajeDe("é", tope + 1);
      expect(exceedsMailtoBudget(enElTope, urlDe(enElTope, CORREO))).toBe(
        false,
      );
      expect(exceedsMailtoBudget(pasado, urlDe(pasado, CORREO))).toBe(true);
      const barato = mensajeDe("a", 400);
      expect(messageLimit(barato, urlDe(barato, CORREO))).toBe(MESSAGE_MAX);
    });

    it.each(["¿", "ñ", "   ", "Hola ¿qué tal?"])(
      "empezar por «%s» no encoge el límite que enseña el contador",
      (inicio) => {
        expect(messageLimit(inicio, urlDe(inicio, CORREO))).toBe(MESSAGE_MAX);
      },
    );

    it("la banda de aviso se deriva del umbral, no se declara aparte", () => {
      expect(MESSAGE_WARN).toBe(Math.round(MESSAGE_MAX * 0.85));
      expect(MESSAGE_WARN).toBeLessThan(MESSAGE_MAX);
    });
  });

  /*
   * CANDADO DEL DESVIO. Es el corazon del encargo: por encima del umbral NO se
   * llama a `window.location.assign` y SI se abre el panel de rescate, con su
   * frase propia -- la que no miente sobre lo que ha pasado.
   */
  describe("por encima del umbral el envio no toca window.location", () => {
    it("un mensaje de MESSAGE_MAX + 1 caracteres NO navega y revela el panel con su frase propia", () => {
      const { assignSpy, restore } = mockAssign();
      try {
        const { container } = renderWithProviders(<Contact />);
        fireEvent.change(
          screen.getByLabelText(esHome.Home.contact.form.label),
          { target: { value: "visitante@test.com" } },
        );
        escribirMensaje(mensajeDe("a", MESSAGE_MAX + 1));
        fireEvent.submit(container.querySelector("form") as HTMLFormElement);

        expect(assignSpy).not.toHaveBeenCalled();

        const panel = screen
          .getAllByRole("status")
          .find((nodo) =>
            (nodo.textContent ?? "").includes(
              esHome.Home.contact.form.fallbackLeadTooLong,
            ),
          );
        expect(panel, "no se revelo el panel de rescate").toBeDefined();
        // La salida real esta dentro: la direccion y el boton de copiar.
        expect(panel?.textContent).toContain(
          links.email.replace(/^mailto:/, ""),
        );
        expect(
          within(panel as HTMLElement).getByRole("button", {
            name: esHome.Home.contact.form.copyAddress,
          }),
        ).toBeInTheDocument();
        // Y NO se afirma lo contrario: la frase del envio entregado no aparece.
        expect(panel?.textContent).not.toContain(
          esHome.Home.contact.form.fallbackLead,
        );
        // Al editar el mensaje, el aviso del intento anterior deja de ser cierto.
        escribirMensaje("hola");
        expect(container.textContent).not.toContain(
          esHome.Home.contact.form.fallbackLeadTooLong,
        );
      } finally {
        restore();
      }
    });

    it("justo EN el umbral el envio SI abre el correo, con la frase de siempre", () => {
      const { assignSpy, restore } = mockAssign();
      try {
        const { container } = renderWithProviders(<Contact />);
        fireEvent.change(
          screen.getByLabelText(esHome.Home.contact.form.label),
          { target: { value: "visitante@test.com" } },
        );
        escribirMensaje(mensajeDe("a", MESSAGE_MAX));
        fireEvent.submit(container.querySelector("form") as HTMLFormElement);

        expect(assignSpy).toHaveBeenCalledTimes(1);
        expect(
          (assignSpy.mock.calls[0][0] as string).startsWith(links.email),
        ).toBe(true);
        expect(panelDeRespaldo().textContent).toContain(
          esHome.Home.contact.form.fallbackLead,
        );
      } finally {
        restore();
      }
    });

    it("el mensaje corto pero CARO (400 acentos) tampoco navega: lo caza la longitud real de la URL", () => {
      const { assignSpy, restore } = mockAssign();
      try {
        const { container } = renderWithProviders(<Contact />);
        escribirMensaje(mensajeDe("é", 400));
        fireEvent.submit(container.querySelector("form") as HTMLFormElement);

        expect(assignSpy).not.toHaveBeenCalled();
        expect(
          screen
            .getAllByRole("status")
            .some((nodo) =>
              (nodo.textContent ?? "").includes(
                esHome.Home.contact.form.fallbackLeadTooLong,
              ),
            ),
        ).toBe(true);
      } finally {
        restore();
      }
    });

    it("NADA se trunca: el textarea sigue sin maxLength y conserva el texto entero tras el desvio", () => {
      const { assignSpy, restore } = mockAssign();
      try {
        const { container } = renderWithProviders(<Contact />);
        const largo = mensajeDe("a", MESSAGE_MAX + 500);
        const textarea = escribirMensaje(largo);
        fireEvent.submit(container.querySelector("form") as HTMLFormElement);

        expect(assignSpy).not.toHaveBeenCalled();
        // `maxLength` sin declarar es -1 en el DOM: el campo no tiene tope.
        expect(textarea.maxLength).toBe(-1);
        expect(textarea).not.toHaveAttribute("maxlength");
        expect(textarea.value).toHaveLength(MESSAGE_MAX + 500);
        // Y NO se marca como invalido: pasarse de largo no es un error suyo.
        expect(textarea).not.toHaveAttribute("aria-invalid");
      } finally {
        restore();
      }
    });

    it("un envio invalido POSTERIOR retira el panel, igual que retiraba el del envio entregado", () => {
      const { assignSpy, restore } = mockAssign();
      try {
        const { container } = renderWithProviders(<Contact />);
        const form = container.querySelector("form") as HTMLFormElement;
        const hayPanelDeDesvio = (): boolean =>
          screen
            .getAllByRole("status")
            .some((nodo) =>
              (nodo.textContent ?? "").includes(
                esHome.Home.contact.form.fallbackLeadTooLong,
              ),
            );

        escribirMensaje(mensajeDe("a", MESSAGE_MAX + 1));
        fireEvent.submit(form);
        expect(hayPanelDeDesvio()).toBe(true);

        escribirMensaje("   ");
        fireEvent.submit(form);

        expect(assignSpy).not.toHaveBeenCalled();
        expect(hayPanelDeDesvio()).toBe(false);
      } finally {
        restore();
      }
    });
  });

  /*
   * CANDADO DEL CONTADOR. Que la cifra que ve el visitante salga de la MISMA
   * constante que gobierna el envio: si alguien cambia una sin la otra, la
   * interfaz empieza a mentir sobre su propio limite y esto se pone en rojo.
   */
  describe("el contador ensena el mismo limite que gobierna el envio", () => {
    it("en reposo dice 0 de MESSAGE_MAX, resuelto desde la plantilla de i18n", () => {
      renderWithProviders(<Contact />);

      expect(contador().textContent).toBe(
        esHome.Home.contact.form.counter
          .replace("{{used}}", "0")
          .replace("{{max}}", String(MESSAGE_MAX)),
      );
      // Ninguna interpolacion cruda llega a la pantalla.
      expect(contador().textContent).not.toContain("{{");
    });

    it("cuenta los caracteres REALES del campo, sin recortar espacios", () => {
      renderWithProviders(<Contact />);
      escribirMensaje("hola   ");

      expect(contador().textContent).toContain("7");
    });

    it("el campo lo referencia SIEMPRE con aria-describedby, tambien sin error", () => {
      renderWithProviders(<Contact />);

      expect(
        screen.getByLabelText(esHome.Home.contact.form.messageLabel),
      ).toHaveAttribute("aria-describedby", "contact-message-counter");
    });

    it("la region live calla en reposo, avisa en la banda y cambia de texto al pasarse", () => {
      renderWithProviders(<Contact />);
      const regionDelContador = (): HTMLElement =>
        screen.getAllByRole("status")[2];
      const nodoInicial = regionDelContador();

      expect(nodoInicial.textContent).toBe("");

      escribirMensaje(mensajeDe("a", MESSAGE_WARN));
      expect(regionDelContador()).toBe(nodoInicial);
      expect(nodoInicial.textContent).toBe(
        esHome.Home.contact.form.counterWarn,
      );

      escribirMensaje(mensajeDe("a", MESSAGE_MAX + 1));
      expect(regionDelContador()).toBe(nodoInicial);
      expect(nodoInicial.textContent).toBe(
        esHome.Home.contact.form.counterOver,
      );

      escribirMensaje("corto");
      expect(nodoInicial.textContent).toBe("");
    });

    it("un caracter ANTES de la banda todavia calla: el aviso no se adelanta", () => {
      renderWithProviders(<Contact />);
      escribirMensaje(mensajeDe("a", MESSAGE_WARN - 1));

      expect(screen.getAllByRole("status")[2].textContent).toBe("");
    });

    it("el aviso NO se comunica solo con color: fuera de reposo el contador sube de peso", () => {
      renderWithProviders(<Contact />);
      // Regex y no substring: styled-components serializa un valor
      // interpolado con el espacio del `:` que trae el CSSOM, y un
      // `toContain("font-weight:600")` fallaria por ese espacio sin que nada
      // estuviera mal.
      expect(cssRuleTextFor(contador())).toMatch(/font-weight:\s*400/);

      escribirMensaje(mensajeDe("a", MESSAGE_WARN));
      expect(cssRuleTextFor(contador())).toMatch(/font-weight:\s*600/);
    });

    it("paridad es/en: las cuatro claves nuevas existen en los dos idiomas con texto real", () => {
      (
        [
          "counter",
          "counterWarn",
          "counterOver",
          "fallbackLeadTooLong",
        ] as const
      ).forEach((clave) => {
        expect(esHome.Home.contact.form[clave].trim()).not.toBe("");
        expect(enHome.Home.contact.form[clave].trim()).not.toBe("");
        expect(esHome.Home.contact.form[clave]).not.toBe(
          enHome.Home.contact.form[clave],
        );
      });
      // La plantilla del contador lleva las DOS interpolaciones en los dos
      // idiomas: sin `max`, la cifra del limite no llegaria a la pantalla.
      ["{{used}}", "{{max}}"].forEach((marcador) => {
        expect(esHome.Home.contact.form.counter).toContain(marcador);
        expect(enHome.Home.contact.form.counter).toContain(marcador);
      });
    });
  });
});

describe("Contact: borrador del formulario", () => {
  function fields(): HTMLInputElement[] {
    return ["contact-email", "contact-message"].map(
      (id) => document.getElementById(id) as HTMLInputElement,
    );
  }

  it("lo escrito sobrevive a que el formulario se monte de nuevo, y se olvida al vaciarlo", () => {
    const first = renderWithProviders(<Contact />);
    fireEvent.change(fields()[0], { target: { value: "a@b.es" } });
    fireEvent.change(fields()[1], { target: { value: "Hola" } });
    first.unmount();

    renderWithProviders(<Contact />);
    expect(fields().map((field) => field.value)).toEqual(["a@b.es", "Hola"]);

    fireEvent.change(fields()[0], { target: { value: "" } });
    fireEvent.change(fields()[1], { target: { value: "" } });
    expect(window.sessionStorage.getItem(STORAGE_KEYS.contactDraft)).toBeNull();
  });

  it.each(["{roto", '{"email":1}', "[]"])(
    "ignora un borrador ilegible: %s",
    (raw) => {
      window.sessionStorage.setItem(STORAGE_KEYS.contactDraft, raw);
      renderWithProviders(<Contact />);
      expect(fields().map((field) => field.value)).toEqual(["", ""]);
    },
  );
});
