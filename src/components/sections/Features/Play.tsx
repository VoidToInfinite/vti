import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { Layers, place, Tear } from "@/components/scenes/materia/Layers";
import {
  hyphenated,
  driftBlock,
  drifts,
  pixelBox,
  pixelShadow,
  reading,
  sharedImage,
} from "@/components/scenes/materia/materia.styles";
import { materia, materiaInk } from "@/theme/tokens/materia";
import { type } from "@/theme/tokens/type";
import { ContactLink } from "./ContactLink";
import {
  BULLETS,
  LEVEL_BLOCKS,
  LEVEL_HERO,
  LEVEL_LAYERS,
} from "./features.layers";
import { inlineSpace, space } from "@/theme/tokens/space";
import { grid, wide } from "@/theme/tokens/grid";

const ScLevel = styled.article`
  --u: calc(100vw / 900);

  position: relative;
  z-index: 2;
  padding: calc(${space[9]} + 40 * var(--s)) var(--m) calc(690 * var(--u));
  background: ${materia.sky};
  ${hyphenated}
  line-height: ${type.scale.body.lineHeight};
  ${reading("text")}
  ${driftBlock}

  ${wide} {
    --u: var(--s);

    min-height: calc(864 * var(--s));
    padding-block: calc(230 * var(--s)) ${space[9]};
  }
`;

const ScScene = styled.div`
  position: absolute;
  bottom: 0;
  left: calc(-480 * var(--u));
  width: calc(1440 * var(--u));
  height: calc(964 * var(--u));
  overflow: clip;

  ${wide} {
    left: 0;
    width: 100%;
  }
`;

const ScClip = styled.div`
  position: absolute;
  inset: 0 0 calc(-100 * var(--u));
  overflow: clip;
`;

const ScHero = styled.div`
  position: absolute;
  top: calc(var(--y) * var(--u));
  left: calc(var(--x) * var(--u));
  display: flex;
  flex-wrap: wrap;
  width: calc(var(--w) * var(--u));
  ${drifts}

  img {
    width: 25%;
    height: auto;
    image-rendering: pixelated;
  }

  img:first-child {
    position: relative;
    z-index: 1;
    width: 91.8%;
    margin: 0 4% -2.4%;
  }
`;

const ScDots = styled(Tear)`
  top: -5px;
  width: 200%;
  image-rendering: pixelated;

  ${wide} {
    width: 100%;
  }
`;

const ScCopy = styled.div`
  position: relative;
  z-index: 1;
`;

const ScWord = styled.h3`
  --q: calc(6 * var(--s) + 1px);

  margin: 0;
  color: ${materiaInk.cream};
  font: 400 ${type.canvas.play} / ${type.leading.poster} ${type.fontPixel};
  ${pixelShadow}
`;

const ScBox = styled.div`
  max-width: max(${grid.box}, calc(600 * var(--s)));
  padding: ${space[2]} ${inlineSpace[3]};
  ${pixelBox}

  ul {
    margin: 0.9em 0;
    padding: 0;
    font-weight: 500;
    list-style: none;
  }

  li {
    padding: 0.25em 0 0.25em min(2.6em, 13vw);
    background: ${sharedImage("gema")} 0 0.2em / min(1.8em, 9vw) no-repeat;
  }

  a {
    color: ${materia.violet};
  }
`;

export function Play(): ReactElement {
  const { t } = useTranslation("home");
  return (
    <ScLevel aria-labelledby="feature-gaming-title">
      <ScClip aria-hidden="true">
        <ScScene>
          <Layers layers={LEVEL_LAYERS} />
          <ScHero style={place(LEVEL_HERO)}>
            <img
              src="/e/comun/juega-figura.webp"
              alt=""
              width={188}
              height={432}
              loading="lazy"
              decoding="async"
            />
            {Array.from({ length: LEVEL_BLOCKS }, (_, index) => (
              <img
                key={index}
                src="/e/comun/bloque.webp"
                alt=""
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
              />
            ))}
          </ScHero>
        </ScScene>
      </ScClip>
      <ScDots src="trama" />
      <ScCopy>
        <ScWord
          id="feature-gaming-title"
          tabIndex={-1}
        >
          {t("Home.features.gaming.title")}
        </ScWord>
        <ScBox>
          <p>{t("Home.features.gaming.body")}</p>
          <ul>
            {BULLETS.map((key) => (
              <li key={key}>{t(`Home.features.gaming.bullets.${key}`)}</li>
            ))}
          </ul>
          <ContactLink>{t("Home.features.gaming.cta")}</ContactLink>
        </ScBox>
      </ScCopy>
    </ScLevel>
  );
}
