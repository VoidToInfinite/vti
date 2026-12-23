"use client";

import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import { Layers } from "@/components/scenes/materia/Layers";
import { ScInlineLink } from "@/components/scenes/materia/Paper";
import {
  clearPlates,
  grain,
  skinImage,
} from "@/components/scenes/materia/materia.styles";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden/VisuallyHidden";
import { links } from "@/config/links";
import { SITE } from "@/config/site";
import { dark } from "@/theme/dark";
import { broad, grid, medium, wide } from "@/theme/tokens/grid";
import { materia, materiaInk } from "@/theme/tokens/materia";
import { space } from "@/theme/tokens/space";
import { type } from "@/theme/tokens/type";
import { FIGURE_LAYERS, VISION_LAYERS } from "./about.layers";
import { oddHour } from "./aboutHour";

/** Lo que ocupa la barra flotante por encima del cartel, con su aire. */
const BAR = `calc(var(--nav-height) + var(--nav-gap) + ${space[4]})`;

/** Campo azul del cartel. El tono por tema llega en `--field`: un selector de
 *  tema aquí no casaría dentro de `oddHour`, que ya empieza por `:root`. */
const blueField = css`
  background: var(--field) ${grain};
  color: ${materiaInk.cream};
`;

/** Contorno del color del papel: separa el rótulo de los puntos del arte. */
const outline = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
]
  .map(([x, y]) => `${x * 0.018}em ${y * 0.018}em ${materia.canvas}`)
  .join(", ");

/*
 * Un solo contenido y dos composiciones. Horas pares: papel a la izquierda,
 * franja vertical y campo azul a la derecha. Horas impares: rótulo de lado a
 * lado sobre el arte y campo azul debajo. En pantallas estrechas las dos
 * apilan papel, franja y azul. En la de horas pares el lienzo se ajusta
 * también al alto (`--s`), para que el cartel entre entero en la pantalla.
 */
const ScPoster = styled.section`
  --field: ${materiaInk.blue};

  position: relative;
  isolation: isolate;
  display: grid;
  grid-template: "title" auto "intro" auto "stripe" auto "kit" 1fr / minmax(
      0,
      1fr
    );
  min-height: 100svh;
  overflow: clip;
  background-position: top;
  background-size: 100vw auto;
  color: ${materia.ink};
  font-size: ${type.canvas.poster};
  font-weight: 500;
  line-height: 1.5;
  hyphens: manual;
  ${skinImage("papel")}

  /* De noche el azul baja para no deslumbrar. */
  ${dark(`--field: color-mix(in srgb, ${materiaInk.blue} 55%, ${materia.canvas});`)}

  p {
    max-width: ${grid.measure};
  }

  ${wide} {
    --s: min(100vw / 1440, 100svh / 900);

    grid-template:
      "title stripe kit" auto
      "intro stripe kit" 1fr / minmax(0, 976fr)
      minmax(0, 64fr) minmax(0, 400fr);

    ${oddHour} {
      --s: calc(100vw / 1440);

      grid-template:
        "title title" 1fr
        "stripe stripe" auto
        "intro kit" auto / minmax(0, 656fr) minmax(0, 784fr);
    }
  }
`;

const ScTitle = styled.h1`
  position: relative;
  z-index: 1;
  grid-area: title;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 0;
  padding: ${BAR} var(--m) ${space[4]};
  font: 400 ${type.canvas.posterLead} / ${type.leading.print} ${type.fontPrint};
  overflow-wrap: normal;
  text-shadow: ${outline};
  ${clearPlates}

  ${oddHour} {
    justify-content: space-between;
    min-height: 74vw;

    ${medium} {
      min-height: 68vw;
    }
  }

  ${wide} {
    padding-bottom: calc(24 * var(--s));

    ${oddHour} {
      min-height: calc(580 * var(--s));
      padding-bottom: 0;
    }
  }
`;

const ScName = styled.span`
  font-size: ${type.canvas.posterName};
  line-height: 1.05;
  white-space: nowrap;
  ${clearPlates}

  ${medium} {
    width: min-content;
    font-size: ${type.canvas.posterSplitNarrow};
    white-space: normal;

    ${oddHour} {
      width: auto;
      font-size: ${type.canvas.posterName};
      white-space: nowrap;
    }
  }

  ${wide} {
    font-size: ${type.canvas.posterSplit};

    ${oddHour} {
      font-size: ${type.canvas.posterName};
    }
  }
`;

const ScIntro = styled.div`
  grid-area: intro;
  display: grid;
  gap: ${space[4]};
  align-content: start;
  padding: 0 var(--m) ${space[5]};

  ${medium} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${space[5]};
    padding-right: 28vw;
    padding-bottom: ${space[6]};

    ${oddHour} {
      padding-right: var(--m);
    }
  }

  ${wide} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${space[4]};
    padding-right: calc(230 * var(--s));

    ${oddHour} {
      padding-block: ${space[5]};
      padding-right: calc(28 * var(--s));
      ${blueField}
    }
  }

  ${broad} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: calc(36 * var(--s));

    ${oddHour} {
      gap: calc(32 * var(--s));
    }
  }
`;

const ScStripe = styled.i`
  grid-area: stripe;
  min-height: ${space[5]};
  background: ${materiaInk.pink} ${grain};

  ${oddHour} {
    min-height: ${space[3]};
  }
`;

