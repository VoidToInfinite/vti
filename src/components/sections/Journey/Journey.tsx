"use client";

import type { CSSProperties, ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { place } from "@/components/scenes/materia/Layers";
import {
  hyphenated,
  pixelBox,
  pixelLabel,
  reading,
  sharedImage,
  skinImage,
} from "@/components/scenes/materia/materia.styles";
import { materia, materiaInk } from "@/theme/tokens/materia";
import { type } from "@/theme/tokens/type";
import { JOURNEY_STOPS } from "./journey.layers";
import { inlineSpace, space } from "@/theme/tokens/space";
import { compact, grid, wide } from "@/theme/tokens/grid";

const ScJourney = styled.section`
  --u: calc(100vw / 720);

  position: relative;
  z-index: 3;
  padding-top: calc(${space[7]} + 100 * var(--u));
  background-position: top;
  background-size: calc(1440 * var(--u)) auto;
  background-repeat: repeat-x;
  ${hyphenated}
  image-rendering: pixelated;
  line-height: ${type.scale.body.lineHeight};
  ${reading("text")}
  ${skinImage("suelo")}

  ${wide} {
    --u: var(--s);

    padding-top: calc(140 * var(--s));
  }
`;

const ScSign = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${space[4]} ${space[6]};
  margin-inline: ${space[3]};
  padding: ${space[2]} calc(28 * var(--s));
  ${pixelBox}

  p {
    max-width: ${grid.measure};
  }

  ${wide} {
    grid-template-columns: minmax(0, 1fr) minmax(0, calc(414 * var(--s)));
    margin-inline: var(--m);
  }
`;

const ScTitle = styled.h2`
  max-width: 9em;
  margin: 0;
  font: 400 ${type.canvas.pixelTitle} / ${type.leading.poster} ${type.fontPixel};
  text-wrap: balance;
  ${pixelLabel}
`;

const ScQuote = styled.blockquote`
  margin: 1em 0 0;
  color: ${materia.ink};
  font: 400 ${type.canvas.quote} / ${type.leading.quote} ${type.fontPixel};
`;

/** En estrecho el mapa se vuelve ruta vertical: el mar sigue debajo. */
const ScMap = styled.ol`
  position: relative;
  display: grid;
  gap: ${space[6]};
  margin: ${space[6]} 0 0;
  padding: ${space[8]} ${inlineSpace[4]} ${space[7]};
  background-position:
    0 0,
    0 36px;
  background-size:
    960px 36px,
    1440px 352px;
  background-repeat: repeat-x, repeat;
  list-style: none;
  ${skinImage(["ola", "mar"])}

  ${wide} {
    display: block;
    height: max(calc(908 * var(--s)), calc(732 * var(--s) + 9rem));
    margin-top: calc(36 * var(--s));
    padding: 0;
    background-position: top;
    background-size: 100% auto;
    background-repeat: no-repeat;
    ${skinImage("mapa")}
  }
`;

const ScStop = styled.li`
  position: relative;
  width: min(100%, 24rem);
  padding: 0 ${inlineSpace[2]};
  font-size: ${type.scale.body.size};
  line-height: 1.4;
  ${pixelBox}

  &:nth-child(even) {
    justify-self: end;
  }

  & + &::before {
    content: "";
    position: absolute;
    top: calc(-2.5rem - var(--frame));
    left: 50%;
    height: 2.5rem;
    border-left: 6px dotted ${materiaInk.cream};
  }

  ${compact} {
    & + &::before {
      display: none;
    }
  }

  ${wide} {
    position: absolute;
    top: calc(var(--y) * var(--s));
    left: calc(var(--x) * var(--s));
    width: calc(280 * var(--s));
    padding: 0 0.4em 0.4em;
    --frame: 16px;
    border-image-width: 20px;
    font-size: ${type.canvas.stop};

    & + &::before {
      display: block;
      top: calc((var(--ay) - var(--y)) * var(--s) - var(--frame));
      left: calc((var(--ax) - var(--x)) * var(--s) - var(--frame));
      width: calc(27 * var(--s));
      height: calc(33 * var(--s));
      border: 0;
      background: ${sharedImage("flecha")} center / 100% 100%;
      transform: translate(-50%, -50%) rotate(var(--turn));
    }
  }

  h3 {
    margin: 0 0 0.15em;
    color: ${materia.violet};
    font: 400 ${type.canvas.label} / ${type.leading.poster} ${type.fontPixel};
  }
`;

export function Journey(): ReactElement {
  const { t } = useTranslation("home");
  return (
    <ScJourney
      id="journey"
      aria-labelledby="journey-title"
    >
      <ScSign>
        <ScTitle id="journey-title">{t("Home.journey.title")}</ScTitle>
        <div>
          <p>{t("Home.journey.body")}</p>
          <ScQuote>{t("Home.journey.quote")}</ScQuote>
        </div>
      </ScSign>
      <ScMap>
        {JOURNEY_STOPS.map(({ key, x, y, arrow: [ax, ay, turn] }, index) => (
          <ScStop
            key={key}
            style={
              {
                ...place({ x, y, w: 0 }),
                "--ax": ax,
                "--ay": ay,
                "--turn": `${turn}deg`,
              } as CSSProperties
            }
          >
            <h3>
              {index + 1}. {t(`Home.journey.steps.${key}.label`)}
            </h3>
            <p>{t(`Home.journey.steps.${key}.body`)}</p>
          </ScStop>
        ))}
      </ScMap>
    </ScJourney>
  );
}
