"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type MouseEvent, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { LOCALES, resolveRoute, routePath, type Locale } from "@/config/site";
import {
  isMountedBranchEffective,
  scheduleBranchSettledCorrection,
} from "@/hooks/branchSettledCorrection";
import {
  captureReadingAnchor,
  type ReadingAnchor,
} from "@/hooks/themeScrollAnchor";
import { useActiveSectionKey } from "@/hooks/useActiveSection";
import { FRAGMENT_LANDING_SETTLE_MS } from "@/hooks/useFragmentLanding";
import { PRESS } from "@/motion/vocabulary";
import { useTheme } from "@/theme/ThemeProvider";
import { materia } from "@/theme/tokens/materia";

const LANGUAGES = LOCALES;

/*
 * EL CONTROL VUELVE A EXISTIR SIN JAVASCRIPT (2026-08-18) — se retira el
 * `@media (scripting: none) { display: none }` que lo ocultaba.
 *
 * Historia, porque el guard no fue una decisión estética: la crítica externa
 * #10 (hallazgo A, P1) midió con `javaScriptEnabled: false` real que los dos
 * botones de idioma se pintaban visibles —uno incluso con el aspecto del
 * idioma ACTIVO— mientras ninguno de sus dos manejadores podía correr
 * (`i18n.changeLanguage` y la escritura de `STORAGE_KEYS.lang` son las dos
 * JavaScript; esa escritura se retiró en la crítica externa #15, 2026-09-02,
 * porque el idioma vive en la URL y la clave nunca se leía). Pulsar no hacía nada y nada lo explicaba, así que se ocultó: un
 * `<noscript>` como el del formulario de contacto (`ScNoscriptNote`,
 * `Contact.tsx`) tiene sentido allí porque hay una salida REAL que ofrecer —la
 * dirección de correo—, y aquí no existía ninguna.
 *
 * La frase exacta que justificaba ocultarlo era: «Tampoco hay una ruta por
 * idioma a la que un enlace pudiera llevar en su lugar». Desde esta entrega
 * SÍ la hay — `/en`, `/en/privacy`, `/en/legal-notice` son documentos reales
 * horneados por el build—, así que la premisa del guard ha dejado de ser
 * cierta y el guard se retira con ella. Un `<a href>` navega sin ejecutar una
 * sola línea de JavaScript: el control ya no promete algo que no puede
 * cumplir, lo cumple.
 */
const ScLanguageSelector = styled.div`
  display: inline-flex;
  align-items: center;
  border-radius: ${({ theme }) => theme.data.radius.full};
  background: ${materia.track};
`;

/*
 * WCAG 1.4.1 (Task 33, punto 2 del hallazgo): el color NUNCA fue el único
 * medio de indicar el idioma activo -- `font-weight` ya distinguía 700/400 --
 * pero a 14px la diferencia de peso es sutil para quien no distingue el
 * color. Se refuerza con `text-decoration: underline` (mismo criterio que el
 * brief sugiere: "peso tipográfico, subrayado, marca"), aditivo al peso que
 * ya existía -- ninguna señal sustituye a la otra, se suman.
 * `text-underline-offset` se explicita porque el subrayado por defecto del
 * navegador pega la línea al descendente de la tipografía a este tamaño; el
 * valor es un múltiplo del font-size, no un literal de píxeles sueltos.
 *
 * `padding`: término INLINE en `inlineSpace` (ver su docblock en
 * `tokens/space.ts`). Es el relleno lateral de un control con rótulo, y con la
 * fuente al 200 % deja de crecer cuando el viewport ya no da más de sí. El de
 * BLOQUE sigue en `space` -- el suelo táctil lo pone `min-height`, no el
 * relleno.
 */
