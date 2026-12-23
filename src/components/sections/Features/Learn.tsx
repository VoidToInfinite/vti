import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { place } from "@/components/scenes/materia/Layers";
import {
  driftBlock,
  drifts,
  reading,
  tornSheet,
} from "@/components/scenes/materia/materia.styles";
import {
  ScPair,
  ScPaper,
  ScPaperTitle,
} from "@/components/scenes/materia/Paper";
import { materia } from "@/theme/tokens/materia";
import { type } from "@/theme/tokens/type";
import { ContactLink } from "./ContactLink";
import { BULLETS, PILLARS } from "./features.layers";
import { space } from "@/theme/tokens/space";

const ScLearnPaper = styled(ScPaper)`
  @media (min-width: 64em) {
    padding-top: calc(55 * var(--s));
  }
`;

const ScTitle = styled(ScPaperTitle)`
  color: ${materia.violet};
  font-size: max(2rem, calc(56 * var(--s)));

  @media (max-width: 17em) {
    font-size: max(${type.scale.body.size}, 13vw);
  }
`;

const ScLearn = styled.article`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: calc(60 * var(--s));
  margin-top: max(${space[8]}, calc(110 * var(--s)));
  ${driftBlock}

  @media (min-width: 64em) {
    grid-template-columns: minmax(0, 1fr) calc(424 * var(--s));
  }
`;

const ScWord = styled.h3`
  margin: 0 0 0 -0.04em;
  color: ${materia.ink};
  font: 800 max(min(5rem, 21vw), calc(176 * var(--s))) / 1 ${type.fontPaper};
  letter-spacing: -0.035em;

  @media (max-width: 17em) {
    font-size: max(${type.scale.body.size}, 18vw);
  }
`;

const ScBody = styled.p`
  max-width: 34em;
  margin-top: 1.2em;
  ${reading(20)}
`;

const ScSheet = styled.div`
  max-width: max(34rem, calc(700 * var(--s)));
  margin: ${space[6]} calc(-1 * ${space[2]}) 0;
  padding: 11% 9% 12% 18%;
  color: ${materia.ink};
  font-family: ${type.fontPaper};
  font-weight: 500;
  line-height: 1.25;
  ${reading(23)}
  ${tornSheet(
    "hoja",
    "70 70 80 140",
    "32px 32px 36px 63px",
    "calc(61 * var(--s)) calc(61 * var(--s)) calc(70 * var(--s)) calc(122 * var(--s))",
  )}

  li {
    padding: 0.55em 0 0.45em;
    border-bottom: 1px solid ${materia.line};
  }

  a {
    margin-top: 1.1em;
    color: ${materia.violet};
  }

  @media (min-width: 64em) {
    margin-inline: -2% 0;
  }
`;

const ScCutout = styled.img`
  width: min(60%, 18rem);
  height: auto;
  margin-inline: auto;
  ${drifts}

  &[data-skin="light"] {
    display: var(--e-light);
  }

  &[data-skin="dark"] {
    display: var(--e-dark);
  }

  @media (min-width: 64em) {
    width: 100%;
  }
`;

const ScNotes = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${space[4]};
  margin: max(${space[7]}, calc(50 * var(--s))) 0 0;
  padding: 0;
  list-style: none;
  ${driftBlock}

  @media (min-width: 34em) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (min-width: 80em) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin-inline: calc(-34 * var(--s));
  }
`;

const ScNote = styled.li<{ $sheet: number }>`
  min-height: calc(343 * var(--s));
  margin-top: calc(var(--y) * var(--s));
  padding: 20% 17% 16% 14%;
  color: ${materia.ink};
  ${({ $sheet }) =>
    tornSheet(
      `nota-${$sheet}`,
      "72 60 60 60",
      "50px 42px 42px",
      "calc(63 * var(--s)) calc(52 * var(--s)) calc(52 * var(--s))",
    )}
  ${drifts}
`;

const ScNoteTitle = styled.h3`
  margin: 0;
  font: 700 max(1.3rem, calc(25 * var(--s))) / 1.12 ${type.fontPaper};
`;

const ScNoteBody = styled.p`
  margin-top: 0.8em;
  line-height: 1.5;
  ${reading(17)}
`;

export function Learn(): ReactElement {
  const { t } = useTranslation("home");
  return (
    <ScLearnPaper>
      <ScPair>
        <ScTitle id="features-title">{t("Home.features.title")}</ScTitle>
        <p>{t("Home.features.intro")}</p>
      </ScPair>
      <ScLearn aria-labelledby="feature-learning-title">
        <div>
          <ScWord
            id="feature-learning-title"
            tabIndex={-1}
          >
            {t("Home.features.learning.title")}
          </ScWord>
          <ScBody>{t("Home.features.learning.body")}</ScBody>
          <ScSheet>
            <ul>
              {BULLETS.map((key) => (
                <li key={key}>{t(`Home.features.learning.bullets.${key}`)}</li>
              ))}
            </ul>
            <ContactLink>{t("Home.features.learning.cta")}</ContactLink>
          </ScSheet>
        </div>
        {(["light", "dark"] as const).map((skin) => (
          <ScCutout
            key={skin}
            src={`/e/${skin === "light" ? "claro" : "oscuro"}/aprende-figura.webp`}
            alt=""
            width={523}
            height={1156}
            loading="lazy"
            decoding="async"
            data-skin={skin}
            style={place({ x: 0, y: 0, w: 0, d: 70 })}
          />
        ))}
      </ScLearn>
      <ScNotes>
        {PILLARS.map(({ key, y, d }, index) => (
          <ScNote
            key={key}
            $sheet={index + 1}
            style={place({ x: 0, y, w: 0, d })}
          >
            <ScNoteTitle>{t(`Home.story.pillars.${key}.title`)}</ScNoteTitle>
            <ScNoteBody>{t(`Home.story.pillars.${key}.body`)}</ScNoteBody>
          </ScNote>
        ))}
      </ScNotes>
    </ScLearnPaper>
  );
}
