import { createGlobalStyle } from "styled-components";
import {
  materia,
  materiaDark,
  materiaDeclarations,
  materiaLight,
} from "./tokens/materia";
import { semanticDark } from "./tokens/semantic";
import { space } from "./tokens/space";

/*
 * `overflow-wrap: anywhere` EN `body`: ninguna palabra puede empujar su caja
 * fuera del viewport (critica externa #19, 2026-09-04, WCAG 1.4.4 Resize text).
 *
 * Este docblock vive FUERA del template a proposito, y no es una manía de
 * formato: el texto que se escribe DENTRO de un template de styled-components
 * es CSS, viaja al bundle y se paga en el presupuesto de JavaScript que vigila
 * `scripts/measure-home-js.mjs`. La primera version de este arreglo lo escribio
 * dentro y ese candado cayo en rojo por 1.010 B de mas sobre un limite de 1.000.
 *
 * QUE PASABA. Con la preferencia de tamano de texto del usuario al 200 % (raiz
 * del documento a 32px, emulada con `Page.setFontSizes`, que es la palanca real
 * de esa preferencia) las longitudes en `rem` crecen y el viewport se queda
 * donde estaba. Toda caja que se dimensione por su contenido --un item flex con
 * `min-width: auto`, una pista de rejilla `auto` o `1fr`-- se enrasa entonces al
 * `min-content` de lo que contiene, y el `min-content` de un parrafo es su
 * palabra mas larga. Medido en Chrome real sobre el build de produccion a 320 px
 * de ancho: el kicker de Story pedia 314,47 px en una caja de 224 y se salia
 * 42,47 px; las tarjetas de Features en ingles se salian 72,50 px, arrastrando
 * titulo, cuerpo, vinetas y su enlace; a 768 px la fila de destinos de la barra
 * se salia 24,13 px con su disparador «Mas» dentro.
 *
 * POR QUE ESOS PIXELES SON CONTENIDO PERDIDO Y NO CONTENIDO DESPLAZABLE: `html`
 * y `body` declaran `overflow-x: clip` --deliberado, por el pin de los decks--,
 * asi que `scrollWidth` no se mueve y no hay gesto ni tecla que alcance lo que
 * sobresale.
 *
 * POR QUE `anywhere` Y NO `break-word`, que es la forma que este mismo fichero
 * usa para el contenido editable: solo `anywhere` entra tambien en el calculo
 * del `min-content` de la caja. `break-word` parte la linea pero deja el
 * `min-content` en la palabra entera, asi que la caja seguiria inflandose
 * exactamente igual -- que es el defecto, no el sintoma.
 *
 * POR QUE EN GLOBAL Y NO SECCION A SECCION: es una propiedad heredada y el
 * defecto es de clase, no de pieza. Las rejillas que ademas declaraban su pista
 * sin minimo cero se corrigen aparte, en su fichero (`Footer`, el deck de
 * Journey, la rejilla de Features): esta regla y aquellas son las dos mitades
 * del mismo arreglo, y ninguna sirve sola.
 *
 * NO CAMBIA NADA MIENTRAS EL TEXTO QUEPA: una palabra solo se parte cuando la
 * alternativa es salirse. Medido antes y despues con la raiz por defecto a 320,
 * 390 y 768 px en los dos temas: las mismas capas de arte a sangre en las dos
 * corridas y ni un pixel de diferencia en el resto.
 *
 * ---------------------------------------------------------------------------
 *
 * LA VARIABLE `--nav-gap` ES DEL EJE DE BLOQUE, Y SOLO DE ESE EJE (2026-09-05).
 *
 * QUE MIDE: la separacion que la pildora del navbar mete al despegarse en
 * scroll. Vive aqui, y no en los tokens de tema, por el mismo motivo que
 * `--nav-height`: es una medida de LAYOUT que consumen dos sitios sin poder
 * derivarla el uno del otro -- el Navbar y el margen de scroll de las secciones
 * ancladas, que tiene que descontar la barra MAS esta separacion.
 *
 * QUIEN LA LEE, y es la lista COMPLETA: el `scroll-margin-top` de las secciones
 * ancladas y el `scroll-padding-top` del documento, aqui abajo, y el
 * `margin-top` de `ScBar` (`Navbar.tsx`). Los tres son del eje de BLOQUE.
 *
 * QUIEN NO LA LEE, Y POR QUE: ningun relleno del eje EN LINEA. Hasta esta fecha
 * `ScHeader` la usaba como `padding-inline` y el suelo del rail de `ScNav` se
 * la restaba; los dos leen ahora `theme.data.inlineSpace[2]`, que vale lo mismo
 * con la raiz de fabrica (`min(0.5rem, 2.5vw)`, y `2.5vw` son 8 px justos a
 * 320 px) y deja de doblarse con la preferencia de tamano de texto del usuario
 * cuando el viewport no da mas de si. El valor de esta variable sale de `space`
 * y `space` SI dobla con la raiz: en el eje de bloque eso es lo correcto (la
 * altura no compite con el viewport) y en el eje en linea es exactamente el
 * defecto que `inlineSpace` corrige (`tokens/space.ts`). La ley que lo vigila
 * por nombre es `src/test/inline-space-consumers.test.ts`, que desde esta fecha
 * barre tambien `src/theme` y resuelve las `var()` que llegan a un relleno del
 * eje en linea hasta la declaracion de la custom property.
 *
 * DE DONDE SALE SU VALOR: de la escala, aunque la MEDIDA viva en una variable
 * CSS -- son dos preguntas distintas y el parrafo de arriba solo contesta la
 * primera. Hasta la critica externa #18 (2026-09-04) habia ahi un `0.5rem`
 * escrito a mano que era `space[2]` byte a byte: el hallazgo que la familia
 * `spacing-literal` de `scripts/detect-anti-patterns.mjs` se creo para cazar, y
 * que esa familia dejo sancionado como PROVISIONAL en vez de excepcion. Es la
 * deriva silenciosa de la regla 17 de `RULES.md` en estado puro: el dia que la
 * escala se retoque, la variable no se entera y el CSS renderizado no distingue
 * los dos casos. El token se importa por modulo, como `grid` y `semanticDark`,
 * y no por `theme.data`: es una medida de layout que no cambia con el tema.
 *
 * ---------------------------------------------------------------------------
 *
 * `:root[data-theme="dark"] img[src^="/figures/"] { display: none }`: EL
 * CANDADO DE PESO DEL TEMA OSCURO, GENERALIZADO A TODA FIGURA CLARA (frente U7,
 * 2026-09-08). NO ES ESTILO -- ninguna de esas imágenes se pinta jamás en una
 * visita oscura --: es la regla que impide que el navegador las PIDA. (La prosa
 * vive aquí y no junto a la declaración por el trinquete de
 * `src/test/css-template-comments.test.ts`: lo que se escribe dentro del
 * template es CSS y viaja en el bundle.)
 *
 * EL MECANISMO, MEDIDO. El HTML horneado es SIEMPRE la rama clara (ThemeProvider
 * no puede leer localStorage durante el render sin romper el export estático),
 * así que en una visita oscura el parser construye las seis figuras claras de la
 * portada y solo después la hidratación sustituye el árbol entero por el oscuro.
 * Las seis llevan `loading="lazy"`, y lo único que hasta hoy impedía que se
 * pidieran era la DISTANCIA: el cargador perezoso de Chrome solo pide lo que cae
 * dentro de un umbral que depende del TIPO DE CONEXIÓN ESTIMADO -- 1.250 px con
 * conexión rápida, 2.500 px cuando baja a 3g, ~8.000 px en 2g. Geometría real de
 * la prehidratación oscura (1440x900, JavaScript bloqueado, `data-theme="dark"`
 * ya puesto por el script anti-flash): la figura de Story a caja 0x0 -- se la
 * lleva el bloque `[data-theme="dark"]` de su `ScFigureWrap`, la mitad de este
 * candado que ya existía desde la crítica #19 --, la de Journey a 1.611 px bajo
 * el viewport, la primera tarjeta de Features a 2.356, las otras dos a 2.711 y
 * la de Contacto a 3.536.
 *
 * LO QUE COSTABA, con el tipo de conexión forzado y el resto idéntico: a 4g
 * cero; a 3g 188.870 B en las dos densidades (`story-pointing-640.webp` 106.770
 * + `feature-learning-640.webp` 82.100), que son exactamente las dos figuras
 * dentro de 2.500 px; a 2g 447.868 B a DPR 1 y 538.720 B a DPR 2, o sea las
 * cinco. Con esta regla: CERO en las tres, en `/` y en `/en`. Es peso que paga
 * justo el visitante con peor conexión, que es el que menos puede pagarlo.
 *
 * POR QUÉ GLOBAL Y NO SECCIÓN A SECCIÓN. La propiedad no es de Features ni de
 * Journey ni de Contacto: es del documento -- «en una visita oscura, el árbol
 * claro horneado no pide su arte» -- y escrita una sola vez cubre también la
 * figura que alguien añada mañana. La alternativa, un bloque `[data-theme=
 * "dark"] &` por envoltorio, es la que ya se aplicó a Story: sigue puesta y
 * sigue haciendo falta, porque allí además hay que arreglar la pista del grid
 * (ver su docblock).
 *
 * LO QUE DA POR HECHO, COMPROBADO Y NO SUPUESTO: que la rama oscura ya hidratada
 * no pinta NI UNA imagen de `/figures/`. Medido en `/` y `/en`, con y sin
 * `prefers-reduced-motion`: cero en las cuatro. El día que la rama oscura quiera
 * una figura, esta regla la borraría -- y por eso la afirmación es un test
 * (`GlobalStyles.test.tsx`) y no una nota de este docblock.
 *
 * `display: none` sobre la IMAGEN y no sobre su envoltorio, también a propósito:
 * lo que hay que quitar es la caja de la imagen -- un elemento sin caja no
 * interseca nunca, y sin intersección no hay carga perezosa --, y hacerlo sobre
 * el envoltorio movería además la maqueta de prehidratación. Medido: el alto
 * final del documento oscuro es 11.008 px con y sin la regla.
 *
 * TABULACIÓN SIN REZAGO (crítica externa #21, P1 del objetivo >=98, H1 y parte
 * de H7, 2026-09-10): `html:has(:focus-visible) { scroll-behavior: auto }`,
 * justo detrás del bloque `html`. El desplazamiento con el que el navegador
 * trae a la vista el elemento enfocado resuelve al `scroll-behavior` computado
 * de la raíz, que es `smooth`: cada Tab arrancaba un barrido de cientos de ms
 * y, con Tab cada 120 ms, 31 de 59 paradas quedaban enteras fuera del viewport
 * en el instante (medido en oscuro a 1440x900 sobre `d29da8e`). Mientras haya
 * un foco visible --la heurística del navegador para la modalidad teclado-- el
 * barrido pasa a instantáneo; el clic de ratón no enciende `:focus-visible` y
 * sigue suave. Decisión del dueño: Enter con teclado sobre un ancla también
 * pasa a instantáneo. Es el mismo camino `auto` que ya recorre `reduce`, así
 * que ningún hook cambia de rama; los que desplazan pasan `behavior` explícito
 * y esta regla no los toca. La prosa vive aquí y no dentro del template para
 * no viajar en el bundle (reglas 23 y 49 de `RULES.md`). Candados:
 * `GlobalStyles.test.tsx` (fuente) y la familia `tabulacion-sin-rezago` de
 * `scripts/check-site-surfaces.mjs` (navegador).
 */
