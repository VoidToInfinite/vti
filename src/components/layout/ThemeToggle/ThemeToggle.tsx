"use client";

import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { NAVBAR_LABEL_QUERY } from "@/components/layout/Navbar/navbarContainer";
import { IconButton } from "@/components/ui/IconButton/IconButton";
import { useTheme } from "@/theme/ThemeProvider";
import { IconMoon, IconSun } from "./ThemeIcons";

// Migrado a IconButton (área táctil 44px, hover-lift, prefers-reduced-motion
// y disabled/aria-disabled se heredan de Button vía IconButton, no se
// reescriben aquí — ver IconButton.tsx).
//
// CAMBIO DE CONVENCIÓN (2026-07-26): hasta hoy el icono mostraba el tema
// DESTINO (luna estando en claro). A partir de ahora muestra el tema ACTIVO
// (sol en claro, luna en oscuro) — lectura directa sin traducción mental,
// icono = lo que ves ahora, no lo que vas a activar. El aria-label/title
// siguen describiendo la ACCIÓN (mismas claves i18n
// Common.ThemeToggle.switchToDark/switchToLight).
//
// LA ETIQUETA DECLARA LAS DOS COSAS (crítica externa #9, punto 5, evaluador
// Nielsen H6). El hallazgo: el icono anunciaba el tema ACTUAL y la etiqueta
// la acción CONTRARIA, así que quien percibía los dos canales a la vez -- un
// sol y un texto que dice "oscuro" -- recibía dos mensajes que se
// contradicen, sin nada que dijera cuál de los dos describe el estado y cuál
// la consecuencia de pulsar. La convención del icono NO se revierte: es una
// decisión declarada de 2026-07-26, con su motivo escrito, y una crítica que
// señala una AMBIGÜEDAD no es una medición que tumbe la decisión que la
// causó. Lo que se corrige es la mitad que sí puede desambiguar sin perder
// nada: el VALOR de las dos claves pasa de la acción sola ("Cambiar a tema
// oscuro") a estado + acción ("Tema claro activo: cambiar a tema oscuro").
// Ahora el icono ilustra la primera mitad de su propia etiqueta en vez de
// contradecir la segunda, y quien solo oye el nombre accesible se entera
// además de en qué tema está -- un dato que este control no daba por ningún
// canal a quien no ve la pantalla.
//
// Sin claves nuevas y sin componer frases por concatenación: cada idioma
// escribe su oración entera en su propio JSON (una concatenación
// "estado" + ": " + "acción" impondría el orden y la puntuación del español
// a todos los idiomas futuros). El nombre de las claves sigue siendo el de la
// ACCIÓN, que es lo que el control hace.
//
// Sin `disabled`: un botón que se deshabilita al pulsarlo pierde el foco.
/**
 * Hueco del conmutador, y SU SALIDA SIN JAVASCRIPT (crítica externa #10,
 * hallazgo A, P1).
 *
 * El hallazgo, medido con `javaScriptEnabled: false` real -- deshabilitación
 * del motor, no bloqueo de los `*.js` --: este botón se pinta visible y con
 * aspecto activo mientras `data-theme` ni siquiera existe en el `<html>` y
 * ningún manejador puede correr. `requestThemeChange` es JavaScript de cabo a
 * rabo (`toggleTheme` del `ThemeProvider`), así que
 * pulsar no hacía nada y nada lo explicaba. Sin JavaScript el sitio se sirve
 * SIEMPRE en claro: no hay ningún
 * segundo tema al que se pueda llegar, ni por enlace ni por ruta.
 *
 * Por eso se OCULTA en vez de avisar: un `<noscript>` como el del formulario
 * de contacto (`ScNoscriptNote`, `Contact.tsx`) existe allí porque hay una
 * salida real que ofrecer -- la dirección de correo --; aquí no hay ninguna.
 * Un botón que no puede hacer su única acción es peor que su ausencia, y la
 * página completa sigue siendo legible en claro sin él.
 *
 * ENVOLTORIO PROPIO, no `styled(IconButton)`, y no es preferencia de estilo:
 * es el precedente literal de `ScSheetTriggerSlot` (`NavSheet.tsx`), que
 * resuelve este mismo problema para el disparador de la hoja. Conmutar el
 * `display` desde una capa `styled(IconButton)` dependería del orden de
 * inyección de tres clases encadenadas (ScButton -> ScSquare -> la capa
 * nueva), y `ScButton` declara `display: inline-flex` con la misma
 * especificidad. Un envoltorio con su propio `display` no depende de ninguna
 * cascada ajena: si no genera caja, el botón no existe, sea cual sea el CSS
 * del botón.
 *
 * CON JavaScript no cambia NADA: `inline-flex` sin más declaraciones, dentro
 * de un `ScActions` que ya es flex -- misma caja que ocupaba el botón por sí
 * solo, mismo foco y mismo orden de tabulación (un `<span>` sin `tabindex` no
 * entra en la secuencia). `@media (scripting: none)` es el mecanismo ya
 * sancionado en el repo para este caso (`GlobalStyles.tsx` con
 * `[data-revealed]`, `auraStagger`/`eyeStagger`); un navegador sin soporte del
 * feature ignora el bloque entero y se queda con el comportamiento de siempre.
 *
 * El gancho de test (`data-theme-toggle`) va en el envoltorio y no en el
 * `IconButton` por el mismo motivo que documenta `NavSheetTrigger`: un `data-*`
 * sobre un COMPONENTE tendría que declararse en la interfaz de props de un
 * primitivo compartido de `ui/`; sobre un elemento del DOM no hace falta nada.
 */