const ScLanguageButton = styled(Link)<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* Área táctil mínima AA (44px), literal como en Button md/Input: no hay
     casilla de la escala de space para este tamaño mínimo, mismo precedente
     ya usado en el sistema. min- en vez de fijo: el botón renderiza el
     nombre completo del idioma ("Español"/"English", no un código de dos
     letras), así que 44px es solo el suelo del área táctil, no el ancho que
     va a ocupar en la práctica. */
  min-height: 44px;
  min-width: 44px;
  padding: ${({ theme }) => theme.data.space[1]}
    ${({ theme }) => theme.data.inlineSpace[2]};
  border-radius: ${({ theme }) => theme.data.radius.full};
  /* El peldaño bodySm, y no un 0.875rem a mano (crítica externa #15, hallazgo
     C6): el literal que había aquí resolvía EXACTAMENTE al peldaño, así que el
     CSS renderizado no distinguía los dos casos -- solo la fuente los separa
     (task/lessons.md, 2026-08-12). Los docblocks de arriba y de abajo hablan
     de "14px" y de "a 14px la diferencia de peso es sutil": ese 14px es este
     peldaño, y ahora lo lee en vez de repetirlo.

     Sin comillas invertidas en este comentario a propósito: vive DENTRO del
     template literal de styled-components, donde una sola cerraría el
     template (lección reincidente de task/lessons.md, 2026-07-31 y
     2026-08-16). */
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  font-weight: 700;
  /* INACTIVO: un escalon por debajo de textSubtle SOLO en claro (QA §6, item
     41, 2026-08-14). Medido sobre pixel pintado con el selector encima del
     arte del hero -- que es donde vive al cargar, antes de que el navbar pase
     a cristal --, textSubtle daba 4,27 de mediana con el 100% del texto bajo
     el umbral de 4,5. No era un borde rozando el arte: era uniformemente
     bajo.

     Por que aqui y no en el token: textSubtle es global. Aquel arreglo dejo
     el valor solo en la rama clara porque en oscuro la misma pieza medía
     10,5 sobre el hero; con la pagina desplazada NO, y desde el 2026-09-07
     las dos ramas resuelven por la misma funcion, languageInactiveInk, cuyo
     docblock lleva la medicion (sin comillas invertidas en este comentario a
     proposito: vive DENTRO del template literal, donde una sola cerraria el
     template).

     La Task 33 midio este mismo control en 4,909, y no se contradice con el
     4,27: aquella cifra era contra el CRISTAL del navbar, esta es contra el
     arte del hero. Son dos fondos distintos para el mismo texto, y el peor
     manda.

     La jerarquia activo/inactivo NO depende de este color: la dan el peso
     (700 contra 400) y el subrayado, los dos declarados justo aqui debajo. */
  background: ${({ $active }) => ($active ? materia.ink : "transparent")};
  color: ${({ $active }) => ($active ? materia.inverse : materia.ink)};
  cursor: pointer;
  /* Task 13, punto 2 del brief: elimina el retardo de doble-tap. */
  touch-action: manipulation;
  /* Mismo patrón (propiedad, duración y curva) que sus dos hermanos con el
     mismo rol -- ScNavLink (Navbar.tsx) y ScFooterLink (Footer.tsx): los
     tres son enlaces/controles de texto que cambian de color en hover/foco,
     y hasta ahora este era el único de los tres sin transition, así que el
     cambio de color aquí saltaba en seco mientras en los otros dos se
     animaba (hallazgo 3, D7).

     transform se AÑADE a esta lista (Task 9, primera adopción real de
     vocabulary.PRESS): el único cambio de transform de este control es
     el :active de abajo, así que la entrada nace ya con los valores de
     PRESS -- no hay ningún hover-lift previo con el que colisionar. */
  transition:
    color ${({ theme }) => theme.data.motion.duration.fast}
      ${({ theme }) => theme.data.motion.easing.standard},
    transform ${PRESS.durationMs}ms ${PRESS.easing};

  &:hover:not([aria-current]) {
    background: ${materia.edge};
  }

  /* Press (Task 9): único feedback táctil de este control -- el hover de
     arriba es solo color, así que no hay nada que guardar tras
     PRESS.hoverGuard (punto 2 del brief: "los de color pueden quedarse").
     :active SÍ se declara sin guard: es la única primitiva de las dos que
     funciona igual de bien con dedo que con ratón. */
  &:active {
    transform: scale(${PRESS.activeScale});
  }

  @media (forced-colors: active) {
    &[aria-current] {
      text-decoration: underline;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:active {
      transform: none;
    }
  }
`;

/**
 * CAMBIAR DE IDIOMA YA NO TIRA LA POSICIÓN DE LECTURA (2026-08-20, ola
 * post-crítica #13).
 *
 * EL DEFECTO, medido: leyendo la home en `scrollY = 2500` y pulsando
 * «English» se llegaba a `/en` con `scrollY = 0`
 * (`performance.getEntriesByType("navigation")[0].type === "navigate"`: es
 * navegación de documento completo, así que el navegador arranca arriba). El
 * lector reiniciaba la lectura desde el principio justo cuando acababa de
 * declarar que no entiende el idioma. La inconsistencia era además INTERNA: el
 * conmutador de TEMA sí conserva la sección de lectura desde el 2026-08-17
 * (`useThemeScrollReset` + `themeScrollAnchor.ts`).
 *
 * EL ARREGLO EN UNA LÍNEA: el enlace del OTRO idioma lleva como fragmento la
 * sección que el lector tiene delante -- `/en#journey` en vez de `/en` --, así
 * que el navegador aterriza en esa misma sección del documento nuevo.
 *
 * POR QUÉ EN TÉRMINOS DE SECCIÓN Y NO DE PÍXELES: los dos documentos NO miden
 * lo mismo (el copy inglés no ocupa lo que el castellano), así que restaurar un
 * `scrollY` literal conservaría la posición y no el contenido -- exactamente lo
 * que `themeScrollAnchor.ts` ya midió entre ramas de tema y documenta en su
 * cabecera. Se aterriza en el INICIO de la sección, que es el mismo trato que
 * ese módulo reserva para el caso en que el desplazamiento dentro del ancla
 * vieja no significa nada en la nueva (`preserveOffset: false`).
 *
 * POR QUÉ UN FRAGMENTO EN EL `href` Y NO UN TRASPASO POR ALMACENAMIENTO
 * (`sessionStorage`/`localStorage` leído al montar en el destino):
 *
 *   1. NO ES UN MECANISMO NUEVO EN ESTE SITIO. Desde el arreglo del P0-2 de la
 *      crítica #6, los 7 destinos de sección del pie y de la barra son
 *      `/#story`-style ABSOLUTOS precisamente para poder navegar a la home
 *      desde otro documento y aterrizar en la sección (ver el docblock de
 *      `NAV_GROUPS`, `src/config/navigation.ts`). Un idioma es otro documento
 *      más: se reutiliza el camino ya sancionado en vez de abrir uno propio.
 *   2. NO ESCRIBE NADA EN EL EQUIPO DEL VISITANTE. `src/config/storage.ts` es
 *      el registro único de lo que el sitio guarda y la tabla legal de
 *      `/privacidad` se apoya en él: un traspaso por almacenamiento habría
 *      añadido una entrada nueva a esa superficie para resolver algo que la URL
 *      ya sabe expresar.
 *   3. NO DEPENDE DE QUE EL DESTINO EJECUTE JAVASCRIPT. El salto lo hace el
 *      navegador al procesar el documento; un traspaso por almacenamiento
 *      aterrizaría arriba y corregiría después de hidratar, con un salto
 *      visible y una carrera contra el re-maquetado que habría que temporizar.
 *   4. EL DESTINO ES HONESTO: se ve en la barra de estado, se puede copiar,
 *      abrir en pestaña nueva o compartir, y lleva al mismo sitio que el click.
 *
 * NO CAMBIA NADA SIN JAVASCRIPT, y es deliberado: `useActiveSectionKey` es un
 * `useSyncExternalStore` cuyo `getServerSnapshot()` devuelve `null`, así que el
 * HTML horneado por el build lleva SIEMPRE el `href` pelado (`/en`) -- el
 * control sigue siendo el enlace normal a la portada del otro idioma que la
 * entrega del 2026-08-18 dejó, y el fragmento solo aparece después de hidratar.
 * Ese mismo contrato es lo que garantiza que la hidratación no tenga mismatch:
 * React usa el snapshot de servidor para el render de hidratación.
 *
 * EL IDIOMA ACTIVO NO LO LLEVA (`active ? null : ...`, ver el JSX): su enlace
 * apunta a la página en la que ya estás, así que añadirle el fragmento
 * convertiría un click inocuo en un salto al inicio de la sección más una
 * entrada de historial.
 *
 * ## LA SECCIÓN NO BASTA: SE CONSERVA TAMBIÉN EL PUNTO DENTRO DE ELLA
 * (crítica externa #20, 2026-09-07, P1)
 *
 * El arreglo de arriba dejó de tirar al lector al principio del DOCUMENTO,
 * pero lo sigue dejando en el principio de la SECCIÓN. Medido por el
 * orquestador de esta ola a 1440x900 en tema claro, colocando el centro del
 * viewport al 85 % de cada sección y pulsando el otro idioma:
 *
 *   #story    1.905 -> 772    (−1.133 px)   #features 3.929 -> 3.067  (−862)
 *   #journey  2.701 -> 2.433  (−268)        #contact  5.082 -> 4.387  (−695)
 *
 * A 390x844 la pérdida llega a −2.227 px, dos pantallas y media, el 75 % de la
 * sección. Los dos documentos miden casi lo mismo (6.588 contra 6.536 px en
 * claro), así que no es geometría: es que el destino no lleva más información
 * que el nombre de la sección.
 *
 * QUÉ VIAJA AHORA, Y POR QUÉ COMO FRACCIÓN. Un parámetro de consulta,
 * `?read=<fracción>`, con el desplazamiento del lector DENTRO de la sección
 * dividido por el alto de la sección. La fracción, y no los píxeles, porque
 * las dos secciones no miden lo mismo en los dos idiomas -- el mismo párrafo
 * ocupa más líneas en uno que en otro-- y lo que se quiere conservar es el
 * CONTENIDO que la persona tiene delante, no una distancia. Con la fracción no
 * hace falta mandar además el alto de la sección de partida ni recortar contra
 * él: `readingOffsetTarget` la multiplica por el alto que la sección tenga en
 * el documento de llegada.
 *
 * POR QUÉ EL FRAGMENTO SE QUEDA. El `#seccion` sigue siendo el destino de la
 * URL y lo hace todo lo que ya hacía: el navegador aterriza en la sección
 * ANTES de hidratar (sin esperar a que corra una sola línea de JavaScript), y
 * `useFragmentLanding.ts` lo recoloca cuando la rama oscura cambia el alto del
 * documento. La fracción es un REFINAMIENTO que se aplica encima; si nada la
 * lee -- porque el destino no ejecutó JavaScript, o porque el lector ya tomó el
 * control del scroll --, el resultado es exactamente el de antes de esta
 * entrega, nunca peor.
 *
 * POR QUÉ NO VA TAMBIÉN EN EL `href` HORNEADO, y esto es una restricción real,
 * no una preferencia: la fracción cambia con cada píxel de scroll, y el `href`
 * se calcula en RENDER. Meterla ahí obligaría a re-renderizar la cabecera en
 * cada evento de scroll, y además leer geometría durante el render está
 * prohibido en este repo (rompe el export estático: ver `captureReadingAnchor`
 * en `themeScrollAnchor.ts`, que por eso se llama SIEMPRE desde un manejador
 * de click). Así que el atributo `href` que se hornea y el que se ve al pasar
 * el ratón siguen siendo exactamente los de antes -- `/en` pelado en el HTML
 * estático, `/en#journey` tras hidratar -- y la fracción se añade en el
 * momento del click, que es cuando se puede medir sin coste.
 *
 * NO SE GUARDA NADA EN EL EQUIPO DEL VISITANTE, igual que el arreglo anterior:
 * el registro de `src/config/storage.ts` y la tabla de `/privacidad` siguen
 * describiendo exactamente lo que el sitio escribe, y una fracción en la URL no
 * añade una fila a esa tabla.
 */
export function languageHref(
  path: string,
  sectionId: string | null,
  readingRatio: number | null = null,
): string {
  if (sectionId === null) return path;
  if (readingRatio === null) return `${path}#${sectionId}`;
  return `${path}?${READING_OFFSET_PARAM}=${readingRatio}#${sectionId}`;
}

/**
 * Nombre del parámetro que lleva el punto de lectura DENTRO de la sección. Se
 * declara una sola vez porque lo escriben y lo leen dos mitades distintas de
 * este mismo fichero (el click que compone la URL y el efecto que la consume),
 * y una copia suelta las desincronizaría sin que nada fallara: la mitad que
 * escribe seguiría funcionando y la que lee no encontraría nunca nada.
 */
export const READING_OFFSET_PARAM = "read";

/**
 * Decimales con los que viaja la fracción. Cuatro no es un número redondo
 * elegido a ojo: la sección más larga del sitio es el deck oscuro de Story
 * (~16.000 px), y 1/10.000 de esa altura es 1,6 px -- por debajo de lo que
 * nadie puede ver. Con tres decimales serían 16 px, ya visibles.
 */
const READING_OFFSET_DECIMALS = 4;

const READING_OFFSET_MAX = 10;

/**
 * Fracción del alto de la sección que el lector tiene por encima del borde
 * superior del viewport, o `null` si el ancla no permite calcularla.
 *
 * PUEDE SER NEGATIVA con toda normalidad, y recortarla sería el mismo error
 * que `anchoredScrollY` (`themeScrollAnchor.ts`) ya documenta para su propio
 * desplazamiento: significa que la sección empieza POR DEBAJO del borde
 * superior de la pantalla, que es el estado de cualquier franja de transición
 * entre dos secciones.
 */
export function readingOffsetRatio(anchor: ReadingAnchor): number | null {
  if (!(anchor.height > 0)) return null;
  const ratio = (anchor.scrollY - anchor.topDoc) / anchor.height;
  if (!Number.isFinite(ratio)) return null;
  return Number(ratio.toFixed(READING_OFFSET_DECIMALS));
}

/** El punto de lectura tal y como viaja en la URL: la sección (del fragmento)
 *  y la fracción dentro de ella (del parámetro). */
export interface ReadingOffset {
  readonly id: string;
  readonly ratio: number;
}

/**
 * Lee el punto de lectura de la URL de LLEGADA, o `null` si esta carga no
 * trae ninguno.
 *
 * Se valida campo a campo y se descarta en silencio lo que no encaje, por el
 * mismo motivo que `parseStoredPosition` (`useReloadLanding.ts`) valida lo que
 * saca de `sessionStorage`: una URL la puede escribir cualquiera a mano, y
 * entre la escritura y la lectura cabe un despliegue con otro formato. El tope
 * es amplio porque un apartado legal puede medir mucho menos que la pantalla, y
 * entonces su fracción pasa de 1; `readingOffsetTarget` ya acota el destino.
 */
export function parseReadingOffset(
  search: string,
  hash: string,
): ReadingOffset | null {
  const id = hash.startsWith("#") ? hash.slice(1) : hash;
  if (id === "") return null;
  const raw = new URLSearchParams(search).get(READING_OFFSET_PARAM);
  if (raw === null || raw === "") return null;
  const ratio = Number(raw);
  if (!Number.isFinite(ratio) || Math.abs(ratio) > READING_OFFSET_MAX)
    return null;
  return { id, ratio };
}

/**
 * La URL que queda cuando la instrucción de llegada ya se ha gastado, o `null`
 * si esta carga no traía ninguna.
 *
 * ## EL DEFECTO QUE ESTA FUNCIÓN EXISTE PARA CERRAR (crítica externa #21, P1)
 *
 * `?read=` es una INSTRUCCIÓN DE LLEGADA DE UN SOLO USO, no una fuente de
 * verdad permanente: describe dónde estaba leyendo quien pulsó el otro idioma,
 * y en cuanto esa persona se mueve queda obsoleta -- el sitio no la reescribe
 * al rodar, así que la barra de direcciones sigue diciendo `?read=0.517`
 * mientras el lector está 1.700 px más abajo. Hasta esta entrega el parámetro
 * se quedaba ahí para siempre y se volvía a aplicar en CADA recarga, lo que
 * anulaba la restitución de posición que el sitio ya hace bien.
 *
 * MEDIDO con sonda propia sobre el build servido de `e8782f6` (Chrome real sin
 * ventana, 1440x900, tema claro, gesto real: colocar el lector al 85 % de
 * `#features` en `/` y PULSAR el enlace de inglés):
 *
 *   llegada a `/en?read=0.517#features`          y = 3.878
 *   el lector baja a leer                        y = 5.600
 *   F5                                           y = 3.878   (−1.722 px)
 *   el lector sube a 1.200                       y = 1.200
 *   F5                                           y = 3.878   (+2.678 px)
 *
 * Control sobre `/en` pelada, mismo build y misma sonda: 5.600 -> 5.572 y
 * 1.200 -> 1.200. La restitución de recarga existe y funciona; lo único que la
 * anulaba era esta combinación.
 *
 * ## POR QUÉ SE VA TAMBIÉN EL FRAGMENTO, y no solo el parámetro
 *
 * Porque el fragmento y la fracción son UNA instrucción, compuesta de una vez
 * por `languageHref` (`${path}?read=${ratio}#${sectionId}`): el fragmento es su
 * mitad gruesa -- la sección -- y la fracción su mitad fina -- el punto dentro
 * de ella. Consumir solo la mitad fina deja la gruesa aplicándose en cada
 * recarga, y eso es el defecto de la crítica #20 de vuelta, una vez por F5.
 *
 * NO ES UNA SUPOSICIÓN, está medido en el mismo build y con la misma sonda,
 * aislando las dos mitades de la URL de llegada (lector en 5.600 y F5):
 *
 *   `/en?read=0.517#features`   F5 -> 3.878   (−1.722)
 *   `/en#features`              F5 -> 3.067   (−2.533)   <- solo el fragmento
 *   `/en?read=0.517`            F5 -> 5.572   (−28)      <- solo el parámetro
 *   `/en`                       F5 -> 5.572   (−28)      <- control
 *
 * La tercera fila es la que decide: sin fragmento, el parámetro es INERTE para
 * la recarga (`parseReadingOffset` devuelve `null` sin fragmento, y el guard de
 * `useReloadLanding` mira `location.hash`, no la consulta). Y la segunda dice
 * que retirar solo el parámetro habría dejado al lector MÁS lejos que antes del
 * arreglo, no más cerca.
 *
 * SE RETIRA POR OMISIÓN Y NO CON UNA LÍNEA PROPIA: una URL sin `#` pasada a
 * `replaceState` deja la entrada sin fragmento. Por eso esta función devuelve
 * ruta + consulta y nunca compone un hash.
 *
 * ## QUÉ NO TOCA
 *
 * - Los fragmentos que NO vienen con `read`: un `/#contact` de la barra, el
 *   índice de las legales, un enlace compartido a mano. Sin el parámetro esta
 *   función devuelve `null` y no se llama a `replaceState` -- el sello de
 *   historial de `useHashHistorySeal.ts` y `:target` siguen viendo exactamente
 *   lo que veían.
 * - El resto de la consulta: se retira la clave y se vuelven a serializar las
 *   demás. Hoy el sitio no compone ninguna otra, pero borrar la consulta entera
 *   convertiría esta limpieza en una pérdida de información de otro.
 * - El `href` del enlace, que sigue siendo el destino honesto de siempre: lo
 *   que se consume es la URL de la carga, no el atributo.
 */
export function urlWithoutReadingOffset(
  pathname: string,
  search: string,
): string | null {
  const params = new URLSearchParams(search);
  if (!params.has(READING_OFFSET_PARAM)) return null;
  params.delete(READING_OFFSET_PARAM);
  const resto = params.toString();
  return resto === "" ? pathname : `${pathname}?${resto}`;
}

/** Entrada de `readingOffsetTarget`: la geometría de la sección en el
 *  documento de LLEGADA, más la fracción que viajó en la URL. */
export interface ReadingOffsetTargetInput {
  /** Top de documento de la sección de destino, ya montada la rama efectiva. */
  readonly sectionTopDoc: number;
  /** Alto de esa sección en el documento de llegada, que no tiene por qué ser
   *  el que tenía en el de partida. */
  readonly sectionHeight: number;
  readonly ratio: number;
  readonly viewportHeight: number;
}

/**
 * `scrollY` al que hay que ir para que el lector siga leyendo por donde iba.
 *
 * LA COTA NO ES DECORATIVA: es la misma garantía que `anchoredScrollY`
 * (`themeScrollAnchor.ts`) demuestra para el cambio de tema, y aquí hay que
 * volver a imponerla porque la fracción se multiplica por un alto DISTINTO del
 * que la produjo. El ancla la eligió `useActiveSectionKey` por contención del
 * centro del viewport, así que en el documento de partida el centro estaba
 * dentro de la sección; recortando el desplazamiento a `[−viewport/2,
 * alto − viewport/2]` el centro cae en `[0, alto]` respecto al inicio de la
 * sección de llegada, es decir DENTRO de ella, sea cual sea el alto nuevo. Sin
 * la cota, una sección que en el otro idioma midiera el doble podría dejar al
 * lector antes de que empiece o después de que acabe -- que es exactamente el
 * defecto que esta entrega arregla, con otro disfraz.
 *
 * El `Math.max(0, ...)` final es el borde del documento, no una tercera regla:
 * no existe scroll negativo.
 */
export function readingOffsetTarget(input: ReadingOffsetTargetInput): number {
  const { sectionTopDoc, sectionHeight, ratio, viewportHeight } = input;
  const medioViewport = viewportHeight / 2;
  const suelo = -medioViewport;
  const techo = Math.max(suelo, sectionHeight - medioViewport);
  const offset = Math.min(Math.max(ratio * sectionHeight, suelo), techo);
  return Math.max(0, sectionTopDoc + offset);
}

/**
 * Teclas cuyo comportamiento por defecto es desplazar el documento. Pulsar una
 * de ellas ES tomar el control del scroll, exactamente igual que una rueda o
 * un arrastre táctil.
 *
 * ES UNA COPIA DECLARADA de `SCROLL_KEYS` (`branchSettledCorrection.ts`), no
 * una lista nueva: la guarda de este fichero cubre el frame que la compartida
 * ya no cubre --se libera justo antes de aplicar la corrección--, así que las
 * dos tienen que entender por "desplazar" exactamente lo mismo o habría un
 * frame con otro criterio. La copia existe porque aquel módulo no exporta la
 * suya, y lo que impide que diverjan no es la memoria de quien escribió las
 * dos: es el candado de FUENTE que las compara elemento a elemento
 * (`LanguageSelector.test.tsx`). La salida limpia --exportar la lista, o mejor
 * el observador entero, desde `branchSettledCorrection.ts`-- queda declarada
 * como pendiente en el informe de esta entrega: toca un fichero que este
 * frente no podía modificar.
 */
const SCROLL_INTENT_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
  "Spacebar",
]);

