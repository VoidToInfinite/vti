import { css, keyframes, type RuleSet } from "styled-components";
import { type } from "@/theme/tokens/type";
import { dark } from "@/theme/dark";
import { enlarged, wide } from "@/theme/tokens/grid";

const ART = "/e";

function urls(folder: string, names: readonly string[]): string {
  return names.map((name) => `url(${ART}/${folder}/${name}.webp)`).join(", ");
}

/** Imagen de fondo por tema. La que no aplica no se descarga. */
export function skinImage(
  names: string | readonly string[],
  property = "background-image",
): RuleSet {
  const list = typeof names === "string" ? [names] : names;
  return css`
    ${property}: ${urls("claro", list)};

    ${dark(`${property}: ${urls("oscuro", list)};`)}
  `;
}

export function sharedImage(name: string): string {
  return urls("comun", [name]);
}

/** Motas de la serigrafía: azulejo transparente sobre cualquier tinta. */
export const grain = `${sharedImage("grano")} 0 0 / calc(360 * var(--s))`;

const drift = keyframes`
  from {
    translate: 0 calc(var(--d) * -1 * var(--u));
  }

  to {
    translate: 0 calc(var(--d) * var(--u));
  }
`;

const leave = keyframes`
  to {
    translate: 0 calc(var(--d) * var(--u));
  }
`;

/**
 * Parallax sin JavaScript. `--d` es la deriva: positiva, lejos; negativa,
 * cerca. Sin soporte o con movimiento reducido la capa queda en su sitio.
 */
export const drifts = css`
  @media (prefers-reduced-motion: no-preference) {
    @supports ((animation-timeline: view()) and (animation-range: entry)) {
      animation: ${drift} linear both;
      animation-timeline: --block;
    }
  }
`;

/** Variante de la portada: arranca en reposo y sigue al scroll de la página. */
export const leaves = css`
  @media (prefers-reduced-motion: no-preference) {
    @supports ((animation-timeline: view()) and (animation-range: entry)) {
      animation: ${leave} linear both;
      animation-timeline: scroll(root);
      animation-range: 0 calc(1000 * var(--s));
    }
  }
`;

export const driftBlock = css`
  view-timeline: --block;
`;

/** Sombra dura en tres escalones del rótulo pixel. `--q` es el escalón. */
export const pixelShadow = css`
  text-shadow:
    calc(-0.5 * var(--q)) 0 var(--e-shadow),
    0 calc(-0.5 * var(--q)) var(--e-shadow),
    var(--q) var(--q) var(--e-shadow),
    calc(2 * var(--q)) calc(2 * var(--q)) var(--e-shadow),
    calc(3 * var(--q)) calc(3 * var(--q)) var(--e-shadow);
`;

/**
 * Texto de lectura: crece con el lienzo hasta un tope y nunca baja de su valor en rem, para
 * que ampliar la letra del navegador lo amplíe entero.
 */
export function reading(role: "text" | "lead" | "list"): RuleSet {
  return css`
    font-size: ${type.reading[role]};

    ${wide} {
      font-size: ${type.canvas[role]};
    }
  `;
}

/**
 * Hoja de papel rasgado. Va como `border-image` para que el borde conserve su
 * grosor cuando la hoja crece con el texto; estirada entera, el rasgado
 * invadía las últimas líneas al 200 %. Medidas: arriba, derecha, abajo,
 * izquierda.
 */
export function tornSheet(
  name: string,
  slice: string,
  narrow: string,
  desktop: string,
): RuleSet {
  return css`
    border: 1px solid transparent;
    ${skinImage(name, "border-image-source")}
    border-image-slice: ${slice} fill;
    border-image-width: ${narrow};

    ${wide} {
      border-image-width: ${desktop};
    }
  `;
}

/** De cada par de imágenes, una por tema, solo se pinta la suya. */
export const skinned = css`
  &[data-skin="light"] {
    display: var(--e-light);
  }

  &[data-skin="dark"] {
    display: var(--e-dark);
  }
`;

/** Con la letra muy ampliada en pantalla estrecha, parte con guion. */
export const hyphenated = css`
  hyphens: manual;

  ${enlarged} {
    hyphens: auto;
  }
`;

/** Marco de cuadro de diálogo de videojuego. `--frame` es su grosor: lo leen
 *  las piezas que se colocan respecto al borde. */
export const pixelBox = css`
  --frame: 24px;
  border: var(--frame) solid transparent;
  background: var(--e-card) padding-box;
  color: var(--e-ink);
  image-rendering: pixelated;
  ${skinImage("caja-borde", "border-image-source")}
  border-image-slice: 24 fill;
  border-image-width: 24px;
`;

/** Rótulo pixel sobre papel o cuadro: violeta con sombra suave. */
export const pixelLabel = css`
  color: var(--e-violet);
  text-shadow:
    2px 2px var(--e-shadowsoft),
    4px 4px var(--e-shadowsoft);
`;

/** Con colores forzados cada línea lleva una placa opaca del alto de la letra:
 *  con el interlineado de un cartel taparía el texto vecino. */
export const clearPlates = css`
  @media (forced-colors: active) {
    line-height: normal;
  }
`;