/*
 * Por qué el CSS de abajo es como es (la prosa vive fuera del template: dentro
 * viaja al bundle, regla 49 de RULES.md).
 *
 * - Variables `--e-*`: los dos temas van en el HTML del build y las elige
 *   `data-theme`, que el script de arranque fija antes del primer pintado. Así
 *   una visita oscura no parpadea ni espera a React.
 * - `--e-light` / `--e-dark`: el `display` de cada mitad de un par de
 *   imágenes. La que queda en `none` no tiene caja, y al ser perezosa el
 *   navegador no la descarga.
 * - `color-scheme` sigue a `data-theme` y no al sistema: el conmutador manda.
 * - `--nav-height` y `--nav-gap` se usan en la barra y en el margen de scroll
 *   de las anclas, que tienen que quedar por debajo de ella. El
 *   `scroll-padding-top` de `html` cubre además el foco por teclado (WCAG
 *   2.4.11).
 * - `overflow-x: clip` y no `hidden`: `hidden` convierte a html/body en
 *   contenedor de scroll y rompe `position: sticky` y las líneas de tiempo.
 * - `body` flex y `main` creciendo: el pie llega abajo en las páginas cortas.
 * - Un solo anillo de foco para todo el sitio, declarado aquí
 *   (`tokens/focus.ts`).
 * - Sin `scroll-snap`: se midió el 2026-07-31 y quitaba el control del scroll.
 */