/**
 * Empieza a observar si el lector toma el control del scroll. Devuelve la
 * función que retira los tres listeners y contesta si lo tomó.
 *
 * Escucha INTENCIÓN (`wheel`/`touchmove`/`keydown`) y NUNCA el evento
 * `scroll`, por el mismo motivo que la guarda compartida: el aterrizaje en el
 * fragmento, la restitución de una recarga y la propia corrección de este
 * fichero emiten `scroll`, así que escucharlo abortaría siempre y contra la
 * nada.
 *
 * Los tres listeners se retiran al leer la respuesta, y quien llama está
 * obligado a leerla también al desmontar (ver `useReadingOffsetLanding`): en
 * una pestaña oculta no hay frames, así que el `requestAnimationFrame` que
 * normalmente los suelta puede tardar en llegar todo lo que dure la pestaña.
 */
function watchScrollIntent(): () => boolean {
  let intent = false;

  function onIntent(): void {
    intent = true;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (SCROLL_INTENT_KEYS.has(event.key)) intent = true;
  }

  window.addEventListener("wheel", onIntent, { passive: true });
  window.addEventListener("touchmove", onIntent, { passive: true });
  window.addEventListener("keydown", onKeyDown);

  return () => {
    window.removeEventListener("wheel", onIntent);
    window.removeEventListener("touchmove", onIntent);
    window.removeEventListener("keydown", onKeyDown);
    return intent;
  };
}