const ScKit = styled.div`
  grid-area: kit;
  display: grid;
  gap: ${space[4]} ${space[6]};
  align-content: start;
  padding: ${space[4]} var(--m) ${space[6]};
  ${blueField}

  ${medium} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding-block: ${space[5]};

    > :first-child {
      grid-column: 1 / -1;
    }

    > :first-child p {
      max-width: none;
    }
  }

  ${wide} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${space[5]};
    padding: ${BAR} calc(100vw / 36) ${space[4]};

    ${oddHour} {
      gap: ${space[4]};
      padding: ${space[5]} var(--m) ${space[5]} calc(20 * var(--s));
    }
  }

  ${broad} {
    ${oddHour} {
      grid-template-columns: minmax(0, 380fr) minmax(0, 268fr);
      grid-template-rows: auto 1fr;
      column-gap: calc(32 * var(--s));

      > :first-child {
        grid-area: 1 / 1 / 3;
      }
    }
  }
`;

const ScKitTitle = styled.h2`
  margin: 0 0 ${space[2]};
  font: 400 ${type.canvas.posterKit} / ${type.leading.kit} ${type.fontPrint};
`;

const ScStatus = styled.p`
  font-weight: 700;
`;

/** Figura, de pie sobre el borde inferior y a caballo de la franja. */
const ScFigure = styled.div`
  --u: calc(100vw / 1168);

  position: absolute;
  right: 2.6vw;
  bottom: -2.8vw;
  display: none;
  grid-area: title / title / intro / intro;
  width: calc(305 * var(--u));
  height: calc(860 * var(--u));
  pointer-events: none;

  img {
    mix-blend-mode: var(--e-plate-blend);
  }

  ${medium} {
    display: block;

    ${oddHour} {
      display: none;
    }
  }

  ${wide} {
    --u: calc(0.92 * var(--s));

    right: calc(-85 * var(--s));
    bottom: calc(-10 * var(--s));
  }
`;

/** Orbe u ojo detrás del rótulo. En escritorio cuelga del borde de la franja,
 *  que lo recorta; en estrecho las manos se pierden antes del texto. */
const ScVision = styled.div`
  position: absolute;
  inset: auto -7.7vw -8vw;
  display: none;
  grid-area: title;
  aspect-ratio: 1640 / 923;
  pointer-events: none;

  ${oddHour} {
    display: block;
  }

  img {
    top: 0;
    left: 0;
    width: 100%;
  }

  img[src*="manos"] {
    mask-image: linear-gradient(black 68%, transparent 88%);
  }

  ${medium} {
    inset-inline: -6vw;
    bottom: -3vw;
  }

  ${wide} {
    --u: var(--s);

    inset: 0;
    aspect-ratio: auto;
    overflow: clip;

    img {
      top: calc(100% + (var(--y) - 580) * var(--u));
      left: calc(var(--x) * var(--u));
      width: calc(var(--w) * var(--u));
    }

    img[src*="manos"] {
      mask-image: none;
    }
  }
`;

/** Punto por el que el nombre puede partirse en dos líneas. */
const BREAK_AFTER = "VoidTo";

/** Párrafo que enlaza la primera aparición de `term`. */
function LinkedParagraph({
  text,
  term,
  href,
}: {
  readonly text: string;
  readonly term: string;
  readonly href: string;
}): ReactElement {
  const { t } = useTranslation("common");
  const start = text.indexOf(term);
  if (start < 0) return <p>{text}</p>;
  return (
    <p>
      {text.slice(0, start)}
      <ScInlineLink
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {term}
        <VisuallyHidden> {t("Common.Nav.newTab")}</VisuallyHidden>
      </ScInlineLink>
      {text.slice(start + term.length)}
    </p>
  );
}

export function About(): ReactElement {
  const { t } = useTranslation("home");
  const title = t("Home.about.title");
  const [lead, rest] = title.split(BREAK_AFTER);
  return (
    <ScPoster
      id="about"
      aria-labelledby="about-title"
    >
      {/* Con el `<wbr>` hay lectores que anuncian «VoidTo Infinite». */}
      <ScTitle
        id="about-title"
        aria-label={title}
      >
        <span>{lead}</span>
        <ScName>
          {BREAK_AFTER}
          <wbr />
          {rest}
        </ScName>
      </ScTitle>
      <ScIntro>
        <LinkedParagraph
          text={t("Home.about.what")}
          term={SITE.author}
          href={links.linkedin}
        />
        <p>{t("Home.about.approach")}</p>
      </ScIntro>
      <ScStripe aria-hidden="true" />
      <ScKit>
        <div>
          <ScKitTitle>{t("Home.about.kit")}</ScKitTitle>
          <LinkedParagraph
            text={t("Home.about.sdk")}
            term={t("Home.about.kit")}
            href={links.sdk}
          />
        </div>
        <ScStatus>{t("Home.about.status")}</ScStatus>
        <p>{t("Home.about.proof")}</p>
      </ScKit>
      <ScFigure aria-hidden="true">
        <Layers layers={FIGURE_LAYERS} />
      </ScFigure>
      <ScVision aria-hidden="true">
        <Layers layers={VISION_LAYERS} />
      </ScVision>
    </ScPoster>
  );
}
