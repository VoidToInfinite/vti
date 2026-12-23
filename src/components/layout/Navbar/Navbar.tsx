"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { BrandName } from "@/components/layout/Brand/BrandName";
import { LanguageSelector } from "@/components/layout/LanguageSelector/LanguageSelector";
import { ThemeToggle } from "@/components/layout/ThemeToggle/ThemeToggle";
import { forcedColorsButtonShape } from "@/components/ui/Button/Button";
import { Logo } from "@/components/ui/Logo/Logo";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden/VisuallyHidden";
import {
  navBarMoreGroupsFor,
  navBarSectionsFor,
  navBarWideSectionsFor,
  navLocale,
  type NavGroup,
  type NavItem,
} from "@/config/navigation";
import { routePath } from "@/config/site";
import { useActiveSectionKey } from "@/hooks/useActiveSection";
import { OVERLAY, PRESS } from "@/motion/vocabulary";
import { materia } from "@/theme/tokens/materia";
import { NavSheet, NavSheetTrigger, useNavSheet } from "./NavSheet";
import { focusNavAnchorTarget } from "./navAnchorFocus";
import { NAVBAR_CONTAINER, NAVBAR_WIDE_QUERY } from "./navbarContainer";
import { wide } from "@/theme/tokens/grid";

/**
 * Barra flotante de cristal, igual arriba del todo que a media página. Sin
 * JavaScript vuelve al flujo, pero sigue posicionada: con `static` el cristal
 * (`ScSurface`) se mediría contra la ventana y taparía la primera pantalla.
 */
const ScHeader = styled.header`
  position: fixed;
  top: calc(
    ${({ theme }) => theme.data.space[2]} + env(safe-area-inset-top, 0px)
  );
  right: calc(
    ${({ theme }) => theme.data.space[2]} + env(safe-area-inset-right, 0px)
  );
  left: calc(
    ${({ theme }) => theme.data.space[2]} + env(safe-area-inset-left, 0px)
  );
  z-index: ${({ theme }) => theme.data.zIndex.stickyNav};

  ${wide} {
    top: var(--nav-gap);
    right: calc(64 * var(--s));
    left: calc(64 * var(--s));
  }

  @media (scripting: none) {
    position: relative;
    inset: auto;
  }
`;

/**
 * El desenfoque vive en una capa propia: un ancestro con `backdrop-filter`
 * anularía el de los paneles que cuelgan de la barra.
 */
const ScSurface = styled.div`
  position: absolute;
  inset: 0;
  border: ${({ theme }) => theme.data.glass.border};
  border-radius: calc(var(--nav-height) / 2);
  background: ${materia.solid};
  box-shadow: ${({ theme }) => theme.data.elevation[2]};
  pointer-events: none;

  @supports (
    (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))
  ) {
    background: ${materia.glass};
    -webkit-backdrop-filter: ${({ theme }) => theme.data.glass.blur};
    backdrop-filter: ${({ theme }) => theme.data.glass.blur};

    @media (prefers-reduced-transparency: reduce) {
      background: color-mix(in oklch, ${materia.solid} 88%, transparent);
    }
  }
`;

const ScNav = styled.nav`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.data.space[2]}
    ${({ theme }) => theme.data.space[4]};
  container-type: inline-size;
  container-name: ${NAVBAR_CONTAINER};
  min-height: var(--nav-height);
  padding-inline: ${({ theme }) => theme.data.inlineSpace[4]}
    ${({ theme }) => theme.data.inlineSpace[3]};

  ${wide} {
    padding-inline-start: calc(32 * var(--s));
  }
`;

/*
 * BUG REAL encontrado al verificar el arreglo de tamano del Logo, no
 * hipotetico: color: theme.semantic.text es OBLIGATORIO aqui, no cosmetico.
 *
 * Logo.tsx pinta con `fill: currentColor` y no fija su propio `color` --
 * depende de heredarlo por CSS puro del ancestro mas cercano que lo declare.
 * Sin esta linea, ese ancestro era `body` (via GlobalStyles, `a { color:
 * inherit }` en cascada), y `body` resuelve su color contra el ThemeProvider
 * AMBIENTAL (raiz de la pagina), no contra `barTheme` (el tema oscuro que
 * este componente fuerza mientras la barra es transparente, ver el comentario
 * de barTheme mas abajo).
 *
 * Los dos temas coinciden salvo en UNA combinacion: tema ambiental CLARO +
 * barra sin scroll. Ahi `body` resuelve a oklch(0.32 0 286) (texto oscuro del
 * tema claro) mientras barTheme fuerza oscuro (blanco): el icono heredaba el
 * color equivocado y se leia casi invisible sobre el ojo negro del hero.
 * Verificado en navegador real, reproducido y confirmado con las cuatro
 * combinaciones tema x scroll.
 *
 * BrandName (el span de al lado) NO tenia este problema porque su propio
 * componente redeclara `color: theme.semantic.text` leyendo el contexto de
 * ESTE ThemeProvider -- un arreglo local a BrandName, no sistemico: cualquier
 * otro hijo que dependiera de currentColor (Logo, y cualquiera que se anada
 * despues) seguia expuesto. Fijar el color aqui, en el contenedor, cierra el
 * problema para todos los descendientes a la vez.
 *
 * `min-height: 44px` (auditoria premium 2026-08-08): en movil la marca es el
 * UNICO enlace de navegacion visible -- `ScNavLinks` solo pasa a flex desde
 * `md` (ver mas abajo) --, y medía 26px de alto (line-height del logo/nombre
 * sin ningun suelo propio), por debajo del área táctil mínima AA de 44px.
 * Mismo precedente literal que `ScNavTrigger` (más abajo) y
 * `ScLanguageButton` (`LanguageSelector.tsx`). `inline-flex` +
 * `align-items: center` ya centran el contenido: min-height solo agranda la
 * caja de clic, no cambia el aspecto visual del logo ni del nombre.
 */
/*
 * `min-width: 0` + recorte del rotulo: la marca CEDE espacio antes que los
 * controles (critica externa #13, verificacion de la ola I).
 *
 * El defecto que cierra, medido en navegador a 390x844 con la raiz del
 * documento en 32px (el 200 % de la preferencia del usuario, que este sitio
 * hereda porque no declara `font-size` en `html`): la fila del navbar es un
 * flex con `space-between`, y sus items no encogen por debajo de su
 * contenido -- `min-width: auto` es el valor inicial de un item flex. Con
 * todo escalando en `rem` a la vez (gap, padding lateral y el 1.15rem de
 * esta marca), la fila medía mas que el viewport y el grupo de la derecha
 * salia fuera: la hamburguesa quedaba en `left: 434` sobre 390px de ancho,
 * ENTERAMENTE fuera de pantalla y no alcanzable (`document.elementFromPoint`
 * sobre su centro devolvia null). A 200 % de fuente no habia forma de abrir
 * el menu de navegacion.
 *
 * Por que ceder aqui y no en los controles: la marca es texto y puede ocupar
 * dos lineas sin perder una letra; la hamburguesa, el conmutador de tema y el
 * selector de idioma son dianas de 44px que WCAG 2.5.8 no deja encoger y que
 * ademas son la unica via de navegacion en movil.
 *
 * EL ROTULO CEDE ENVOLVIENDO, NO RECORTANDOSE (critica externa #19,
 * 2026-09-04), y esto CORRIGE lo que este mismo docblock afirmaba hasta hoy.
 * Decia que la marca "degrada legiblemente con puntos suspensivos" y que
 * "entre recortar un rotulo y perder el menu, se recorta el rotulo". La
 * segunda mitad sigue siendo el reparto correcto; la primera era falsa, y se
 * midio en Chrome real sobre el build de produccion con la raiz a 32px
 * (`Page.setFontSizes`) a 320 px de ancho:
 *
 *   - el rotulo (`ScBrandName`, `BrandName.tsx`) es un `display: inline-flex`,
 *     y `text-overflow: ellipsis` NO se aplica a un contenedor flex: solo
 *     actua sobre contenido en linea que se desborda de un bloque. Los dos
 *     `span` de la marca son items flex, asi que no habia puntos suspensivos
 *     que ver en ninguna parte;
 *   - lo que hacia el `overflow: hidden` de aqui era cortar el texto a media
 *     letra, sin ninguna senal de que faltara algo: caja de 160 px con 238 px
 *     de contenido -- «ToInfinite» empezaba en x=188 sobre 320 px de viewport
 *     y terminaba en 349,72, es decir 78 px de tinta recortados y 29,72 px
 *     fuera del viewport, ninguno de los dos alcanzable (`overflow-x: clip`
 *     global, ver `GlobalStyles`). Eso es perdida de contenido al 200 % de
 *     tamano de texto: WCAG 1.4.4.
 *
 * La valvula pasa a ser la envoltura: `flex-wrap: wrap` en el rotulo (su
 * propio fichero) deja que «Void» y «ToInfinite» caigan a dos lineas cuando
 * dejan de caber en una. La fila que las contiene ya sabe crecer -- `ScNav`
 * declara `flex-wrap: wrap; height: auto; min-height: var(--nav-height)` en su
 * regla base desde la ola O+P --, asi que la barra se hace mas alta en vez de
 * comerse el nombre. `min-width: 0` se queda: es lo que permite que la marca
 * sea la que cede, y sin el la fila volveria a empujar los controles fuera.
 *
 * El logotipo (`flex: none` en su propio bloque) no cambia de tamano: lo que
 * envuelve es el texto de al lado.
 */