/** Diferencia por debajo de la cual una corrección de scroll no es observable
 *  y sí lo es su coste (un evento `scroll` sintético que despierta a
 *  `useScrolled`/`useNavDetach`/`BackToTop`). Mismo umbral y mismo motivo que
 *  `restoreReadingAnchor` (`themeScrollAnchor.ts`). */
const READING_OFFSET_EPSILON_PX = 1;

/**
 * Coloca al lector en su punto de lectura, y lo vuelve a colocar UN frame
 * después si algo lo ha movido mientras tanto. Devuelve la función que suelta
 * la guarda de intención de ese frame, o `null` si no llegó a armarse.
 *
 * LA SEGUNDA PASADA EXISTE POR UN VECINO CONCRETO, no por desconfianza:
 * `useFragmentLanding.ts` corrige el aterrizaje del fragmento con la misma
 * espera compartida (`branchSettledCorrection.ts`), así que su
 * `scrollIntoView({ block: "start" })` y esta corrección caen en el MISMO
 * frame. Cuál de los dos se aplica primero depende del orden en que React
 * ejecuta los efectos de dos componentes hermanos --la cabecera y la portada--
 * y eso no es un contrato del que deba depender el destino del lector. En vez
 * de competir por ese orden, esta corrección se aplica dos veces: en el frame
 * asentado y en el siguiente. La del frame siguiente llega SIEMPRE después que
 * el vecino, y no por suerte: un `requestAnimationFrame` pedido desde dentro
 * de un callback de frame se ejecuta en el frame siguiente, nunca en el que lo
 * pidió.
 *
 * ## LA GUARDA DE ESTA SEGUNDA PASADA ES UN HECHO SOBRE EL LECTOR, NO UNA
 * POSICIÓN CALCULADA (2026-09-07, la mitad de llegada del P1 de la crítica #20)
 *
 * Hasta esta entrega la condición era "la página está EXACTAMENTE donde el
 * aterrizaje en el fragmento la habría dejado", con ese punto calculado aquí
 * como `topDoc − scroll-margin-top`. La corrección no llegaba a aplicarse
 * NUNCA, y el motivo es que ese cálculo estaba incompleto: le faltaba el
 * `scroll-padding-top` del contenedor que desplaza.
 *
 * MEDIDO con sonda propia sobre el build servido de `b974fa2` (Chrome real sin
 * ventana, 1440x900, `deviceScaleFactor: 1`, tema fijado en `localStorage`,
 * envolviendo `window.scrollTo` y `Element.prototype.scrollIntoView` desde un
 * `addInitScript` para registrar quién mueve la página, cuándo y a dónde).
 * Cargando `/en?read=0.587#story` en claro:
 *
 *   t = 273,4 ms   scrollTo(1874,9)          <- primera pasada, correcta
 *   t = 273,5 ms   scrollIntoView(#story)    <- el vecino, MISMO frame
 *                  topDoc 900, scroll-margin-top 64px  ->  y = 772
 *   (la segunda pasada corre y se abstiene: su cuenta daba 900 − 64 = 836)
 *
 * Los 64 px que faltaban son EXACTAMENTE otro desfase de cabecera, y están en
 * `GlobalStyles.tsx`: además del `scroll-margin-top` de las secciones,
 * `html` declara `scroll-padding-top: calc(var(--nav-height) + var(--nav-gap))`
 * (WCAG 2.4.11, para el scroll que induce el foco por teclado). Un
 * `scrollIntoView` alinea el borde con margen del destino contra la región de
 * visualización del contenedor, que es su caja YA descontado el
 * `scroll-padding`: el desfase efectivo es la SUMA de los dos, 128 px. Es el
 * mismo 128 que la tabla de `useFragmentLanding.ts` lleva escrito como
 * "correcto" desde la crítica #11, atribuido allí a una sola de las dos
 * propiedades. Comprobado en las OCHO combinaciones de la sonda (dos temas x
 * cuatro secciones): en las ocho, la página acaba en `topDoc − 128`.
 *
 * POR QUÉ NO SE ARREGLA SUMANDO EL SEGUNDO TÉRMINO. Sería la tercera copia del
 * mismo número --el CSS, el `scroll-margin-top` que ya se leía, y ahora el
 * `scroll-padding-top`--, y la próxima propiedad que el navegador meta en ese
 * cálculo volvería a dejar la guarda muda sin que nada se pusiera rojo. El
 * defecto no es que faltara un sumando: es que la condición era una FÓRMULA
 * sobre dónde aterriza otro módulo.
 *
 * LA CONDICIÓN AHORA es la misma que usa el programador compartido para
 * decidir si sigue teniendo permiso: que el lector no haya tomado el control
 * del scroll (`wheel`/`touchmove`/tecla que desplaza) durante ese frame. Es un
 * hecho observable sobre una persona, no una cuenta sobre la geometría, así
 * que no puede desincronizarse de ningún CSS. Un gesto humano en ese frame
 * cancela la segunda pasada; lo que mueva la página sin gesto --el vecino, o
 * cualquier otro que llegue después-- se deshace. La guarda compartida cubre
 * la ventana grande (los ~200 ms hasta el frame asentado) y se suelta justo
 * antes de aplicar; ésta cubre el único frame que queda después de ella.
 *
 * SIGUE SIN PODER APLICARSE DOS VECES SEGUIDAS AL MISMO SITIO: si la página ya
 * está en el destino, la comparación contra el propio destino (la única cuenta
 * que queda, y es sobre un número de este fichero) se salta el `scrollTo` y no
 * emite ningún evento `scroll` sintético.
 */
