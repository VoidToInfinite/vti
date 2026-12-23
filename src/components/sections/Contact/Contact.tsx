"use client";

import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { Tear } from "@/components/scenes/materia/Layers";
import {
  clearPlates,
  hyphenated,
  pixelLabel,
  reading,
} from "@/components/scenes/materia/materia.styles";
import { ScPaper, ScTextLink } from "@/components/scenes/materia/Paper";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden/VisuallyHidden";
import { links } from "@/config/links";
import { materia } from "@/theme/tokens/materia";
import { space } from "@/theme/tokens/space";
import { type } from "@/theme/tokens/type";
import { ContactForm } from "./ContactForm";
import { CHANNELS } from "./contact.layers";
import { InfinityLoop } from "./InfinityLoop";
import { grid, wide } from "@/theme/tokens/grid";

const ScContact = styled(ScPaper)`
  z-index: 4;

  ${wide} {
    padding-block: calc(72 * var(--s)) calc(55 * var(--s));
  }
`;

const ScTopTear = styled(Tear)`
  top: calc(-158 * var(--s));
`;

const ScColumns = styled.div`
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;

  ${wide} {
    grid-template-columns: minmax(0, 1fr) calc(748 * var(--s));
  }
`;

/* «Construyamos» mide 6,9 em: mismo tope y misma salida que «Imagina». En
   escritorio sobresale de su columna hacia el hueco del infinito, sin partirse. */
const ScTitle = styled.h2`
  margin: 0;
  color: ${materia.ink};
  font: 800 ${type.canvas.contact} / ${type.leading.poster} ${type.fontPaper};
  letter-spacing: -0.035em;
  ${clearPlates}
  ${hyphenated}

  ${wide} {
    overflow-wrap: normal;
  }
`;

const ScTitleLead = styled.span`
  display: block;
`;

const ScTitleObject = styled.span`
  color: ${materia.accent};
  font: 400 1.07em / ${type.leading.print} ${type.fontPrint};
  letter-spacing: 0;
  ${clearPlates}
`;

const ScTitleAccent = styled.span`
  display: inline-block;
  font: 400 1.55em / 0.8 ${type.fontPixel};
  letter-spacing: 0;
  ${clearPlates}
  ${pixelLabel}
`;

const ScBody = styled.p`
  max-width: ${grid.column};
  margin-top: 1em;
`;

const ScAside = styled.div`
  display: contents;

  ${wide} {
    display: block;
  }
`;

const ScChannels = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr));
  gap: ${space[4]} ${space[5]};
  margin: ${space[6]} 0 0;
  padding: 0;
  color: ${materia.ink};
  list-style: none;
  ${reading("text")}

  ${wide} {
    margin-left: calc(60 * var(--s));
  }

  span {
    color: ${materia.body};
    font-size: 0.875em;
    overflow-wrap: anywhere;
  }
`;

const ScPrivacy = styled.p`
  max-width: ${grid.measure};
  margin-top: ${space[5]};
  ${reading("text")}

  ${wide} {
    margin-left: calc(60 * var(--s));
  }
`;

export function Contact(): ReactElement {
  const { t } = useTranslation("home");
  const { t: tCommon } = useTranslation("common");
  return (
    <ScContact
      as="section"
      id="contact"
      aria-labelledby="contact-title"
    >
      <ScTopTear src="rasgado-contacto" />
      <ScColumns>
        <div>
          <ScTitle id="contact-title">
            <ScTitleLead>{t("Home.contact.titleLead")} </ScTitleLead>
            <ScTitleObject>{t("Home.contact.titleObject")}</ScTitleObject>{" "}
            <ScTitleAccent>{t("Home.contact.titleAccent")}</ScTitleAccent>
          </ScTitle>
          <ScBody>
            {t("Home.contact.body")} {t("Home.contact.bodySecond")}
          </ScBody>
          <ContactForm />
        </div>
        <ScAside>
          <InfinityLoop />
          <div>
            <ScChannels>
              {CHANNELS.map(({ key, link }) => (
                <li key={key}>
                  <ScTextLink
                    href={links[link]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t(`Home.contact.cards.${key}.title`)}
                    <VisuallyHidden>
                      {" "}
                      {tCommon("Common.Nav.newTab")}
                    </VisuallyHidden>
                  </ScTextLink>
                  <br />
                  <span>{t(`Home.contact.cards.${key}.value`)}</span>
                </li>
              ))}
            </ScChannels>
            <ScPrivacy>{t("Home.contact.privacyNote")}</ScPrivacy>
          </div>
        </ScAside>
      </ScColumns>
    </ScContact>
  );
}