/*
 * Prosa del CSS de ScBrandLink, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «font-size: ${({ theme }) => theme.data.type.scale.wordmark.size};»:
 *   Solo el TAMAÑO del peldaño wordmark (crítica externa #15, 2026-09-02): el
 *   1.15rem estaba escrito byte a byte aquí y en LegalHeader.tsx. El peso y el
 *   tracking los pone el propio rótulo (BrandName), no este enlace.
 */
const ScBrandLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.data.space[2]};
  min-height: 44px;
  font-size: ${({ theme }) => theme.data.type.scale.wordmark.size};
  color: ${({ theme }) => theme.data.semantic.text};
  min-width: 0;
`;

/* `flex: none`: el grupo de controles NUNCA cede espacio (ver el docblock de
   `ScBrandLink`). Son dianas de 44px y la unica navegacion en movil. */
const ScActions = styled.div`
  display: flex;
  align-items: center;
  flex: none;
  gap: ${({ theme }) => theme.data.space[3]};
`;

/*
 * Hueco del selector de idioma EN LA BARRA. Existe desde la hoja de
 * navegación móvil (Task 10): bajo `md` el idioma no cabe en la barra --
 * medido en la spec del vault, 337 px de contenido intrínseco en 343 px
 * disponibles a 375 px, sin espacio para el disparador de 44x44 -- y se muda
 * dentro de la hoja, que renderiza su propia copia de `LanguageSelector`
 * (ver el docblock de `NavSheet.tsx`, que explica por qué son dos copias con
 * visibilidad excluyente por CSS y no un movimiento por JavaScript).
 *
 * Mobile-first, como el resto de la spec: la regla base es la MÓVIL
 * (`display: none`, el idioma vive en la hoja) y se corrige hacia arriba con
 * `min-width`. Desde `md` vuelve a la barra y el conjunto queda EXACTAMENTE
 * como estaba antes de esta tarea: un contenedor flexible cuyo tamaño
 * intrínseco es el de su contenido, así que ni el hueco de `ScActions` ni la
 * posición de nada cambian un píxel en escritorio.
 */
/*
 * Prosa del CSS de ScBarLanguage, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «@media (scripting: none) {»:
 *   SIN JAVASCRIPT EL IDIOMA VUELVE A LA BARRA TAMBIÉN EN MÓVIL (crítica
 *   externa #17, P1 del evaluador Nielsen, 2026-09-03).
 *
 *   La copia móvil del selector vive DENTRO de la hoja (ver el docblock de
 *   NavSheet.tsx), y la hoja no abre nunca sin JavaScript: la consecuencia
 *   medida es que bajo 768 px las DOS copias quedaban a 0x0 y el visitante se
 *   quedaba sin forma de cambiar de idioma. Aquí no hay nada que dependa de
 *   JavaScript --LanguageSelector pinta dos <a href> a / y /en desde
 *   la crítica #10 (ver su docblock)--, así que la copia de la barra puede
 *   encenderse tal cual.
 *
 *   NO DUPLICA EL CONTROL, y esto había que comprobarlo antes de encenderlo:
 *   sin JavaScript la hoja se queda para siempre en visibility: hidden +
 *   inert (los dos ya horneados en el HTML exportado, que se genera con
 *   isOpen === false), y cualquiera de los dos basta para sacar su copia del
 *   árbol de accesibilidad y del orden de tabulación. Sigue habiendo
 *   exactamente UNA copia anunciable, igual que en el reparto por md -- la
 *   diferencia es que allí la excluyente es display: none y aquí es el
 *   estado cerrado del que la hoja ya no puede salir.
 *
 *   Va después del bloque de md y declara los mismos valores, así que en
 *   escritorio sin JavaScript no cambia un píxel.
 */
const ScBarLanguage = styled.div`
  display: none;

  @media ${({ theme }) => theme.data.breakPoint.md} {
    display: inline-flex;
    align-items: center;
  }

  @media (scripting: none) {
    display: inline-flex;
    align-items: center;
  }