function applyReadingOffset(offset: ReadingOffset): (() => boolean) | null {
  const target = readingOffsetScrollY(offset);
  if (target === null) return null;
  if (Math.abs(target - window.scrollY) >= READING_OFFSET_EPSILON_PX) {
    window.scrollTo({ top: target, behavior: "instant" });
  }
  if (typeof window.requestAnimationFrame !== "function") return null;
  const readIntent = watchScrollIntent();
  window.requestAnimationFrame(() => {
    if (readIntent()) return;
    const segundo = readingOffsetScrollY(offset);
    if (segundo === null) return;
    if (Math.abs(segundo - window.scrollY) < READING_OFFSET_EPSILON_PX) return;
    window.scrollTo({ top: segundo, behavior: "instant" });
  });
  return readIntent;
}

/**
 * El destino en coordenadas de documento, medido AHORA. `null` si la sección
 * que nombra la URL no existe en la rama montada -- que es un estado legítimo,
 * no un error: el fragmento puede pertenecer a un elemento que solo monta una
 * de las dos ramas de tema.
 *
 * `behavior: "instant"` en quien llama, nunca `"auto"`: esto es una corrección
 * de colocación, y `"auto"` resolvería al `scroll-behavior: smooth` global de
 * `GlobalStyles.tsx` -- un viaje animado de miles de píxeles, que es el defecto
 * que la Task 17 midió y retiró.
 */
