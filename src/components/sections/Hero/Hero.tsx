"use client";

import type { ReactElement } from "react";
import styled from "styled-components";
import { Layers } from "@/components/scenes/materia/Layers";
import {
  grain,
  leaves,
  pixelShadow,
} from "@/components/scenes/materia/materia.styles";
import { materia, materiaInk } from "@/theme/tokens/materia";
import { type } from "@/theme/tokens/type";
import { HERO_LAYERS, HERO_STRIP_LAYERS } from "./hero.layers";
import { enlarged, stage } from "@/theme/tokens/grid";

/** Alto que ocupa la barra flotante sobre la portada en pantallas estrechas. */
const NARROW_BAR = "4.75rem";

const ScHero = styled.section`
  position: relative;
  isolation: isolate;
  height: calc(${NARROW_BAR} + 600 * var(--u) + 332 * var(--s));
  overflow: clip;
  background: ${materia.canvas};
  --u: calc(100vw / 1000);

  [data-drift] {
    ${leaves}
  }

  ${stage} {
    --u: var(--s);

    height: var(--hero);
  }
`;

/** Con la letra ampliada la barra crece y baja la escena: el fondo se agranda
 *  para llegar al rótulo. En pantallas bajas y anchas la figura mengua: así la mano no queda tras el césped. */
const ScArt = styled.div`
  position: absolute;
  top: ${NARROW_BAR};
  bottom: 0;
  left: calc(-220 * var(--u));
  width: calc(1440 * var(--u));

  [data-kind="backdrop"] {
    margin-top: -${NARROW_BAR};
  }

  ${enlarged} {
    [data-kind="backdrop"] {
      scale: 1.25;
      transform-origin: calc((720 - var(--x)) * var(--u)) 0;
    }
  }

  ${stage} {
    top: min(84 * var(--s), 5.25rem);
    left: 0;
    width: 100%;

    [data-kind="backdrop"] {
      margin-top: 0;
    }

    @media (min-aspect-ratio: 17/10) {
      [data-kind="figure"] {
        scale: 0.86;
        transform-origin: calc((540 - var(--x)) * var(--u))
          calc(-1 * var(--y) * var(--u));
      }
    }

    @media (min-aspect-ratio: 19/10) {
      [data-kind="figure"] {
        scale: 0.77;
      }
    }
  }
`;

const ScStrip = styled.div`
  position: absolute;
  inset: auto 0 0;
  height: calc(332 * var(--s));
  --u: var(--s);

  &::before {
    content: "";
    position: absolute;
    top: calc(48 * var(--s));
    bottom: 0;
    left: calc(430 * var(--s));
    width: calc(540 * var(--s));
    background: ${materiaInk.blue} ${grain};
  }
`;

/**
 * Los tres rótulos ocupan columnas fijas del lienzo, así que su cuerpo es
 * proporcional al ancho: es dibujo de marca, no texto que se reajusta. La
 * lectura con texto ampliado la cubre la entradilla de Story.
 */
const ScTitle = styled.h1`
  position: absolute;
  inset: 0;
  margin: 0;
  hyphens: manual;
  overflow-wrap: normal;
  text-align: center;
`;

/* `top` es el centro de la palabra: así el interlineado que ponga el lector
 * no la baja hasta el papel rasgado. */
const ScWord = styled.span`
  position: absolute;
  width: calc(524 * var(--s));
  transform: translateY(-50%);
`;

const ScVoid = styled(ScWord)`
  top: calc(142 * var(--s));
  left: 0;
  color: ${materia.ink};
  font: 800 calc(196 * var(--s)) / ${type.leading.poster} ${type.fontPaper};
  letter-spacing: -0.03em;
`;

const ScTo = styled(ScWord)`
  top: calc(146.7 * var(--s));
  left: calc(524 * var(--s));
  width: calc(392 * var(--s));
  color: ${materiaInk.bone};
  font: 400 calc(156 * var(--s)) / ${type.leading.print} ${type.fontPrint};
`;

/* Con el espaciado de texto ampliado (WCAG 1.4.12) la palabra desborda su
 * banda. Los dos huecos elásticos la centran mientras cabe; cuando no, crece
 * hacia la izquierda, donde hay sitio, y no pierde la última letra. */
const ScInfinite = styled(ScWord)`
  display: flex;
  justify-content: flex-end;
  top: calc(161 * var(--s));
  left: calc(924 * var(--s));
  width: calc(516 * var(--s));
  color: ${materiaInk.cream};
  font: 400 calc(188 * var(--s)) / ${type.leading.poster} ${type.fontPixel};
  --q: calc(4 * var(--s));
  ${pixelShadow}

  &::before,
  &::after {
    content: "";
    flex: 1;
  }
`;

export function Hero(): ReactElement {
  return (
    <ScHero aria-labelledby="hero-title">
      <ScArt aria-hidden="true">
        <Layers layers={HERO_LAYERS} />
      </ScArt>
      <ScStrip>
        <Layers layers={HERO_STRIP_LAYERS} />
        <ScTitle id="hero-title">
          <ScVoid>Void</ScVoid> <ScTo>To</ScTo>{" "}
          <ScInfinite>Infinite</ScInfinite>
        </ScTitle>
      </ScStrip>
    </ScHero>
  );
}
