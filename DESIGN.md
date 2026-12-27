# DESIGN.md

Sistema visual de **vti** desde el 2026-12-22: la landing **E · Tres materias**. Describe el código, no una aspiración. El diseño anterior (escenas por tema y decks) está en el historial de este fichero, antes de esa fecha.

## 1. La idea

Cada pilar está hecho de su propia materia, y la materia dice qué se hace en él:

| Pilar | Materia | Letra | Pieza |
| --- | --- | --- | --- |
| Aprender | Papel recortado y hoja pautada | Bricolage Grotesque | `Features/Learn.tsx` |
| Imaginar | Serigrafía de dos planchas | Anton | `Features/Imagine.tsx` |
| Jugar | Pixel art de 16 bits | Jersey 10 | `Features/Play.tsx` |

La portada junta las tres en `VOID · TO · INFINITE`, con el lienzo repartido 36 · 27 · 36 por ciento. Las tres materias no se mezclan dentro de una misma pieza de texto.

Referencia aprobada: tableros «E · Tres materias» y «E · Tres materias · oscuro» en Penpot. Los másteres del arte y su exportación están en `assets/landing-e/`.

## 2. Temas

**Un solo árbol.** El tema cambia tintas e imágenes; nunca la estructura, el texto ni las medidas. La página mide lo mismo en claro y en oscuro.

- Los colores son variables `--e-*` declaradas en `GlobalStyles` bajo `:root` y `:root[data-theme="dark"]`. El script de arranque pone `data-theme` antes de pintar, así que no hay parpadeo.
- Los componentes leen `materia.<rol>` (`var(--e-…)`), no el tema de React.
- Cada imagen por tema se escribe dos veces, con `loading="lazy"`; la del otro tema queda en `display: none` y el navegador no la descarga. Los fondos usan `skinImage()`.

## 3. Color

Fuente única: `src/theme/tokens/materia.ts`, en OKLCH. `semantic.ts` pone nombre a los mismos valores para la interfaz (legales, 404, formulario). `color.ts` solo conserva los colores de aviso y error.

| Rol                       | Uso                                         |
| ------------------------- | ------------------------------------------- |
| `ink`, `body`, `violet`   | Titulares, texto y acento sobre papel       |
| `paper`, `card`, `canvas` | Hoja, cuadro de diálogo y lienzo            |
| `plateA`, `plateB`        | Planchas de la serigrafía                   |
| `sky`                     | Fondo del nivel pixel                       |
| `glass`, `edge`, `solid`  | Barra flotante, su borde y su versión opaca |
| `accent`                  | Anillo de foco                              |

`materiaInk` son las tintas impresas que no cambian con el tema.

**Contraste.** Todo texto cumple 4,5:1, o 3:1 desde 24 px (18,66 px en negrita), medido contra lo que tiene detrás. `pnpm check:text-contrast` lo comprueba en `ci` con un censo medido en Chrome; después de cambiar el arte o la composición se vuelve a medir con `--update`. El rótulo pixel lleva un contorno oscuro: su contraste es con el contorno.

## 4. Tipografía

Cuatro familias con `next/font`: Plus Jakarta Sans para la interfaz (`fontBody`) y una por materia (`fontPaper`, `fontPrint`, `fontPixel`).

Escala de la interfaz (`src/theme/tokens/type.ts`):

7 variantes (`h1`, `h2`, `wordmark`, `body`, `bodySm`, `caption`, `overline`), cada una con `size`/`weight`/`lineHeight`/`tracking`.

La letra de la portada son los roles de `type.canvas`, medidos a 1440. Los rótulos (`title`, `learn`, `imagine`…) crecen con el lienzo sin tope; la lectura (`text`, `lead`, `list`, `intro`, `stop`) para en 1,2 veces su valor, para no despegarse de la barra y del formulario en pantallas grandes. Todos llevan un suelo en `rem`: sin él, ampliar la letra del navegador no los ampliaría. El título de la portada es la única excepción: es un rótulo ajustado al ancho.

Bajo `enlarged` (`max-width: 17em`, 320 px con la letra al 200 %) el texto se parte con guion y el fondo de la portada se agranda.

## 5. Medidas

- `--s`: un píxel del diseño a 1440 (`100vw / 1440`). `--u`: la unidad del arte; en pantallas estrechas cada sección la agranda. `--m`: margen lateral.
- Espaciado fijo: `space[n]`; relleno lateral: `inlineSpace[n]` (se acota al ancho, para que el texto al 200 % no estrangule la columna). Dentro de un titular se usa `em`.
- Un solo corte de composición: `64em`.

## 6. Movimiento

**La rueda desliza la página.** Cada giro la mueve durante 1200 ms con una salida exponencial en vez de un salto (`src/motion/smoothWheel.ts`, script en línea del `<head>`, sin dependencias). El toque, el teclado, la barra de scroll, el zoom, el scroll lateral, las cajas con scroll propio, la hoja de navegación abierta y `prefers-reduced-motion` siguen siendo del navegador, y cualquier otra entrada lo detiene. Decisión del dueño (2026-12-27): sustituye a la D1 de la spec del 2026-08-04, que prohibía interceptar la rueda. El destino es el mismo que sin el script: no hay anclas ni topes.

Lo demás es solo parallax, solo CSS y solo `translate`: `drifts` (la capa se mueve mientras cruza la pantalla) y `leaves` (la portada se va a distintas velocidades). Van dentro de `prefers-reduced-motion: no-preference` y de `@supports (animation-timeline: view())`. Sin soporte, la página se ve completa y quieta; no hay alternativa en JavaScript porque el movimiento es decorativo.

Nada se oculta a la espera de una animación. `scroll-snap` sigue prohibido (regla 19 de `RULES.md`).

Las transiciones de la interfaz usan `motion.duration` y `motion.easing`.

## 7. Capas

`scenes/materia/Layers.tsx` pinta láminas colocadas en unidades del diseño; cada sección declara las suyas en su `*.layers.ts`. Todo el arte lleva `alt=""`.

Orden de la página: cada sección se apoya en la anterior con `z-index` 1-4, siempre por debajo de `zIndex.stickyNav` (100).

Presupuesto del arte, vigilado por `assets-budget.test.ts`: 1,5 MB en claro y 3 MB en oscuro. El mismo test avisa de imágenes que nadie pide.

## 8. Barra

Cristal flotante: `blur(14px) saturate(1.3)` sobre `glass` al 68 % de opacidad. Con «reducir transparencia» sube al 88 % (decisión del dueño, 2026-12-22). Sin `backdrop-filter` usa `solid`.

## 9. Consecuencias del reset global

`GlobalStyles` declara `svg { width: 100% }` e `img { object-fit: cover }`. Un `<svg>` en línea declara su `width`, `height` y `flex: none`.