function readingOffsetScrollY(offset: ReadingOffset): number | null {
  const el = document.getElementById(offset.id);
  if (el === null) return null;
  const rect = el.getBoundingClientRect();
  /* A más de una pantalla de la sección no hay lectura posible: la URL se
     escribió a mano y vale el destino del ancla. */
  if (Math.abs(offset.ratio) * rect.height > rect.height + window.innerHeight) {
    return null;
  }
  return readingOffsetTarget({
    sectionTopDoc: rect.top + window.scrollY,
    sectionHeight: rect.height,
    ratio: offset.ratio,
    viewportHeight: window.innerHeight,
  });
}

/**
 * Una sola vez por DOCUMENTO, y por eso vive en el módulo y no en un `useRef`:
 * este componente se monta dos o tres veces a la vez (la barra, la hoja móvil,
 * y cualquier cabecera que lo incluya), y las tres compartirían el mismo punto
 * de lectura de la URL. Mismo patrón y mismo porqué que `restorationConsumed`
 * en `useReloadLanding.ts`: una variable de módulo dura exactamente lo que
 * dura el documento, y una carga nueva trae un módulo nuevo.
 */
let readingOffsetConsumed = false;

/**
 * Reinicia el guard de módulo. EXISTE SOLO PARA LOS CANDADOS, igual que
 * `resetReadingRestorationForTests` (`useReloadLanding.ts`) y con el mismo
 * aviso: en el sitio real un documento nuevo trae un módulo nuevo y esta
 * función no haría falta, pero jsdom reutiliza el módulo entre los casos de un
 * mismo fichero de test.
 */
export function resetLanguageReadingOffsetForTests(): void {
  readingOffsetConsumed = false;
}

/**
 * Reescribe la entrada de historial ACTUAL con la URL ya limpia, sin añadir
 * ninguna: `replaceState`, nunca `pushState`. El «atrás» sigue llevando a la
 * página desde la que se pulsó el idioma, igual que antes de esta entrega.
 *
 * SE LE PASA `history.state` Y NO `null`, y es la misma decisión --con el mismo
 * porqué-- que `useHashHistorySeal.ts` documenta con la fuente de Next delante
 * (`app-router.js:268`): el parche que Next pone sobre `replaceState` sale por
 * su atajo cuando el estado ya lleva `__NA`, así que esto no despacha ninguna
 * acción del enrutador y no re-renderiza. Pasar `null` haría lo contrario --
 * `copyNextJsInternalHistoryState` + `applyUrlFromHistoryPushReplace` -- para
 * sincronizar una URL que aquí NO cambia de ruta: solo pierde una consulta y un
 * fragmento, y este repo no lee ninguna de las dos por los hooks de Next
 * (censo: cero usos de `useSearchParams`; `usePathname()` devuelve lo mismo
 * antes y después).
 *
 * NO PISA EL SELLO DE HISTORIAL DEL 2026-09-08 y está medido, no supuesto:
 * `replaceState` no dispara `hashchange` --ni en la plataforma ni aquí--, así
 * que retirar el fragmento por esta vía no despierta a `useHashHistorySeal`; y
 * la entrada sigue sellada después, porque el estado que se reescribe es el que
 * ya tenía. Las dos cosas se comprueban en el candado de navegador, contando
 * los `hashchange` del documento y leyendo `history.state?.__NA` tras la
 * llegada.
 */
function replaceUrl(url: string): void {
  window.history.replaceState(window.history.state, "", url);
}

