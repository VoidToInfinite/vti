import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { Layers, place, Tear } from "@/components/scenes/materia/Layers";
import {
  hyphenated,
  driftBlock,
  drifts,
  grain,
  reading,
  sharedImage,
} from "@/components/scenes/materia/materia.styles";
import { materia, materiaInk } from "@/theme/tokens/materia";
import { radius } from "@/theme/tokens/radius";
import { type } from "@/theme/tokens/type";
import { ContactLink } from "./ContactLink";
import {
  BULLETS,
  PRINT_DISC,
  PRINT_LAYERS,
  STATEMENT_DISC,
} from "./features.layers";
import { space } from "@/theme/tokens/space";
import { wide } from "@/theme/tokens/grid";

const ScPrint = styled.div`
  position: relative;
  z-index: 2;
  isolation: isolate;
  overflow-x: clip;
  color: ${materia.ink};
  ${hyphenated}
`;

const ScImagine = styled.article`
  --u: calc(100vw / 900);

  position: relative;
  padding: ${space[9]} var(--m) calc(890 * var(--u));
  background: ${materia.plateA} ${grain};
  font-weight: 500;
  line-height: ${type.scale.body.lineHeight};
  ${reading(20)}
  ${driftBlock}

  ${wide} {
    --u: var(--s);

    min-height: calc(1006 * var(--s));
    padding-block: calc(150 * var(--s)) calc(250 * var(--s));
  }
`;

const ScTopTear = styled(Tear)`
  top: calc(-62 * var(--s));
`;

const ScPlate = styled.div`
  position: absolute;
  bottom: 0;
  left: calc(-580 * var(--u));
  height: calc(1006 * var(--u));

  [data-kind="band"] {
    top: calc(838 * var(--u));
    left: calc(580 * var(--u));
    width: calc(900 * var(--u));
  }

  ${wide} {
    left: 0;

    [data-kind="band"] {
      top: calc(var(--y) * var(--u));
      left: 0;
      width: calc(var(--w) * var(--u));
    }
  }
`;

const ScDisc = styled.i`
  position: absolute;
  top: calc(var(--y) * var(--u));
  left: calc(var(--x) * var(--u));
  width: calc(var(--w) * var(--u));
  aspect-ratio: 1;
  border-radius: ${radius.full};
  background: ${materia.canvas};
  ${drifts}
`;

const ScInkDisc = styled(ScDisc)`
  background: ${materia.plateA};
  mix-blend-mode: var(--e-plate-blend);
`;

const ScCopy = styled.div`
  position: relative;
  max-width: 27em;
`;

/* La palabra mide 3,2 em: el tercer tope la mantiene dentro de los márgenes
 * con el texto ampliado. Si aun así no cabe, se parte en vez de recortarse. */
const ScWord = styled.h3`
  margin: 0 0 0 -0.03em;
  font: 400
    max(min(6rem, 27vw, (100vw - 2 * var(--m)) / 3.22), calc(216 * var(--s))) /
    1.15 ${type.fontPrint};

  ${wide} {
    white-space: nowrap;
  }
`;

const ScInks = styled.ul`
  margin: 1.6em 0 1.2em;
  padding: 0;
  font-weight: 600;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    gap: 0.8em;
    padding-block: 0.35em;
  }

  li::before {
    content: "";
    flex: none;
    width: 2rem;
    aspect-ratio: 1;
    border-radius: ${radius.full};
    background: ${materiaInk.bone} center / 112%;
  }

  ${[1, 2, 3, 4].map(
    (n) => `li:nth-child(${n})::before {
      background-image: ${sharedImage(`sello-${n}`)};
    }`,
  )}
`;

const ScStatement = styled.div`
  --u: var(--s);

  position: relative;
  min-height: calc(640 * var(--s));
  margin-top: -1px;
  padding: ${space[6]} var(--m) ${space[7]};
  background: ${materia.plateB} ${grain};
  ${driftBlock}

  ${wide} {
    padding-block: calc(42 * var(--s)) calc(60 * var(--s));
  }

  p {
    position: relative;
    color: ${materiaInk.bone};
    font: 400 max(2.5rem, calc(158 * var(--s))) / 1.15 ${type.fontPrint};
  }

  span {
    display: block;
  }
`;

const STATEMENT_LINES = ["first", "second", "third"] as const;

export function Imagine(): ReactElement {
  const { t } = useTranslation("home");
  return (
    <ScPrint>
      <ScImagine aria-labelledby="feature-imagination-title">
        <ScTopTear src="rasgado-imagina" />
        <ScPlate aria-hidden="true">
          <ScDisc style={place(PRINT_DISC)} />
          <Layers layers={PRINT_LAYERS} />
        </ScPlate>
        <ScCopy>
          <ScWord
            id="feature-imagination-title"
            tabIndex={-1}
          >
            {t("Home.features.imagination.title")}
          </ScWord>
          <p>{t("Home.features.imagination.body")}</p>
          <ScInks>
            {BULLETS.map((key) => (
              <li key={key}>{t(`Home.features.imagination.bullets.${key}`)}</li>
            ))}
          </ScInks>
          <ContactLink>{t("Home.features.imagination.cta")}</ContactLink>
        </ScCopy>
      </ScImagine>
      <ScStatement>
        <ScInkDisc
          aria-hidden="true"
          style={place(STATEMENT_DISC)}
        />
        <p>
          {STATEMENT_LINES.map((key) => (
            <span key={key}>{t(`Home.story.statement.${key}`)} </span>
          ))}
        </p>
      </ScStatement>
    </ScPrint>
  );
}