`;

/*
 * El bloque de navegación de la barra: desde la decisión D2 (2026-09-02,
 * crítica #14) son los CUATRO destinos de sección como enlaces visibles
 * (`ScNavSectionLink`) más UN disclosure («Más», `NavMoreMenu`) que agrupa el
 * resto. Hasta esa fecha eran cuatro disparadores desplegables y ni un enlace
 * visible; antes de la tarea W4, cuatro enlaces planos sin ningún desplegable.
 *
 * SOLO >= md CON JAVASCRIPT (mockup: barra angosta en breakpoints menores).
 * Bajo `md` la navegación NO desaparece desde Task 10: los MISMOS
 * `NAV_GROUPS` se entregan en la hoja de navegación móvil (`NavSheet.tsx`),
 * que es la otra cara de este bloque -- una sola fuente de verdad de destinos,
 * dos presentaciones excluyentes por CSS. SIN JavaScript esa otra cara no
 * existe (la hoja no abre nunca), así que desde la crítica externa #17 este
 * bloque también se enciende bajo `md`: ver el bloque `@media (scripting:
 * none)` del final, que es donde vive esa excepción y su medición. `<div>`, no
 * un segundo `<nav>`: `ScNav` ya es el elemento `nav` de la barra, y anidar un
 * landmark de navegación dentro de otro sería un `nav` redundante para
 * lectores de pantalla.
 *
 * EL BREAKPOINT NO SE MUEVE CON D2, y es una decisión medida, no inercia. La
 * pregunta que había que responder es si la composición nueva cabe donde cabía
 * la vieja; la respuesta se calcula sobre el ancho de texto, que es lo único
 * que cambia. En castellano la fila pasa de cuatro rótulos de grupo con
 * galón («En el sitio», «Descubre», «Recursos», «Comunidad» = 36 caracteres +
 * 4 chevrones) a cuatro destinos más «Más» (39 caracteres + 1 chevrón): tres
 * caracteres más (~21px a 14px de cuerpo) contra tres chevrones menos (~41px,
 * contando el galón de 0.6rem y su `gap` de `space[1]`), con un `gap` de fila
 * más (`space[5]`, 24px) por el ítem extra. Neto: unos pocos píxeles, en el
 * mismo orden de magnitud que hoy. En inglés la fila nueva es más ESTRECHA
 * («Story/Journey/Features/Contact/More» = 31 caracteres frente a los 33 de
 * los cuatro rótulos de grupo). Es decir: D2 no acerca ni aleja el punto en
 * que la barra se queda sin sitio, así que moverlo sería cambiar el
 * comportamiento de las tablets por una razón que este cambio no aporta.
 *
 * Y QUÉ PASA SI AUN ASÍ NO CABE en el extremo estrecho de la ventana
 * (768-1024px, no en 1024-1280, donde sobran ~200px por el mismo cálculo): la
 * válvula ya existe y está declarada -- `ScBrandLink` tiene `min-width: 0` +
 * `text-overflow: ellipsis` y `ScActions` tiene `flex: none`, así que lo que
 * cede es el rótulo de la marca y nunca los controles (ver el docblock de
 * `ScBrandLink`, que documenta ese reparto con la medición de la ola I a
 * 200% de tamaño de fuente). Este bloque NO declara `min-width: 0`: sus
 * enlaces no deben encogerse ni recortarse, porque un destino de navegación
 * con puntos suspensivos deja de nombrar su destino.
 *
 * Las dos cifras de arriba son ARITMÉTICA sobre anchos de carácter, no una
 * medición en navegador: jsdom no hace layout, así que ningún test de este
 * repo puede observarlas (regla 44/47). Quedan declaradas para que el
 * integrador las confirme a 768, 1024 y 1280px.
 *
 * Oculto por `display: none` bajo `md` (no desmontado): igual que el resto
 * del navbar, no cambia el orden de tabulación de forma condicional al
 * viewport.
 *
 * ## SIN JAVASCRIPT: SE OCULTA EL DISCLOSURE, NO EL BLOQUE (crítica externa
 * #11, hallazgo A, P1 -- y su corrección por D2)
 *
 * El hallazgo original, medido con `javaScriptEnabled: false` real: los cuatro
 * disparadores se seguían pintando con su galón, y al pulsarlos `aria-expanded`
 * no se movía de `"false"`, no se abría nada y nada lo explicaba. La apertura
 * es estado de React (`moreOpen`, y de ahí el `data-open`/`inert` de
 * `ScNavPanel`): sin JavaScript ese estado no cambia nunca, el panel se queda
 * para siempre en `visibility: hidden` + `inert` (los dos ya horneados en el
 * HTML exportado, que se genera con `isOpen === false`) y el disparador es una
 * promesa que no se puede cumplir. Mismo criterio y mismo precedente que
 * `ScSheetTriggerSlot` (`NavSheet.tsx`), `ScThemeToggleSlot`
 * (`ThemeToggle.tsx`) y `ScLanguageSelector` (`LanguageSelector.tsx`).
 *
 * EL GUARD BAJA A `ScNavGroup` CON D2, y el propio docblock anterior lo dejó
 * escrito: "si algún día este bloque gana un enlace PLANO (que sin JavaScript
 * sí funcionaría), el guard baja a `ScNavGroup` y este comentario deja de ser
 * cierto". Ese día es hoy: los cuatro destinos de sección son `<a href>`
 * planos que navegan perfectamente sin JavaScript, así que dejar el guard
 * sobre el contenedor los borraría junto con el disparador y regalaría la
 * navegación de escritorio a cambio de nada. Lo que se oculta sin JavaScript
 * es exactamente lo que no funciona sin él: el disclosure.
 *
 * NO DEJA A NADIE SIN SALIDA, que es lo que decide el caso: `Footer.tsx`
 * recorre el MISMO `NAV_GROUPS` y pinta cada destino como un `<a href>` plano,
 * siempre presente en el HTML exportado y sin ninguna capa que abrir. Los tres
 * grupos que se ocultan aquí (Descubre, Recursos, Comunidad) siguen enteros
 * en el pie.
 *
 * NO DEJA HUECO, verificado en fuente: `ScNavGroup` con `display: none` no es
 * ítem de flex, así que ni ocupa ni aporta `gap` -- la fila queda con los
 * cuatro enlaces y nada más, sin un ítem de anchura cero colgando al final.
 */
/*
 * Prosa del CSS de ScNavLinks, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «@media (scripting: none) {»:
 *   SIN JAVASCRIPT LOS DESTINOS DE SECCIÓN SE VEN TAMBIÉN EN MÓVIL (crítica
 *   externa #17, P1 del evaluador Nielsen, 2026-09-03).
 *
 *   EL DEFECTO, reproducido con javaScriptEnabled: false real antes de
 *   tocar nada (Chrome, build de producción servido, 390x844, tema claro): de
 *   los 18 controles del header, DIECISIETE median 0x0 y solo sobrevivía el
 *   logotipo. La página mide 10.201 px a ese ancho, así que un visitante móvil
 *   sin JavaScript no tenía un solo enlace de navegación hasta el pie. A 1440
 *   la misma medición daba 11 controles a 0x0 y siete vivos --marca, los
 *   cuatro destinos y los dos idiomas--, es decir: la degradación suave ya
 *   existía en escritorio y se caía entera al bajar de 768 px.
 *
 *   LA CAUSA NO ERA TÉCNICA, ERA HEREDADA. La regla base display: none de
 *   este bloque se escribió cuando el contenido eran cuatro DISPARADORES de
 *   desplegable (estado de React) y la hoja móvil era su única alternativa.
 *   Desde la decisión D2 (2026-09-02, crítica #14) los cuatro destinos son
 *   <a href> a anclas ABSOLUTAS (/#story, /en#story) que navegan
 *   perfectamente sin JavaScript: ocultarlos en móvil dejó de ser una
 *   necesidad y pasó a ser inercia. Lo que sí sigue exigiendo JavaScript --el
 *   disclosure «Más»-- ya se retira por su cuenta en ScNavGroup, así que
 *   este bloque puede encenderse entero sin arrastrar ninguna promesa muerta.
 *
 *   flex-wrap: wrap y no una fila fija: a 390 px los cuatro rótulos
 *   castellanos ocupan unos 306 px de los 342 disponibles, así que caben --
 *   pero en un teléfono más estrecho, con el idioma en inglés más largo o a
 *   200 % de tamaño de fuente, dejan de caber, y una fila que desborda no es
 *   mejor que una fila oculta. ScNav aporta la otra mitad (envolver y
 *   crecer, ver su propio bloque de scripting: none).
 *
 *   CON JAVASCRIPT NO CAMBIA NADA, y el orden de los bloques es lo que lo
 *   garantiza: este va DESPUÉS del de md y declara los mismos valores
 *   (display: flex, align-items: center, el mismo gap), así que en
 *   escritorio sin JavaScript la fila queda byte a byte como estaba salvo por
 *   el flex-wrap, que no cambia nada mientras el contenido quepa. Con
 *   JavaScript el bloque entero no se evalúa.
 */
const ScNavLinks = styled.div`
  display: none;

  @media ${({ theme }) => theme.data.breakPoint.md} {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.data.space[3]};

    @container ${NAVBAR_WIDE_QUERY} {
      gap: ${({ theme }) => theme.data.space[5]};
    }
  }

  @media (scripting: none) {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.data.space[5]};
  }
`;

/*
 * Prosa del CSS de ScNavLink, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «touch-action: manipulation;»:
 *   Task 13, punto 2 del brief: elimina el retardo de doble-tap.
 *   ScNavPanelLink (más abajo, styled(ScNavLink)) lo hereda por
 *   composición, sin declarar nada propio -- mismo criterio que ya
 *   documenta el :active de este mismo componente.
 */
const ScNavLink = styled.a`
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  font-weight: 500;
  color: ${({ theme }) => theme.data.semantic.text};
  touch-action: manipulation;
  transition:
    color ${({ theme }) => theme.data.motion.duration.fast}
      ${({ theme }) => theme.data.motion.easing.standard},
    transform ${PRESS.durationMs}ms ${PRESS.easing};

  &:hover,
  &:focus-visible {
    color: ${({ theme }) => theme.data.semantic.brandText};
  }

  &:active {
    transform: scale(${PRESS.activeScale});
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:active {
      transform: none;
    }
  }
`;

/*
 * Prosa del CSS de ScNavSectionLink, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «text-underline-offset: 0.2em;»:
 *   Sin comillas invertidas dentro del template: regla 23 de RULES.md, ya ha
 *   roto el build tres veces.
 *
 * Sobre «&[data-wide-only] {»:
 *   EL DESTINO QUE SOLO CABE EN LA BARRA ANCHA (crítica externa #18, hallazgo
 *   O-4; medición completa en el docblock de la partición, navigation.ts).
 *   Sin comillas invertidas dentro del template: regla 23 de RULES.md.
 *
 *   El atributo lo pone Navbar() a los items que devuelve
 *   navBarWideSectionsFor -- derivados del modelo, no de una lista tecleada
 *   --, y lo que decide aquí es SOLO desde qué ancho se pinta. La regla base
 *   es la estrecha (display: none, el destino vive tras «Más», que es lo que
 *   ocurre hoy en toda la franja md..lg) y se corrige hacia arriba,
 *   mobile-first como el resto del fichero.
 *
 *   LA CONSULTA ES DE CONTENEDOR, NO DE VENTANA, y no es un capricho: mide el
 *   ancho de la barra Y responde al tamaño de fuente del usuario, de modo que
 *   este enlace se retira solo cuando el texto crece (a 200 % de fuente la
 *   fila no tiene sitio para él a ningún ancho hasta 1440 px, medido). El
 *   porqué completo, con la tabla, vive en navbarContainer.ts.
 *
 *   inline-flex, no flex ni initial: repite EXACTAMENTE el valor que declara
 *   la regla base de este mismo componente unas líneas más arriba, que es lo
 *   que le da su suelo táctil de 44px junto a align-items: center. Un
 *   display: revert habría devuelto el inline del ancla y encogido la caja de
 *   clic a la altura del texto.
 *
 *   62em (992 px con la raíz por defecto, o sea lg) NO es una cifra elegida a
 *   ojo: a 900 px la fila tiene 146 px
 *   de holgura total y este enlace pide 156 (132 de tinta más los 24 del gap
 *   de la fila), así que el déficit se lo comería el rótulo de la marca --
 *   que a 768 px ya se recorta hoy sin este enlace. A 992 px la holgura es
 *   238 px y sobran 82.
 */
const ScNavSectionLink = styled(ScNavLink)`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-underline-offset: 0.2em;

  &[aria-current="location"] {
    text-decoration: underline;
  }

  &[data-wide-only] {
    display: none;

    @container ${NAVBAR_WIDE_QUERY} {
      display: inline-flex;
    }

    @media (scripting: none) {
      display: inline-flex;
    }
  }
`;

/*
 * Un grupo del menú desplegable: envoltorio con `position: relative` que
 * ancla su panel (`ScNavPanel`, `position: absolute; top: 100%`) al
 * disparador que lo abre. Es además el nodo donde `NavMoreMenu` escucha
 * `onKeyDown` (Escape, regla 3) y `onBlur` (foco que sale del grupo, regla
 * 5): React hace burbujear los dos eventos desde cualquier descendiente
 * -- el propio disparador o un enlace del panel --, así que se capturan
 * una sola vez aquí, nunca por separado en cada uno de los dos.
 */
/*
 * Prosa del CSS de ScNavGroup, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «@media (scripting: none) {»:
 *   Sin JavaScript el desplegable no abre nunca y el pie ya expone la
 *   navegación completa: ver la sección "SIN JAVASCRIPT" del docblock de
 *   ScNavLinks, que explica por qué el guard vive aquí desde la decisión D2 y
 *   no sobre el contenedor -- los cuatro enlaces de sección que lo acompañan
 *   SÍ funcionan sin JavaScript y no se pueden ocultar con él.
 */
const ScNavGroup = styled.div`
  position: relative;

  @media (scripting: none) {
    display: none;
  }