/**
 * Consume el punto de lectura de la URL de llegada, y CONSUME TAMBIÉN LA URL.
 *
 * LO QUE ARMA LA CORRECCIÓN ES EL PARÁMETRO, no la fracción utilizable
 * (`cleanUrlRef` y no `offsetRef`), y la asimetría es deliberada: una fracción
 * que no se puede interpretar --`?read=hola`, `?read=12`, la que escribe
 * cualquiera a mano-- se ignora igual que antes, pero la instrucción de llegada
 * se gasta lo mismo. Si no, una URL hostil se quedaría re-aplicando su
 * fragmento en cada recarga para siempre, que es la mitad gruesa del mismo
 * defecto. Con la fracción inservible, `apply` no hace nada y la carga se
 * comporta como cualquier otra con fragmento; lo único que cambia es que la
 * barra de direcciones deja de arrastrar una instrucción ya cumplida.
 *
 * SE CONSUME EN `onFinish` Y NO EN `apply`, y eso cubre las DOS salidas del
 * programador compartido con una sola línea: se aplicó la corrección, o el
 * lector tomó el control del scroll y se abortó. En los dos casos la
 * instrucción está gastada -- en el segundo, porque quien conduce ya es otro.
 * Lo que NO la gasta es el desmontaje ni el cambio de rama: ahí la limpieza del
 * programador vuelve sin llamar a `onFinish`, y la corrección se rearma contra
 * el maquetado nuevo con la URL todavía intacta.
 *
 * ESPERA A LA RAMA EFECTIVA con el mecanismo compartido y no con uno propio
 * (`branchSettledCorrection.ts`): bajo `output: "export"` el primer render es
 * siempre la rama clara, así que medir la geometría de la sección antes de que
 * monte la rama que va a quedarse daría un destino calculado sobre un
 * documento que ya no existe -- el defecto que ese módulo documenta con sus
 * cifras. La guarda de intención humana viene con él: si el lector se pone a
 * desplazar mientras tanto, esta corrección no llega a aplicarse nunca.
 *
 * EL FRAGMENTO Y EL PARÁMETRO SE LEEN UNA SOLA VEZ, en la primera pasada del
 * efecto, por el mismo motivo que `useFragmentLanding` captura su hash una
 * sola vez: un cambio de tema media hora después no puede volver a mandar al
 * lector al punto de lectura de la carga.
 *
 * LA LIMPIEZA SE COMPONE en vez de devolver la del programador compartido tal
 * cual: la guarda de intención del frame extra (ver `applyReadingOffset`) la
 * arma este fichero, así que este fichero la suelta también al desmontar. Sin
 * esto, una pestaña oculta --donde el `requestAnimationFrame` que normalmente
 * la suelta puede no llegar en mucho rato-- se quedaría con tres listeners
 * vivos. Mismo criterio que el "cero listeners permanentes" del módulo
 * compartido.
 */
function useReadingOffsetLanding(branchKey: string): void {
  const offsetRef = useRef<ReadingOffset | null | undefined>(undefined);
  const cleanUrlRef = useRef<string | null | undefined>(undefined);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (cleanUrlRef.current === undefined) {
      cleanUrlRef.current = urlWithoutReadingOffset(
        window.location.pathname,
        window.location.search,
      );
      offsetRef.current = parseReadingOffset(
        window.location.search,
        window.location.hash,
      );
    }
    const cleanUrl = cleanUrlRef.current;
    if (cleanUrl === null || finishedRef.current || readingOffsetConsumed)
      return;
    if (!isMountedBranchEffective(branchKey)) return;

    const offset = offsetRef.current ?? null;
    let releaseIntent: (() => boolean) | null = null;
    const cancel = scheduleBranchSettledCorrection({
      settleMs: FRAGMENT_LANDING_SETTLE_MS,
      onFinish: () => {
        finishedRef.current = true;
        readingOffsetConsumed = true;
        replaceUrl(cleanUrl);
      },
      apply: () => {
        if (offset === null) return;
        releaseIntent = applyReadingOffset(offset);
      },
    });

    return () => {
      cancel();
      if (releaseIntent !== null) releaseIntent();
    };
  }, [branchKey]);
}

/**
 * La URL del otro idioma CON el punto de lectura, o `null` si esta pulsación no
 * puede refinarse y hay que dejar que el enlace navegue a su `href` de siempre.
 *
 * Se exige que el ancla medida ahora sea la MISMA sección que el `href` ya
 * anunciaba. No es prudencia: son dos módulos con conjuntos de candidatas
 * distintos a propósito -- `useActiveSectionKey` solo mira las secciones de la
 * navegación y contesta `null` en el hero, mientras que `captureReadingAnchor`
 * mira toda `section[id]` de primer nivel para poder anclar también ahí (los
 * dos lo declaran en sus docblocks). Con el lector en el hero, el primero dice
 * `null` y el segundo diría `hero`: componer la URL con lo que diga el segundo
 * convertiría un enlace que hoy lleva a la portada del otro idioma en un salto
 * a una sección. Si no coinciden, no se refina.
 */
function refinedLanguageHref(
  path: string,
  sectionId: string | null,
): string | null {
  if (sectionId === null) return null;
  const anchor = captureReadingAnchor();
  if (anchor === null || anchor.id !== sectionId) return null;
  const ratio = readingOffsetRatio(anchor);
  if (ratio === null) return null;
  return languageHref(path, sectionId, ratio);
}

/** Las páginas legales no tienen sección activa: se mide al pulsar. */
function legalSection(): string | null {
  return window.scrollY > 0 ? (captureReadingAnchor()?.id ?? null) : null;
}

/**
 * El único punto donde este componente navega por su cuenta, y solo para
 * añadir al destino algo que el `href` no puede llevar: el punto de lectura,
 * que solo existe en el instante del click (ver el docblock de
 * `languageHref`).
 *
 * SE RESPETA TODO LO QUE NO ES UNA PULSACIÓN NORMAL. Un click con botón
 * secundario o con modificador (abrir en pestaña nueva, en ventana nueva,
 * descargar) no se toca: ahí el navegador usa el ATRIBUTO `href`, que sigue
 * siendo el destino honesto de siempre --la misma página en el otro idioma, en
 * la sección que se está leyendo-- y esa persona ha pedido explícitamente otra
 * cosa que el resto de la sesión. La pulsación con teclado SÍ pasa por aquí:
 * un `Enter` sobre un enlace enfocado despacha un evento `click` normal.
 *
 * EL CONTRATO CON `next/link`, comprobado en su fuente y no supuesto
 * (`node_modules/next/dist/client/app-dir/link.js`: llama al `onClick` del
 * consumidor y, justo después, `if (e.defaultPrevented) return;` antes de
 * navegar). Por eso basta con `preventDefault()` para que el enlace se aparte.
 * Y SI ALGÚN DÍA DEJARA DE CUMPLIRSE, la degradación es la correcta: se
 * navegaría al `href` sin fracción, es decir al inicio de la sección, que es
 * exactamente lo que este sitio hacía antes de esta entrega.
 *
 * `window.location.assign` y no el router: el salto entre idiomas es una
 * navegación de DOCUMENTO completo de todas formas --`/` y `/en` cuelgan de
 * dos raíces distintas desde el 2026-09-06 (`app/(es)/layout.tsx` y
 * `app/en/layout.tsx`), así que el App Router no puede hacerla de cliente--,
 * y es además el mecanismo que este repo ya usa para navegar desde código
 * (`Contact.tsx`). Nada se pierde y el destino queda en la barra de
 * direcciones, copiable y compartible, igual que el del atributo.
 */