export const GlobalStyles = createGlobalStyle`
  @property --vti-angle {
    syntax: "<angle>";
    inherits: false;
    initial-value: 0deg;
  }

  :root {
    color-scheme: light;

    --nav-height: 4rem;
    --nav-gap: ${space[4]};
    ${materiaDeclarations(materiaLight)}
    --e-ink-blend: multiply;
    --e-plate-blend: multiply;
    --e-light: block;
    --e-dark: none;
    --s: calc(100vw / 1440);
    --u: var(--s);
    --m: max(1.25rem, calc(96 * var(--s)));
    --hero: clamp(
      824 * var(--s),
      100svh + 107 * var(--s),
      1060 * var(--s)
    );
  }

  *,
  html,
  body {
    padding: 0;
    margin: 0;
  }

  *,
  *::after,
  *::before {
    border: 0;
    -webkit-box-sizing: border-box;
    box-sizing: border-box;
    vertical-align: baseline;
  }

  html {
    -webkit-scroll-behavior: smooth;
    -moz-scroll-behavior: smooth;
    -ms-scroll-behavior: smooth;
    -o-scroll-behavior: smooth;
    scroll-behavior: smooth;

    line-height: 1.15;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;

    -webkit-overflow-scrolling: touch;
    overflow-scrolling: touch;

  }

  html:has(:focus-visible) {
    scroll-behavior: auto;
  }

  html,
  body {
    overflow-x: clip;
  }

  body {
    height: unset;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    background-color: ${({ theme }) => theme.data.semantic.bg};
    font-family: ${({ theme }) => theme.data.type.fontBody};
    -moz-osx-font-smoothing: grayscale;
    -webkit-font-smoothing: antialiased;
    overflow-wrap: anywhere;
  }

  body > main {
    flex: 1;
    color: ${({ theme }) => theme.data.semantic.text};
    font-size: 100%;
    font-family: ${({ theme }) => theme.data.type.fontBody};
    -moz-osx-font-smoothing: grayscale;
    -webkit-font-smoothing: antialiased;
    font-smoothing: always;
    line-height: 1.4em;
    -webkit-hyphens: auto;
    -ms-hyphens: auto;
    hyphens: auto;
    position: relative;
  }

  :root[data-theme="dark"] body {
    background-color: ${semanticDark.bg};
    color: ${semanticDark.text};
  }

  :root[data-theme="dark"] {
    color-scheme: dark;

    ${materiaDeclarations(materiaDark)}
    --e-ink-blend: screen;
    --e-plate-blend: normal;
    --e-light: none;
    --e-dark: block;
  }

  body::-webkit-scrollbar {
    width: 0px;
  }

  body::-webkit-scrollbar-track {
    background: transparent;
  }

  body::-webkit-scrollbar-thumb {
    background-color: ${({ theme }) => theme.data.semantic.borderStrong};
    border-radius: ${({ theme }) => theme.data.radius.md};
    border: 1px solid ${({ theme }) => theme.data.semantic.borderStrong};
  }

  a {
    color: inherit;
    display: block;
    font-size: inherit;
    text-decoration: none;
  }

  p a {
    display: inline;
  }

  h1, h2, h3, h4, h5, h6, p, span, a, strong, blockquote, i, b, u, em {
    font-size: 1em;
    font-weight: inherit;
    font-style: inherit;
    text-decoration: none;
    color: inherit;
  }

  blockquote:before, blockquote:after, q:before, q:after {
    content: "";
    content: none;
  }

  ::-moz-selection {
    background-color: ${({ theme }) => theme.data.semantic.brand};
    color: ${({ theme }) => theme.data.semantic.onBrand};
  }
  ::selection {
    background-color: ${({ theme }) => theme.data.semantic.brand};
    color: ${({ theme }) => theme.data.semantic.onBrand};
  }

  :where(section[id], h3[id]) {
    scroll-margin-top: calc(var(--nav-height) + var(--nav-gap));
  }

  html {
    scroll-padding-top: calc(var(--nav-height) + var(--nav-gap));
  }

  :where(a, button, input, textarea, select, [tabindex]):focus-visible {
    outline: ${({ theme }) => theme.data.focusRing.width}
      ${({ theme }) => theme.data.focusRing.style}
      ${({ theme }) => theme.data.semantic.focus};
    outline-offset: ${({ theme }) => theme.data.focusRing.offset};
    box-shadow: 0 0 0 ${({ theme }) => theme.data.focusRing.offset}
      ${materia.inverse};
  }

  @media (prefers-reduced-motion: reduce) {
    html {
      scroll-behavior: auto;
    }

    *,
    *::before,
    *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.001ms !important;
    }
  }

  ol, ul, menu {
    list-style: none;
  }

  form, input, textarea, select, button, label {
    font-family: inherit;
    font-size: inherit;
    -webkit-hyphens: auto;
    -ms-hyphens: auto;
    hyphens: auto;
    background-color: transparent;
    color: inherit;
    display: block;
    -webkit-appearance: none;
    -moz-appearance: none;
    appearance: none;
  }

  table, tr, td {
    border-collapse: collapse;
    border-spacing: 0;
  }

  svg {
    width: 100%;
    display: block;
  }

  img, picture, video, iframe, figure {
    max-width: 100%;
    width: 100%;
    display: block;
    -o-object-fit: cover;
    object-fit: cover;
    -o-object-position: center center;
    object-position: center center;
  }

  meter {
    -webkit-appearance: revert;
    appearance: revert;
  }

  ::placeholder {
    color: ${({ theme }) => theme.data.semantic.textMuted};
  }

  :where([hidden]) {
    display: none;
  }

  :where([contenteditable]:not([contenteditable="false"])) {
    -moz-user-modify: read-write;
    overflow-wrap: break-word;
    -webkit-line-break: after-white-space;
    -webkit-user-select: auto;
    -webkit-user-modify: read-write;
  }

  :where([draggable="true"]) {
    -webkit-user-drag: element;
  }

`;