`;

/* transform se añade a esta lista (Task 9, vocabulary.PRESS), mismo
   criterio que ScNavLink arriba: el hover solo cambia color, sin nada que
   guardar tras PRESS.hoverGuard. */
/*
 * SEÑAL DE SECCIÓN ACTUAL CON EL PANEL PLEGADO (`data-current`).
 *
 * Existió como prop `$current` (2026-08-20, ola post-crítica #13), se retiró
 * con la decisión D2 del dueño (2026-09-02, crítica #14) y vuelve aquí el
 * 2026-09-03 (crítica externa #17, P1 del verificador de navegador) porque el
 * argumento que la retiró era FALSO Y MEDIBLE COMO FALSO. Aquel docblock
 * afirmaba que «Más» agrupa `discover`/`resources`/`community` y que ninguno
 * de sus items es `kind: "section"`, así que la marca no podría encenderse
 * nunca. Pero `navigation.ts` declara `{ key: "about", href: "/#about",
 * kind: "section" }` dentro del grupo PARTIDO, y `navBarMoreGroupsFor` deja
 * aquí justamente el resto de esa partición -- su propio docblock lo dice:
 * «el grupo partido DESAPARECE si se queda sin items (hoy no ocurre: about
 * vive ahí)».
 *
 * El efecto medido de esa contradicción (Chrome real, 1440x900,
 * `reducedMotion: reduce`, tema fijado en `localStorage` antes de cargar, 3,5 s
 * de asentamiento, build de producción Y servidor de desarrollo, los dos
 * temas): con `#about` como sección activa el ÚNICO
 * `aria-current="location"` del documento cuelga de un enlace de 169x23 con
 * `visibility: hidden` dentro del panel plegado, y el disparador visible
 * computa exactamente lo mismo que cuando la activa es Story
 * (`color` `oklch(0.5 0 286)` en claro / `oklch(0.86 0.004 286)` en oscuro,
 * `font-weight: 500`, `text-decoration-line: none`). Es decir: la barra no
 * marcaba NADA para una de las cinco secciones de la home.
 *
 * Lo que se restaura es la mitad VISIBLE, y solo eso: el mismo tratamiento
 * que `ScNavSectionLink` da a la suya (`text-decoration: underline` +
 * `text-underline-offset: 0.2em`, ni una declaración más), porque las dos
 * responden a la misma pregunta del lector y no deben hablar dos idiomas. No
 * hay doble marca posible: si la sección activa vive en un enlace visible de
 * la píldora, no vive detrás de este disparador.
 *
 * SE PINTA DESDE `data-current`, NO DESDE UNA PROP transitoria, por el mismo
 * motivo que `ScNavSectionLink` se pinta desde `aria-current`: el estado queda
 * en el DOM, se puede aseverar desde un test sin inspeccionar hojas de estilo
 * y no hay un segundo estado que mantener sincronizado. El atributo lo decide
 * `NavMoreMenu` recorriendo sus grupos por `kind === "section"` (dato, no
 * lista escrita a mano), así que sigue siendo correcto el día que la
 * partición de `NAV_GROUPS` cambie.
 *
 * LO QUE SIGUE PENDIENTE, y no se resuelve aquí: el panel plegado es `inert`,
 * así que ese `aria-current` tampoco llega al árbol de accesibilidad -- un
 * usuario de lector de pantalla sigue sin oír «estás en Qué es
 * VoidToInfinite». Cerrarlo exige o bien un texto oculto nuevo en el
 * disparador (cadena de i18n en los dos idiomas, y el nombre accesible pasa a
 * depender de la sección leída), o bien sacar `about` a la píldora como quinto
 * enlace visible. Las dos son decisiones del dueño sobre la barra, no algo
 * que se resuelva en silencio desde este bloque de CSS.
 */
const ScNavTrigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.data.space[1]};
  min-height: 44px;
  padding: 0;
  background: none;
  border: none;
  font-family: inherit;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  font-weight: 500;
  color: ${({ theme }) => theme.data.semantic.text};
  cursor: pointer;
  touch-action: manipulation;
  transition:
    color ${({ theme }) => theme.data.motion.duration.fast}
      ${({ theme }) => theme.data.motion.easing.standard},
    transform ${PRESS.durationMs}ms ${PRESS.easing};

  &:hover,
  &:focus-visible {
    color: ${({ theme }) => theme.data.semantic.brandText};
  }

  &[data-current="true"],
  &[data-current="wide"] {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  @container ${NAVBAR_WIDE_QUERY} {
    &[data-current="wide"] {
      text-decoration: none;
    }
  }

  &:active {
    transform: scale(${PRESS.activeScale});
  }

  ${forcedColorsButtonShape}

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:active {
      transform: none;
    }
  }
`;

const ScChevron = styled.svg<{ $open: boolean }>`
  width: 0.6rem;
  height: auto;
  flex: none;
  transform: rotate(${({ $open }) => ($open ? "180deg" : "0deg")});
  transition: transform ${({ theme }) => theme.data.motion.duration.fast}
    ${({ theme }) => theme.data.motion.easing.standard};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

/*
 * ANCLADO A LA DERECHA DESDE LA DECISIÓN D2 (2026-09-02), antes a la
 * izquierda. No es cosmético: con cuatro disparadores repartidos por la fila,
 * `left: 0` hacía que cada panel creciera hacia la derecha desde SU
 * disparador, y el más a la derecha («Comunidad») era el único que se acercaba
 * al filo. Ahora queda UN solo disclosure, y es el ÚLTIMO elemento del bloque
 * de enlaces: es decir, el más cercano al grupo de acciones (idioma + tema) y
 * al borde de la píldora. Con `left: 0` un panel de `min-width: 12rem` --
 * ahora además con tres grupos rotulados dentro, así que más ancho que antes
 * -- crecería justo hacia ese borde. `right: 0` lo hace crecer hacia el
 * interior de la barra, donde el espacio libre está por construcción.
 *
 * `transform-origin` acompaña al anclaje (`top right`, antes `top left`): el
 * encogimiento de `scale` tiene que anclarse en la esquina de la que el panel
 * cuelga, o al cerrarse el panel "flotaría" hacia el centro de su propia caja
 * en vez de replegarse contra su disparador.
 *
 * `padding`: término INLINE en `inlineSpace` (ver su docblock en
 * `tokens/space.ts`), el de BLOQUE en `space`: mismo panel con la raíz por
 * defecto.
 */
const ScNavPanel = styled.div`
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: ${({ theme }) => theme.data.space[2]};
  min-width: 12rem;
  padding: ${({ theme }) => theme.data.space[2]}
    ${({ theme }) => theme.data.inlineSpace[2]};
  border-radius: ${({ theme }) => theme.data.radius.lg};
  border: ${({ theme }) => theme.data.glass.border};
  background: ${materia.solid};
  box-shadow: ${({ theme }) => theme.data.elevation[2]};
  z-index: ${({ theme }) => theme.data.zIndex.dropdown};

  transform-origin: top right;
  visibility: hidden;
  opacity: 0;
  transform: translateY(-4px) scale(${OVERLAY.closedScale});
  pointer-events: none;
  transition:
    opacity ${OVERLAY.closeMs}ms ${PRESS.easing},
    transform ${OVERLAY.closeMs}ms ${PRESS.easing},
    visibility ${OVERLAY.closeMs}ms ${PRESS.easing};

  &[data-open="true"] {
    visibility: visible;
    opacity: 1;
    transform: translateY(0) scale(1);
    pointer-events: auto;
    transition:
      opacity ${OVERLAY.openMs}ms ${PRESS.easing},
      transform ${OVERLAY.openMs}ms ${PRESS.easing},
      visibility ${OVERLAY.openMs}ms ${PRESS.easing};
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &[data-open="true"] {
      transition: none;
    }
  }
`;

/*
 * Los tres grupos DENTRO del único panel (decisión D2): hasta esta entrega
 * cada grupo tenía su propio disparador y su propio panel, así que el rótulo
 * del grupo ERA la etiqueta del botón. Con un solo disclosure («Más») esa
 * etiqueta ya no puede nombrar tres cosas a la vez, y los rótulos bajan
 * dentro del panel -- que es exactamente lo que la hoja móvil lleva haciendo
 * desde la Task 10, y lo que la crítica #14 señala como la razón de que
 * resuelva mejor el problema en una pantalla mucho más pequeña.
 *
 * Mismo par de piezas y misma semántica que `ScSheetGroup`/`ScSheetGroupTitle`
 * (`NavSheet.tsx`) y que `ScColumnTitle` (`Footer.tsx`): el rótulo es un `<p>`
 * atado a su lista con `aria-labelledby`, NUNCA un `h*`. Convertirlo en
 * encabezado metería en el esquema del documento tres títulos que solo
 * existen dentro de un desplegable de escritorio; `aria-labelledby` es la
 * herramienta correcta para nombrar una lista, y ya hay un candado en la
 * suite que afirma que la hoja no introduce encabezados por el mismo motivo.
 */