function handleLanguageClick(
  event: MouseEvent<HTMLAnchorElement>,
  path: string,
  sectionId: string | null,
): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const refined = refinedLanguageHref(path, sectionId);
  if (refined === null) return;
  event.preventDefault();
  window.location.assign(refined);
}

/*
 * DE CONMUTADOR EN MEMORIA A NAVEGACIÓN REAL (2026-08-18).
 *
 * Hasta esta entrega los dos controles eran `<button>` que llamaban a
 * `i18n.changeLanguage()`: el idioma cambiaba en memoria y la URL no se movía.
 * Tres críticas seguidas midieron las consecuencias, que son todas la misma
 * causa: el inglés no tenía dirección. No se podía compartir (quien recibía el
 * enlace veía castellano), no se podía marcar, ningún buscador lo veía, y el
 * botón Atrás no deshacía el cambio porque no había ninguna entrada de
 * historial que deshacer.
 *
 * Ahora cada control es un `<a href>` a la MISMA página en el otro idioma. Con
 * eso, las cuatro cosas se arreglan a la vez y ninguna necesita código propio:
 * las da el navegador por el hecho de ser un enlace. Se conserva `next/link`
 * (no un `<a>` pelado) para que el salto entre `/` y `/en` sea una navegación
 * de cliente, sin recarga -- el mismo criterio que ya usa el pie para sus
 * destinos internos.
 *
 * `prefetch={false}` por el MISMO motivo documentado en `Footer.tsx`: bug
 * abierto de Next 16 en export estático (vercel/next.js #85374 y #92341,
 * reproducido en 16.2.11, Task 28) -- el nombre de fichero que pide el
 * prefetch de segmento RSC no coincide con el que genera `output: "export"`,
 * así que el prefetch SIEMPRE devuelve 404. El click navega igual (Next cae al
 * fetch de página completa); lo único que evita esta prop es el ruido de 404.
 *
 * ACCESIBILIDAD, y qué cambia respecto al widget anterior:
 *   - `role="group"` + `aria-label` en el envoltorio se conservan tal cual
 *     (Tarea 1, punto 2 del brief): sin ellos un lector de pantalla anuncia
 *     dos controles sueltos sin decir a qué pertenecen. Reutiliza
 *     `Common.Lang.title`, la misma clave que ya nombra este control en la
 *     hoja móvil (`NavSheet.tsx`) -- ningún string nuevo.
 *   - `aria-pressed` SE RETIRA y lo sustituye `aria-current`. No es un cambio
 *     de gusto: `aria-pressed` pertenece al rol `button` (estado
 *     activado/desactivado de un conmutador) y no está permitido en un enlace;
 *     el estado correcto para "de este conjunto de enlaces, éste es el de la
 *     página en la que estás" es `aria-current`.
 *   - `hrefLang` declara el idioma del DESTINO y `lang` el del propio texto
 *     del enlace ("Español" / "English", cada uno escrito en su idioma): sin
 *     el segundo, un lector de pantalla en castellano pronuncia "English" con
 *     fonética española.
 *
 * `usePathname()` y no una prop: este componente se monta desde `Navbar`,
 * `NavSheet` y `LegalHeader`, y ninguno de los tres sabe en qué ruta está --
 * habría que enhebrar la misma prop por los tres. `resolveRoute` casa la ruta
 * de forma EXACTA contra las seis conocidas, así que el `href` que se hornea
 * en el prerenderizado y el que calcula el navegador coinciden siempre,
 * incluida la 404 (ver el docblock de `resolveRoute`).
 */
export function LanguageSelector(): ReactElement {
  const { t, i18n } = useTranslation("common");
  const pathname = usePathname();
  const { themeName } = useTheme();

  /* La otra mitad del punto de lectura: esta es la que lo CONSUME al llegar.
     Vive aquí y no en un hook propio junto a `useFragmentLanding` porque el
     fichero que promete el destino es el que tiene que cumplirlo -- y porque
     este componente es el único que se monta en las dos puntas del viaje. */
  useReadingOffsetLanding(themeName);

  /* Una ruta no reconocida (la URL rota que sirve la 404) no pertenece a
     ninguna página del sitio: desde ahí, el selector lleva a la portada del
     idioma elegido, que es el único destino que existe con seguridad. */
  const current = resolveRoute(pathname ?? "");
  const routeKey = current?.key ?? "home";

  /* La MISMA fuente de verdad que ya decide `aria-current="location"` en la
     barra y en la hoja móvil (`Navbar.tsx`/`NavSheet.tsx`): lo que la
     navegación anuncia como "estás aquí" es exactamente lo que el cambio de
     idioma conserva, sin un segundo criterio que pueda divergir del primero.
     Es además un singleton de módulo, así que las dos o tres copias montadas
     de este componente (barra, hoja móvil, cabecera legal) no duplican ni un
     listener. Fuera de la home no hay ninguna de esas secciones en el DOM y
     devuelve `null` por su propio contrato: en las legales y en la 404 el
     `href` queda byte a byte como estaba. */
  const readingSection = useActiveSectionKey();

  return (
    <ScLanguageSelector
      role="group"
      aria-label={t("Common.Lang.title")}
    >
      {LANGUAGES.map((lng: Locale) => {
        const active = i18n.language === lng;
        const path = routePath(routeKey, lng);
        return (
          <ScLanguageButton
            key={lng}
            href={languageHref(path, active ? null : readingSection)}
            onClick={(event) => {
              if (active) return;
              handleLanguageClick(
                event,
                path,
                routeKey === "home" ? readingSection : legalSection(),
              );
            }}
            prefetch={false}
            hrefLang={lng}
            lang={lng}
            $active={active}
            aria-current={active ? "true" : undefined}
            title={t(`Common.Lang.${lng}.title`)}
          >
            {t(`language.${lng}`)}
          </ScLanguageButton>
        );
      })}
    </ScLanguageSelector>
  );
}
