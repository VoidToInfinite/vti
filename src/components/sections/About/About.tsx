"use client";

import type { ReactElement } from "react";
import styled from "styled-components";
import { useTranslation } from "react-i18next";
import { reading } from "@/components/scenes/materia/materia.styles";
import { ScPaper } from "@/components/scenes/materia/Paper";
import { materia } from "@/theme/tokens/materia";
import { space } from "@/theme/tokens/space";
import { type } from "@/theme/tokens/type";

const ScAbout = styled(ScPaper)`
  z-index: 4;
  ${reading(17)}

  @media (min-width: 64em) {
    padding-top: calc(55 * var(--s));
  }
`;

const ScColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${space[5]} calc(60 * var(--s));

  @media (min-width: 64em) {
    grid-template-columns: calc(294 * var(--s)) minmax(0, 1fr);
  }
`;

const ScTitle = styled.h2`
  margin: 0;
  color: ${materia.ink};
  font: 800 max(1.5rem, calc(34 * var(--s))) / 1.1 ${type.fontPaper};
`;

const ScText = styled.div`
  max-width: 34em;

  p + p {
    margin-top: 1em;
  }

  @media (min-width: 64em) {
    max-width: none;
    columns: 2;
    column-gap: calc(60 * var(--s));

    p {
      break-inside: avoid;
    }
  }
`;

const ABOUT_PARAGRAPH_KEYS = [
  "what",
  "approach",
  "sdk",
  "status",
  "proof",
] as const;

export function About(): ReactElement {
  const { t } = useTranslation("home");
  return (
    <ScAbout
      as="section"
      id="about"
      aria-labelledby="about-title"
    >
      <ScColumns>
        <ScTitle id="about-title">{t("Home.about.title")}</ScTitle>
        <ScText>
          {ABOUT_PARAGRAPH_KEYS.map((key) => (
            <p key={key}>{t(`Home.about.${key}`)}</p>
          ))}
        </ScText>
      </ScColumns>
    </ScAbout>
  );
}