/*
 * Prosa del CSS de ScNavPanelGroup, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «&[data-wide-only] {»:
 *   LA OTRA MITAD DEL RÉGIMEN ANCHO (crítica externa #18, hallazgo O-4).
 *
 *   Sin comillas invertidas dentro del template: regla 23 de RULES.md.
 *
 *   Desde lg la barra pinta como enlace visible el resto del grupo partido
 *   (ver el bloque data-wide-only de ScNavSectionLink), así que ya no tiene
 *   nada que aportar aquí dentro: sin esta regla, «Más» ofrecería a partir de
 *   992 px un rótulo («En el sitio») con el MISMO destino que se está leyendo
 *   a dos centímetros, en la propia barra.
 *
 *   Se oculta el GRUPO entero y no sus items uno a uno, y no es lo mismo:
 *   esconder solo los enlaces dejaría el rótulo del grupo suelto sobre una
 *   lista vacía. El atributo lo pone NavMoreMenu solo cuando TODOS los items
 *   del grupo se mudan a la barra ancha -- si algún día queda uno que no se
 *   muda, el grupo sigue aquí con él, sin que nadie tenga que acordarse.
 */
const ScNavPanelGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.data.space[1]};

  & + & {
    margin-top: ${({ theme }) => theme.data.space[3]};
  }

  &[data-wide-only] {
    @container ${NAVBAR_WIDE_QUERY} {
      display: none;
    }
  }
`;

const ScNavPanelGroupTitle = styled.p`
  margin: 0;
  padding: ${({ theme }) => theme.data.space[1]}
    ${({ theme }) => theme.data.inlineSpace[2]};
  font-size: ${({ theme }) => theme.data.type.scale.caption.size};
  font-weight: 600;
  color: ${({ theme }) => theme.data.semantic.textSubtle};
`;

const ScNavPanelList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.data.space[1]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

/* Enlaces del panel: mismo rol visual que `ScNavLink` -- reutilizado por
   composición (`styled(ScNavLink)`), no duplicado -- más la presentación
   propia de un item de menú (bloque, con su propio relleno para que toda
   la fila sea zona de clic, no solo el texto). `display: flex` (en vez del
   `block` anterior) + `gap` acomodan el punto de sección activa de más
   abajo sin desplazar el texto cuando el punto está invisible. */
/*
 * Indicador de sección activa (Tarea 1, navegación accesible). Ligado al
 * MISMO estado que decide `aria-current` más abajo -- nunca una segunda
 * fuente de verdad -- y expresado con un token de tema (`semantic.brand`),
 * no un color nuevo, tal y como pide el brief. Solo `opacity`/`transform`
 * animan (regla 18 de RULES.md): el punto nace en `opacity: 0` /
 * `scale(0.5)` y crece a `1`/`1` cuando el enlace es el activo -- no se
 * toca `color` ni `font-weight` del texto, para no competir con el cambio
 * de `color` que ya anima `:hover`/`:focus-visible` en `ScNavLink`.
 *
 * Solo los items `kind: "section"` reciben `aria-current` (ver
 * `NavMoreMenu`, más abajo), así que el `::before` de los demás items
 * (discover/resources/community) se queda siempre en `opacity: 0` -- un
 * espacio reservado invisible que además alinea el texto de todos los
 * items del panel al mismo margen izquierdo.
 *
 * `navActiveAccent(theme)`, NO `semantic.brand` a secas (fix wave A,
 * hallazgo A4, WCAG 1.4.11): `semantic.brand` medía 2.277:1 sobre la hoja y
 * 2.246:1 sobre el panel en tema claro, por debajo del 3:1 que exige un
 * indicador de estado no textual. Ver el docblock de `navActiveAccent`
 * (`NavSheet.tsx`) para las cuatro cifras completas y el porqué de la
 * resolución por rama.
 *
 * TAMAÑO `space[2]` (8px), antes `space[1]` (4px) -- crítica externa #11,
 * hallazgo A, P2. El contraste ya estaba resuelto (5.8:1 medido por el
 * evaluador, holgado sobre el 3:1 de WCAG 1.4.11) y el defecto que quedaba era
 * de TAMAÑO: 4x4 px es un indicador que hay que buscar, no uno que se ve. Es
 * el ÚNICO signo de "estás aquí" del panel -- por decisión declarada tres
 * párrafos más arriba, ni `color` ni `font-weight` del texto cambian, para no
 * competir con el `color` que ya anima `:hover`/`:focus-visible`; esa decisión
 * NO se revierte, precisamente porque doblar el punto resuelve la legibilidad
 * sin tocar el eje que ya estaba ocupado.
 *
 * `space[2]` y no otro valor: es EXACTAMENTE el diámetro que la ola anterior
 * dejó en la marca del raíl de Journey (`ScJourneyRailMark`,
 * `journey.deck.tsx`, "el punto sigue midiendo space[2] (8px)"), que es el otro
 * indicador de posición del sitio. Misma familia, mismo token, sin inventar un
 * lenguaje nuevo para el mismo trabajo. La gramática de animación no cambia:
 * sigue naciendo en `opacity: 0` / `scale(0.5)` y creciendo a `1`/`1`, así que
 * el reposo pasa de 2px a 4px de punto escalado y el activo de 4px a 8px.
 *
 * El texto no se mueve por su cuenta: el `gap` de la fila lo separa del punto,
 * así que los 4px que crece el punto desplazan el texto de TODOS los items por
 * igual (el `::before` existe siempre, invisible, en los que no son la sección
 * activa -- ver el párrafo de arriba), sin descolocar unos respecto a otros.
 */
/*
 * Prosa del CSS de ScNavPanelLink, sacada del template (regla 49 de RULES.md).
 *
 * Sobre «width: ${({ theme }) => theme.data.space[2]};»:
 *   space[2] (8px), no space[1]: ver el docblock de arriba (crítica externa
 *   #11) -- mismo diámetro que la marca del rail de Journey.
 */
const ScNavPanelLink = styled(ScNavLink)`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.data.space[2]};
  padding: ${({ theme }) => theme.data.space[1]}
    ${({ theme }) => theme.data.inlineSpace[2]};

  &::before {
    content: "";
    width: ${({ theme }) => theme.data.space[2]};
    height: ${({ theme }) => theme.data.space[2]};
    flex: none;
    border-radius: ${({ theme }) => theme.data.radius.full};
    background: ${({ theme }) => theme.data.semantic.brandText};
    opacity: 0;
    transform: scale(0.5);
    transition:
      opacity ${({ theme }) => theme.data.motion.duration.fast}
        ${({ theme }) => theme.data.motion.easing.standard},
      transform ${({ theme }) => theme.data.motion.duration.fast}
        ${({ theme }) => theme.data.motion.easing.standard};
  }

  &[aria-current="location"]::before {
    opacity: 1;
    transform: scale(1);
  }

  @media (prefers-reduced-motion: reduce) {
    &::before {
      transition: none;
    }
  }