const ScThemeToggleSlot = styled.span`
  display: inline-flex;

  /* Sin JavaScript no hay tema que conmutar: ver el docblock de arriba. */
  @media (scripting: none) {
    display: none;
  }
`;

/**
 * ESTADO DESDE EL 2026-09-13: EL RÓTULO SE RETIRÓ Y ESTE BLOQUE SE QUEDÓ SIN
 * NADA QUE ACOMODAR. El dueño retiró el rótulo visible (`ScThemeToggleLabel`) y
 * el conmutador vuelve a ser solo icono a cualquier ancho, pero la regla de
 * contenedor de abajo sigue viva: desde `NAVBAR_LABEL_QUERY` (contenedor de
 * 72em, unos 1.200 px de viewport con la raíz por defecto) ensancha el botón
 * con `width: auto`, `padding-inline` y `gap`, y apaga con `box-shadow: none` el
 * anillo de descubribilidad de `IconButton`, que existe precisamente para los
 * botones de solo icono. No se ha medido en navegador qué se ve hoy en ese
 * régimen, y retirarlo o conservarlo es decisión pendiente del dueño. Todo lo
 * que sigue es la historia del rótulo, que es lo que justificaba este bloque.
 *
 * EL CONMUTADOR DEJA DE SER SOLO UN ICONO EN PANTALLAS ANCHAS (crítica externa
 * #18, hallazgo O-3).
 *
 * EL HALLAZGO: este control era 44x44 de icono puro -- con su `aria-label`
 * correcto, pero sin una sola palabra en pantalla -- mientras su vecino de la
 * misma fila, el selector de idioma, lleva sus dos rótulos escritos («ES»,
 * «EN»). Un icono solo obliga a adivinar o a pasar el cursor por encima, y el
 * gesto de pasar el cursor no existe en táctil ni para quien navega con
 * teclado.
 *
 * DESDE 75em (1200 px con la raíz por defecto, o sea `xl`) Y NO ANTES, y la
 * cifra sale de medir, no de elegir: la
 * fila tiene 446 px de holgura total a partir de 1200 px (donde el contenido
 * topa en `containerMax` y deja de crecer), 238 px a 992 px y 32 px a 768 px
 * -- y en la misma entrega la barra gasta 156 px de esa holgura en el quinto
 * destino de sección desde 992 px (ver `navigation.ts`). El rótulo pide unos
 * 80 px más: a 1200 px sobran de largo, a 992 px se comerían casi todo lo que
 * queda tras el quinto enlace, y a 768 px la marca ya se recorta hoy. Por eso
 * los dos umbrales son distintos -- `lg` para el destino, `xl` para el rótulo
 * --: cada uno entra donde su propia medición dice que cabe.
 *
 * Y LA CONSULTA ES DE CONTENEDOR (`@container`), NO DE VENTANA (`@media`): la
 * segunda variable de esta cuenta es el tamaño de fuente, y una consulta de
 * contenedor sí lo tiene en cuenta -- con la raíz del documento al 200 % este
 * rótulo se retira solo, porque a ese tamaño la fila no tiene sitio para él a
 * ningún ancho hasta 1440 px (medido; la tabla y el porqué del mecanismo
 * viven en `Navbar/navbarContainer.ts`, que declara el nombre y los dos
 * umbrales para que la barra y este componente no puedan divergir).
 *
 * `styled(IconButton)` Y `&&`, no una capa suelta: `ScSquare` (`IconButton`)
 * declara `width`, `padding` y `gap` con especificidad de una clase, así que
 * una segunda clase encadenada empataría con ella y el resultado dependería
 * del orden de inyección -- justo lo que el docblock de `ScThemeToggleSlot`
 * (arriba) evita para el `display`. `&&` duplica la clase propia y sube la
 * especificidad a (0,2,0), que gana siempre y sin depender de nada. Componer
 * sobre `IconButton` en vez de re-declarar un botón propio conserva de una
 * pieza TODO lo que ese primitivo ya decide (el suelo táctil de 44px, el
 * `aria-busy` que apaga la opacidad, la forma de botón bajo colores forzados)
 * -- copiarlas aquí sería la clase de duplicación que este repo ya paga en
 * `ScNavTrigger`, el único botón del sitio escrito a mano, que se quedó sin la
 * regla de colores forzados hasta la crítica #16.
 *
 * `box-shadow: none` en el régimen ancho NO es una pérdida: el anillo inset de
 * `IconButton` existe porque «un botón de solo icono en ghost es invisible en
 * reposo» (su propio docblock), y con el rótulo escrito al lado esa premisa ya
 * no se cumple -- la palabra es la afordancia, igual que en los dos enlaces de
 * idioma de al lado, que tampoco llevan anillo.
 */
