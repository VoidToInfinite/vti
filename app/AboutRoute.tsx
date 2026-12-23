import type { Metadata } from "next";
import type { ReactElement } from "react";
import { About } from "@/components/sections/About/About";
import type { Locale } from "@/config/site";
import enCommon from "@/i18n/locales/en/common.json";
import enHome from "@/i18n/locales/en/home.json";
import esCommon from "@/i18n/locales/es/common.json";
import esHome from "@/i18n/locales/es/home.json";
import { DocumentMeta } from "@/seo/DocumentMeta";
import { JsonLdScript } from "@/seo/JsonLdScript";
import { webPageJsonLd } from "@/seo/jsonLd";
import { buildMetadata } from "@/seo/metadata";

/** Título y descripción de la página, del mismo JSON que lee el visitante. */
const COPY = {
  es: {
    title: esHome.Home.about.title,
    description: esCommon.Common.Meta.about.description,
  },
  en: {
    title: enHome.Home.about.title,
    description: enCommon.Common.Meta.about.description,
  },
} as const satisfies Record<Locale, { title: string; description: string }>;

export function aboutMetadata(locale: Locale): Metadata {
  return buildMetadata({ routeKey: "about", locale, ...COPY[locale] });
}

/** «¿Qué es VoidToInfinite?», la misma página en los dos idiomas. */
export function AboutRoute({
  locale,
}: {
  readonly locale: Locale;
}): ReactElement {
  const { title, description } = COPY[locale];
  return (
    <>
      <DocumentMeta
        titleKey="home:Home.about.title"
        descriptionKey="Common.Meta.about.description"
      />
      <JsonLdScript
        id="jsonld-about"
        data={webPageJsonLd({
          routeKey: "about",
          locale,
          name: title,
          description,
        })}
      />
      <main
        id="main"
        tabIndex={-1}
      >
        <About />
      </main>
    </>
  );
}