`;

/*
 * EL ÚNICO DESPLEGABLE DE LA BARRA (decisión D2, 2026-09-02): «Más», que
 * agrupa `discover` + `resources` + `community` con sus rótulos dentro.
 *
 * Hasta esta entrega esto era `NavGroupMenu`, y `Navbar()` montaba CUATRO
 * instancias -- una por grupo de `NAV_GROUPS`, cada una con su disparador y su
 * panel. La crítica #14 midió el resultado a 1440x900: cuatro botones cuyas
 * etiquetas no nombran ningún destino, uno de ellos abriendo un panel entero
 * para revelar un solo enlace, y ni un enlace de navegación visible en la
 * barra. D2 saca los cuatro destinos de sección a la píldora (ver
 * `ScNavSectionLink`) y deja UN disclosure para el resto.
 *
 * Vive fuera de `Navbar()` por lo mismo que su antecesor: necesita su propio
 * `useId()` (disparador + panel, para que `aria-controls`/`aria-labelledby`
 * apunten a ids reales) y su propia referencia al disparador, para devolverle
 * el foco al cerrar con Escape.
 *
 * RECIBE `activeSectionKey` y lo usa en dos sitios, no en uno: el
 * `aria-current` de cada enlace del panel (dato-dirigido por
 * `kind === "section"`, más abajo) y el `data-current` del disparador, que es
 * la única marca VISIBLE cuando la sección activa vive detrás del plegado.
 * Ese segundo uso no es hipotético: el grupo partido que `navBarMoreGroupsFor`
 * deposita aquí conserva `about`, que es `kind: "section"` -- ver el docblock
 * de `ScNavTrigger` para la medición que lo demuestra y para lo que sigue
 * pendiente del dueño. Las dos resoluciones leen el MISMO `kind`, así que
 * describen cualquier partición futura de `NAV_GROUPS` en vez de la de hoy.
 */
interface NavMoreMenuProps {
  /** Los grupos que quedan detrás del disclosure (`navBarMoreGroupsFor`). */
  readonly groups: readonly NavGroup[];
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onClose: () => void;
  /** `key` de la sección actualmente visible (`useActiveSectionKey`), o
   *  `null` si ninguna lo está. Solo los items `kind: "section"` lo
   *  consumen: su `aria-current` (más abajo) y, cuando alguno de ellos es el
   *  activo, el `data-current` del disparador. */
  readonly activeSectionKey: string | null;
  /** Destinos que la barra ANCHA pinta como enlaces visibles
   *  (`navBarWideSectionsFor`) y que, por tanto, sobran de este panel desde
   *  `lg`. Llega el MISMO array memoizado que `Navbar()` ya pinta en la fila
   *  -- aquí no se vuelve a derivar nada, ni se teclea ninguna clave, ni se
   *  fabrica una lista nueva en cada render de scroll. */
  readonly wideOnlySections: readonly NavItem[];
}

function NavMoreMenu({
  groups,
  isOpen,
  onToggle,
  onClose,
  activeSectionKey,
  wideOnlySections,
}: NavMoreMenuProps): ReactElement {
  const { t } = useTranslation("common");
  const triggerId = useId();
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  /* ¿La sección que se está leyendo vive detrás de este disparador? Se
     resuelve del MISMO dato que el aria-current de cada enlace del panel
     (kind === "section"), nunca de una lista de claves escrita a mano: ver el
     docblock de ScNavTrigger. Sin memoizar a propósito -- son tres grupos con
     un puñado de items, y el propio render ya los recorre entero unas líneas
     más abajo. */
  const holdsActiveSection =
    activeSectionKey !== null &&
    groups.some((group) =>
      group.items.some(
        (item) => item.kind === "section" && item.key === activeSectionKey,
      ),
    );

  /* ¿Y esa sección es de las que la barra ANCHA se lleva fuera de aquí? El
     disparador la marca igual (por debajo de `lg` sigue estando detrás de él),
     pero con un valor distinto, para que el CSS pueda retirar la marca justo
     donde el enlace ya se ve en la fila -- ver el bloque `data-current` de
     ScNavTrigger. Derivado de la misma lista que pinta la barra, no de una
     condición sobre `about`. */
  const activeSectionIsWideOnly =
    activeSectionKey !== null &&
    wideOnlySections.some((item) => item.key === activeSectionKey);

  // Regla 3: Escape cierra el grupo (si estaba abierto) y devuelve el foco
  // a su disparador.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== "Escape" || !isOpen) return;
    onClose();
    triggerRef.current?.focus();
  }

  // Regla 5: el foco saliendo del grupo (disparador + panel) hacia un
  // elemento que no esté dentro lo cierra. `relatedTarget` es el elemento
  // que GANA el foco; si no está contenido en este grupo, se cierra.
  function handleBlur(event: FocusEvent<HTMLDivElement>): void {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    onClose();
  }

  // Regla 6: activar un enlace del panel lo cierra -- si no, el salto al
  // ancla deja un panel flotando sobre la página.
  //
  // Y, desde la crítica externa #8 (punto 3), mueve el foco al titular de
  // destino cuando ese destino es una tarjeta de Features (ver
  // `navAnchorFocus.ts`; los demás items salen por su guarda sin tocar el
  // foco). ORDEN DELIBERADO: `onClose()` primero, `focus()` después. El
  // cierre es un `setState`, así que en este instante el panel todavía no es
  // `inert` ni `visibility: hidden` -- y no importa, porque el elemento que
  // gana el foco vive FUERA del panel. Lo que sí importa es no invertirlo:
  // enfocar antes de pedir el cierre dejaría el `focus()` a merced de lo que
  // el re-render haga después.
  function handleLinkActivate(item: NavItem): void {
    onClose();
    focusNavAnchorTarget(item);
  }

  function itemLabel(item: NavItem): string {
    switch (item.kind) {
      case "section":
        return t(`Common.Navigation.${item.key}`);
      case "feature":
        return t(`home:Home.features.${item.key}.title`);
      case "external":
        return t(`Common.Nav.${item.key}`);
    }
  }

  return (
    <ScNavGroup
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <ScNavTrigger
        type="button"
        id={triggerId}
        ref={triggerRef}
        /* `data-nav-more-trigger`: gancho estable para el destino del foco
           cuando la hoja móvil se cierra por cruzar el breakpoint (crítica #20,
           P1 -- ver `desktopNavEntry` en `NavSheet.tsx`, que es quien lo lee).
           Mismo criterio que `data-nav-links` y `data-bar-language` de más
           abajo: un `data-*` sobre un elemento del DOM no obliga a declarar
           nada en la interfaz de props de nadie. Se nombra en vez de resolverse
           como "el primer botón de la fila" porque ese orden puede cambiar sin
           que nadie se entere; la identidad de este control, no. */
        data-nav-more-trigger
        aria-expanded={isOpen}
        aria-controls={panelId}
        /* Marca VISIBLE de "la sección que lees está aquí dentro". No lleva
           aria-current: este botón no es la ubicación, es lo que la esconde --
           el atributo semántico se queda en el enlace que sí lo es, dentro del
           panel. Ausente (no "false") cuando no aplica, para que el selector
           de CSS y las aserciones lean lo mismo. */
        data-current={
          holdsActiveSection
            ? activeSectionIsWideOnly
              ? "wide"
              : "true"
            : undefined
        }
        /*
         * SIN `aria-haspopup`, y su ausencia es la parte deliberada
         * (crítica externa #8, punto 2). Lo declaró la Tarea 1 con el valor
         * genérico `"true"`, razonando que el panel no es un `role="menu"` y
         * que por tanto `"menu"` habría sido peor. La conclusión correcta era
         * la contraria: si esto no es un menú, `aria-haspopup` sobra ENTERO.
         *
         * `aria-haspopup` anuncia "este control abre un elemento emergente
         * con semántica propia" -- menu, listbox, tree, grid o dialog -- y el
         * valor `"true"` es exactamente sinónimo de `"menu"` en WAI-ARIA, no
         * un "algo emergente" genérico. Un lector de pantalla lo anuncia como
         * "menú" y su usuario espera lo que un menú ofrece: flechas para
         * recorrer los items, Home/End, escritura para saltar. Nada de eso
         * existe aquí -- son enlaces normales navegables por Tab -- así que el
         * atributo estaba prometiendo un teclado que no se implementa.
         *
         * El patrón que este componente SÍ implementa es el disclosure de
         * APG: un `<button>` con `aria-expanded` + `aria-controls` que revela
         * una lista de enlaces. Ese patrón NO lleva `aria-haspopup`, y ese
         * par de atributos (justo arriba) ya comunica todo lo que hay que
         * comunicar: que el control se expande y qué región controla.
         *
         * No se implementa `role="menu"` con su teclado en su lugar a
         * propósito: un menú ARIA es la semántica de una aplicación (comandos
         * que actúan sobre algo), no la de un índice de navegación por
         * enlaces, y añadir flechas obligaría además a sacar los enlaces del
         * orden de tabulación (`tabindex="-1"` + roving) -- más teclado que
         * aprender a cambio de ninguna capacidad nueva.
         */
        onClick={onToggle}
      >
        {t("Common.Nav.more")}
        {/* «Más» a secas es un rótulo de contenedor: dice que hay algo detrás,
            no de qué. Se completa para lectores de pantalla con un texto
            oculto que NO sustituye la etiqueta visible sino que la extiende
            («Más destinos del sitio»), así que el nombre accesible sigue
            EMPEZANDO por lo que se lee en pantalla -- WCAG 2.5.3, Label in
            Name, que un `aria-label` con otro texto habría roto.

            Espacio literal DENTRO del texto oculto, no entre nodos JSX (que
            la compilación colapsaría): mismo criterio y mismo motivo que ya
            documenta el aviso de pestaña nueva, unas líneas más abajo. */}
        <VisuallyHidden> {t("Common.Nav.moreHint")}</VisuallyHidden>
        <ScChevron
          viewBox="0 0 12 8"
          aria-hidden="true"
          focusable="false"
          $open={isOpen}
        >
          <path
            d="M1 1.5 6 6.5 11 1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </ScChevron>
      </ScNavTrigger>
      <ScNavPanel
        id={panelId}
        aria-labelledby={triggerId}
        data-open={isOpen}
        inert={!isOpen}
      >
        {groups.map((group) => {
          /* Id DERIVADO del `useId()` del panel, no un `useId()` propio: los
             grupos se recorren en un `map`, y un hook no se puede llamar
             dentro de un bucle. La alternativa sería extraer un componente
             hijo solo para tener su propio `useId` (el camino que sí siguió
             `NavSheetGroup`, que además tiene su propio `switch` de
             etiquetas); aquí el sufijo basta y es estable: `panelId` es único
             por instancia y `group.key` es único dentro del modelo, así que
             el par no puede colisionar ni entre grupos ni entre barras. */
          const groupTitleId = `${panelId}-${group.key}`;
          /* El grupo entero se muda a la barra desde `lg`: TODOS sus items
             están entre los que la fila ancha pinta como enlaces visibles. Se
             calcula sobre el grupo, no sobre `about`, para que un grupo con
             un item que no se muda siga apareciendo aquí (ver el bloque
             `data-wide-only` de ScNavPanelGroup). `every` sobre una lista
             vacía sería `true`, pero `navBarMoreGroupsFor` ya descarta los
             grupos sin items antes de llegar aquí. */
          const groupIsWideOnly = group.items.every((item) =>
            wideOnlySections.some((wide) => wide.key === item.key),
          );

          return (
            <ScNavPanelGroup
              key={group.key}
              data-wide-only={groupIsWideOnly || undefined}
            >
              <ScNavPanelGroupTitle id={groupTitleId}>
                {t(`Common.Nav.${group.key}`)}
              </ScNavPanelGroupTitle>
              <ScNavPanelList aria-labelledby={groupTitleId}>
                {group.items.map((item) =>
                  item.kind === "external" ? (
                    <li key={item.key}>
                      <ScNavPanelLink
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleLinkActivate(item)}
                      >
                        {itemLabel(item)}
                        {/* Espacio literal DENTRO del texto oculto, no entre
                            nodos JSX (que la compilación colapsaría): sin él,
                            el `textContent` del ancla queda pegado ("VTI -
                            SDKse abre en...") y un lector de pantalla que lo
                            lea como una sola cadena pronuncia una palabra
                            inexistente. Mismo criterio ya aplicado en
                            `Footer.tsx` para este mismo aviso. */}
                        <VisuallyHidden>
                          {" "}
                          {t("Common.Nav.newTab")}
                        </VisuallyHidden>
                      </ScNavPanelLink>
                    </li>
                  ) : (
                    <li key={item.key}>
                      <ScNavPanelLink
                        href={item.href}
                        onClick={() => handleLinkActivate(item)}
                        /*
                         * Punto 1 del brief (Tarea 1): solo los items
                         * `kind: "section"` representan una sección real de
                         * la home -- "discover" apunta dentro de Features
                         * pero son títulos de contenido
                         * (Learning/Imagination/Gaming), no destinos de
                         * scrollspy propios. `"location"`, no `"true"`:
                         * WAI-ARIA reserva ese valor para "la posición
                         * actual dentro de un documento o contexto que el
                         * usuario está recorriendo".
                         *
                         * La decisión D2 sacó a la barra los cuatro
                         * destinos que ya estaban aquí
                         * (`ScNavSectionLink`), pero NO dejó este panel sin
                         * secciones: `about` es `kind: "section"` y vive en
                         * el resto del grupo partido, así que esta rama sí
                         * se enciende -- y hasta el 2026-09-03 era la única
                         * marca que existía para esa sección, sobre un
                         * enlace que el plegado deja en
                         * `visibility: hidden`. La mitad visible la pone
                         * ahora `data-current` en el disparador (ver el
                         * docblock de `ScNavTrigger`); esta condición sigue
                         * describiendo el MODELO (`kind`), no la partición
                         * concreta de hoy.
                         */
                        aria-current={
                          item.kind === "section" &&
                          item.key === activeSectionKey
                            ? "location"
                            : undefined
                        }
                      >
                        {itemLabel(item)}
                      </ScNavPanelLink>
                    </li>
                  ),
                )}
              </ScNavPanelList>
            </ScNavPanelGroup>
          );
        })}
      </ScNavPanel>
    </ScNavGroup>
  );
}

export function Navbar(): ReactElement {
  /*
   * IDIOMA DE LA PÁGINA (crítica #12, P0), leído del proveedor de i18next que
   * ya monta la rama de rutas (`app/(es)/layout.tsx` / `app/en/layout.tsx` ->
   * `Providers locale=...` -> `I18nProvider`). No se infiere de la URL con
   * `usePathname()`: el idioma es una propiedad del ÁRBOL, fijada por la
   * posición del fichero de layout, así que el valor es el mismo en el HTML que
   * hornea el build y en el primer render del cliente -- cero riesgo de
   * mismatch de hidratación bajo `output: "export"`.
   *
   * `NAV_GROUPS` deja de consumirse directamente aquí: en `/en` sus `href`
   * empiezan por `/` y devolvían al visitante inglés a la home castellana en
   * los 7 destinos de la barra (ver el docblock de `navGroupsFor`).
   *
   * Las dos vistas que consume la barra desde la decisión D2 salen de la MISMA
   * derivación por idioma (`navBarSectionsFor`/`navBarMoreGroupsFor` la
   * envuelven, ver `navigation.ts`): los cuatro destinos de sección que se
   * pintan visibles, y los tres grupos que quedan tras «Más».
   */
  const { t, i18n } = useTranslation("common");
  const barSections = navBarSectionsFor(i18n.language);
  /* Los destinos de sección que el modelo declara y que la barra estrecha no
     puede pintar: se montan SIEMPRE en el DOM y es el CSS quien los enciende
     desde `lg` (crítica externa #18, hallazgo O-4). No se decide aquí con una
     media query en JavaScript a propósito: bajo `output: "export"` el HTML se
     hornea sin saber el ancho de la ventana, y medir el viewport en el primer
     render produciría un árbol distinto del horneado. */
  const barWideSections = navBarWideSectionsFor(i18n.language);
  const moreGroups = navBarMoreGroupsFor(i18n.language);
  // Tarea 1 (navegación accesible): sección de la home actualmente visible,
  // medida por geometría (ver el docblock de `useActiveSection.ts`). Se lee aquí, una
  // sola vez, y se reparte al desplegable y a la hoja -- ninguno vuelve a
  // suscribirse por su cuenta.
  const activeSectionKey = useActiveSectionKey();

  /*
   * Un solo desplegable en la barra desde la decisión D2, así que su apertura
   * es un booleano. Aquí vivió `openGroup: NavGroupKey | null`, y ese tipo
   * existía para cumplir por construcción las reglas 1 y 2 de la tarea W4 (un
   * solo grupo abierto a la vez; abrir un segundo cierra el primero) cuando
   * había CUATRO disparadores. Con uno, esas dos reglas no describen ninguna
   * situación posible: no hay un segundo grupo que cerrar. Conservar la unión
   * sería conservar la coordinación de un problema que ya no existe.
   */
  const [moreOpen, setMoreOpen] = useState(false);
  const navLinksRef = useRef<HTMLDivElement>(null);

  /*
   * Hoja de navegación móvil (Task 10). El estado vive AQUÍ, y no dentro de
   * la propia hoja, porque sus dos piezas no tienen ancestro común: el
   * disparador va dentro de la barra y la hoja tiene que salir de
   * `ScHeader` para que su `position: fixed` se resuelva contra el viewport
   * y no contra la barra (`ScHeader` declara `transform`, y un ancestro con
   * `transform` se convierte en el bloque contenedor de los `fixed` de su
   * interior). Mismo reparto que `NavMoreMenu`, que también recibe su
   * estado desde aquí.
   */
  const sheet = useNavSheet();

  const closeMore = useCallback((): void => {
    setMoreOpen(false);
  }, []);

  const toggleMore = useCallback((): void => {
    setMoreOpen((current) => !current);
  }, []);

  /*
   * Regla 4: un click/pointerdown fuera del BLOQUE DE NAVEGACIÓN completo
   * -- no solo fuera del desplegable: los cuatro enlaces de sección son
   * parte del mismo bloque y pulsarlos no debe cerrar por esta vía, ya lo
   * hace su propio manejador -- cierra el desplegable abierto. Se escucha en
   * `document` porque el click puede caer en cualquier parte de la página
   * -- desde el resto de `ScHeader` hasta el fondo de una sección --, y SOLO
   * mientras esté abierto: cerrado no hay nada que cerrar ni listener que
   * mantener vivo, y el propio `return` de limpieza (regla 7) lo retira en
   * cuanto `moreOpen` cambia o el componente se desmonta.
   */
  useEffect(() => {
    if (!moreOpen) return;

    function handlePointerDown(event: PointerEvent): void {
      if (!(event.target instanceof Node)) return;
      if (navLinksRef.current?.contains(event.target)) return;
      setMoreOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [moreOpen]);

  /*
   * Al cruzar el corte, la ventana estrecha esconde los enlaces y el idioma, y
   * la ancha la hamburguesa. Si el foco estaba en lo que se esconde caería en
   * `<body>`: pasa a la pieza que lo sustituye. Se guarda el último foco porque el navegador ya lo ha soltado cuando avisa.
   */
  const { desktopMediaQuery, triggerRef } = sheet;
  useEffect(() => {
    let query: MediaQueryList;
    try {
      query = window.matchMedia(desktopMediaQuery);
    } catch {
      return;
    }
    let lastFocused: EventTarget | null = document.activeElement;
    const handleFocus = (event: globalThis.FocusEvent): void => {
      lastFocused = event.target;
    };
    const handleChange = (event: MediaQueryListEvent): void => {
      if (!(lastFocused instanceof Element)) return;
      if (event.matches) {
        if (!triggerRef.current?.contains(lastFocused)) return;
        navLinksRef.current
          ?.querySelector<HTMLElement>("a[href]")
          ?.focus({ preventScroll: true });
        return;
      }
      if (!lastFocused.closest("[data-nav-links], [data-bar-language]")) return;
      setMoreOpen(false);
      triggerRef.current
        ?.querySelector("button")
        ?.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", handleFocus);
    query.addEventListener("change", handleChange);
    return () => {
      document.removeEventListener("focusin", handleFocus);
      query.removeEventListener("change", handleChange);
    };
  }, [desktopMediaQuery, triggerRef]);

  return (
    <>
      <ScHeader>
        <ScSurface
          aria-hidden="true"
          data-nav-surface
        />
        {/* El landmark de navegación del sitio se ROTULA desde la ola M
              (2026-09-03): hasta entonces era el único `nav` del árbol en la
              home y no hacía falta distinguirlo, pero desde que las páginas
              legales montan esta misma barra conviven dos -- ésta y el índice
              del documento, que ya se llama «Índice» -- y una lista de
              landmarks con uno sin nombre no dice cuál es cuál. Medido en el
              árbol de accesibilidad de Chrome sobre /privacidad. */}
        <ScNav aria-label={t("Common.Nav.landmark")}>
          {/* `routePath("home", locale)`, no `"/"` (crítica #12, P0): en
              `/en` el logotipo era el enlace que devolvía al visitante inglés a
              la home castellana -- el gesto más habitual de "volver al
              principio" y el que perdía el idioma sin avisar. En castellano
              resuelve exactamente al `/` de siempre. */}
          {/* `prefetch={false}`: MISMO bug y MISMO criterio que ya
              documentan `Footer.tsx` (enlaces legales) y `LanguageSelector.tsx`
              -- bug abierto de Next 16 en export estático (vercel/next.js
              #85374 y #92341, reproducido en 16.2.11, Task 28): el prefetch de
              segmento RSC pide `__next.<ruta>.__PAGE__.txt` (plano) y
              `output: "export"` genera `__next.<ruta>/__PAGE__.txt` (anidado),
              así que SIEMPRE devuelve 404. Este era el `<Link>` que faltaba por
              cerrar dentro de la barra: es el logotipo, está presente en TODAS
              las páginas del sitio y su destino (`/` o `/en`) es justo el que
              Next intenta prefetchar en cuanto entra en el viewport -- es decir,
              en cada carga, sin que nadie interactúe. El click sigue navegando
              igual (Next cae al fetch de página completa); lo único que la prop
              evita es el 404 en consola. Reversión: cuando el fix llegue aguas
              arriba y se verifique con el mismo repro, retirar la prop en los
              tres consumidores a la vez. */}
          <ScBrandLink
            href={routePath("home", navLocale(i18n.language))}
            prefetch={false}
          >
            {/* 1.5rem, no 1rem: a 1rem (16x18px) los trazos finos del
                dibujo (cabeza + brazos en V) no se distinguen. El valor
                anterior era una reduccion defensiva de una sesion previa
                a la correccion del viewBox, cuando el icono se renderizaba
                roto y gigante (167x184px) y encogerlo era lo unico que
                evitaba que rompiera el layout -- no una calibracion sobre
                el resultado ya arreglado. Con el viewBox centrado y el
                tamano resuelto de verdad por CSS, 1.5rem (24x26px) es el
                valor con el que se diseno originalmente este atomo. */}
            <Logo size="1.5rem" />
            <BrandName />
          </ScBrandLink>
          {/* `data-nav-links`: gancho de test del guard sin JavaScript
              (crítica externa #11, hallazgo A). Mismo criterio que
              `data-nav-surface` de arriba y que `data-theme-toggle`
              (`ThemeToggle.tsx`) -- un `data-*` sobre un elemento del DOM no
              obliga a declarar nada en la interfaz de props de nadie, y el
              `ref` de al lado no sirve como gancho: lo consume el listener de
              click fuera, que es JavaScript y por tanto justo lo que no corre
              en el escenario que el candado mide. */}
          <ScNavLinks
            ref={navLinksRef}
            data-nav-links
          >
            {/* Los cuatro destinos de sección, VISIBLES (decisión D2). El
                `onClick` es el mismo par que ya usaban dentro del panel menos
                el cierre, que aquí no aplica porque no hay panel que cerrar:
                mover el foco al destino del ancla (crítica externa #8, punto
                3, ver `navAnchorFocus.ts`). */}
            {barSections.map((item) => (
              <ScNavSectionLink
                key={item.key}
                href={item.href}
                onClick={() => focusNavAnchorTarget(item)}
                /* Mismo valor y mismo criterio que llevaban dentro del
                     panel: "location" (la posición actual dentro del
                     documento que el usuario recorre), y `undefined` --no
                     "false"-- cuando no lo es, para que el atributo
                     desaparezca del DOM en vez de anunciarse en los cuatro.
                     Lo que cambia con D2 es dónde se ve: el scrollspy ya no
                     exige abrir nada para percibirse. */
                aria-current={
                  item.key === activeSectionKey ? "location" : undefined
                }
              >
                {t(`Common.Navigation.${item.key}`)}
              </ScNavSectionLink>
            ))}
            {/* Los destinos que solo caben en la barra ANCHA (crítica
                externa #18, hallazgo O-4). Mismo componente, mismo `onClick` y
                mismo `aria-current` que los de arriba -- no son enlaces de
                otra clase, son los mismos destinos de sección con un ancho
                mínimo para pintarse --, y el único añadido es el
                `data-wide-only` que su CSS lee para encenderse desde `lg`. Van
                DESPUÉS de los cuatro fijos y antes de «Más», que es su sitio
                en el orden del grupo (el orden de la página) y el sitio donde
                el visitante ya espera encontrar lo que venía de «Más». El
                rótulo sale de la MISMA clave que el pie y la hoja
                (`Common.Navigation.<key>`): un rótulo propio para la barra
                sería un segundo nombre para el mismo destino, y la medición
                dice que el completo cabe con 82 px de sobra a 992 px. */}
            {barWideSections.map((item) => (
              <ScNavSectionLink
                key={item.key}
                href={item.href}
                data-wide-only
                onClick={() => focusNavAnchorTarget(item)}
                aria-current={
                  item.key === activeSectionKey ? "location" : undefined
                }
              >
                {t(`Common.Navigation.${item.key}`)}
              </ScNavSectionLink>
            ))}
            <NavMoreMenu
              groups={moreGroups}
              isOpen={moreOpen}
              onToggle={toggleMore}
              onClose={closeMore}
              activeSectionKey={activeSectionKey}
              wideOnlySections={barWideSections}
            />
          </ScNavLinks>
          <ScActions>
            {/* `data-bar-language`: gancho de test del guard sin JavaScript
                (crítica externa #17). Mismo criterio que `data-nav-links` y
                `data-nav-surface` de arriba: un `data-*` sobre un elemento del
                DOM no obliga a declarar nada en la interfaz de props de nadie,
                y jsdom no evalúa ningún `@media`, así que la única forma
                honesta de afirmar algo sobre este bloque es localizar su clase
                inyectada y leer la regla del CSSOM. */}
            <ScBarLanguage data-bar-language>
              <LanguageSelector />
            </ScBarLanguage>
            <ThemeToggle />
            {/* Último de la fila: la posición convencional del disparador
                de un menú móvil. Con `display: none` desde `md` no genera
                caja, así que no aporta hueco de `gap` ni desplaza nada en
                escritorio -- la barra queda idéntica a como estaba. */}
            <NavSheetTrigger
              isOpen={sheet.isOpen}
              onToggle={sheet.toggle}
              triggerId={sheet.triggerId}
              sheetId={sheet.sheetId}
              triggerRef={sheet.triggerRef}
            />
          </ScActions>
        </ScNav>
      </ScHeader>
      {/* Sin `triggerId` desde la crítica externa #9 (punto 2): la hoja ya no
          se nombra con el id de su disparador -- ese vínculo le daba el nombre
          «Cerrar el menú de navegación», la etiqueta del BOTÓN en estado
          abierto. Ahora declara su propio `aria-label` (ver el JSX de
          `NavSheet`), así que la prop se retira en vez de quedarse sin
          consumidor (regla 16). `sheet.triggerId` sigue vivo: lo consume
          `NavSheetTrigger`, que necesita el id para su propio `id=` y para
          que el `aria-controls` del par siga cerrando el círculo. */}
      <NavSheet
        isOpen={sheet.isOpen}
        onNavigate={sheet.close}
        onClose={sheet.closeAndFocusTrigger}
        sheetId={sheet.sheetId}
        sheetRef={sheet.sheetRef}
      />
    </>
  );
}
