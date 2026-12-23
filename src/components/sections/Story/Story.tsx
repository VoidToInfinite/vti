"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { Tear } from "@/components/scenes/materia/Layers";
import {
  ScPair,
  ScPaper,
  ScPaperTitle,
  ScTextLink,
} from "@/components/scenes/materia/Paper";
import { Button } from "@/components/ui/Button/Button";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden/VisuallyHidden";
import { links } from "@/config/links";
import { navLocale } from "@/config/navigation";
import { routePath } from "@/config/site";
import { materia } from "@/theme/tokens/materia";
import { space } from "@/theme/tokens/space";
import { type } from "@/theme/tokens/type";
import { wide } from "@/theme/tokens/grid";

const ScStory = styled(ScPaper)`
  ${wide} {
    padding-bottom: calc(55 * var(--s));
  }
`;

const ScTopTear = styled(Tear)`
  top: calc(-154 * var(--s));
`;

/** En escritorio se escribe sobre la hoja de la portada, encima de la figura.
 *  Va fuera de `#story`: dentro, el primer Tab tras «Historia» volvía arriba. */
const ScIntro = styled.div`
  position: relative;
  z-index: 2;
  max-width: 30rem;
  margin-block: ${space[4]} ${space[8]};
  color: ${materia.ink};
  font-size: ${type.reading.intro};
  font-weight: 500;
  line-height: 1.45;

  a {
    margin-top: 1.6em;
  }

  ${wide} {
    position: absolute;
    top: calc(176 * var(--s) - var(--hero));
    left: var(--m);
    width: calc(276 * var(--s));
    margin: 0;
    font-size: ${type.canvas.intro};
  }
`;

const ScCopy = styled.div`
  display: grid;
  gap: ${space[4]};
  justify-items: start;
`;

export function Story(): ReactElement {
  const { t, i18n } = useTranslation("home");
  const { t: tCommon } = useTranslation("common");
  return (
    <ScStory>
      <ScTopTear src="rasgado-historia" />
      <ScIntro>
        <p>{t("Home.hero.tagline")}</p>
        <Button
          as="a"
          href="#story-title"
          size="lg"
        >
          {t("Home.cta.story")}
        </Button>
      </ScIntro>
      <ScPair
        as="section"
        id="story"
        aria-labelledby="story-title"
      >
        <ScPaperTitle
          id="story-title"
          tabIndex={-1}
        >
          {t("Home.story.titleLead")} {t("Home.story.titleAccent")}
        </ScPaperTitle>
        <ScCopy>
          <p>{t("Home.story.body")}</p>
          <p>{t("Home.story.context")}</p>
          <ScTextLink
            as={Link}
            href={routePath("about", navLocale(i18n.language))}
            prefetch={false}
          >
            {tCommon("Common.Navigation.about")}
          </ScTextLink>
          <ScTextLink
            href={links.discord}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("Home.story.communityLink")}
            <VisuallyHidden> {tCommon("Common.Nav.newTab")}</VisuallyHidden>
          </ScTextLink>
        </ScCopy>
      </ScPair>
    </ScStory>
  );
}