const ScThemeToggleButton = styled(IconButton)`
  @container ${NAVBAR_LABEL_QUERY} {
    && {
      width: auto;
      padding-inline: ${({ theme }) => theme.data.inlineSpace[3]};
      gap: ${({ theme }) => theme.data.space[2]};
      box-shadow: none;
    }
  }
`;

export function ThemeToggle(): ReactElement {
  const { t } = useTranslation("common");
  const { themeName, toggleTheme } = useTheme();
  const isLight = themeName === "light";
  const label = isLight
    ? t("Common.ThemeToggle.switchToDark")
    : t("Common.ThemeToggle.switchToLight");

  return (
    <ScThemeToggleSlot data-theme-toggle>
      <ScThemeToggleButton
        /* `icon` recibe SOLO el glifo del tema activo desde el 2026-09-13,
           cuando se retiró el rótulo que viajaba junto a él por esta misma
           prop. Con eso decae también el pendiente de retiparla (`content`, o
           una prop `label` propia): el nombre vuelve a describir lo que se le
           pasa. El nombre accesible y el globo del cursor llegan por
           `aria-label` y `title`. */
        icon={isLight ? <IconSun /> : <IconMoon />}
        onClick={toggleTheme}
        aria-label={label}
        title={label}
      />
    </ScThemeToggleSlot>
  );
}
