import type { Metadata } from "next";
import type { ReactElement } from "react";
import { buildMetadata } from "@/seo/metadata";
import { HOME_COPY_ES, HomeRoute } from "../HomeRoute";

/*
 * Portada castellana, `/`. Su metadata vivía en `app/layout.tsx` hasta el
 * 2026-08-18 y baja aquí porque lo que se declara arriba lo comparten los dos
 * idiomas: una canónica declarada ahí se heredaría también en `/en`. Sigue
 * siendo cierto con las tres raíces del 2026-09-06 —las tres exportan el mismo
 * `ROOT_METADATA`—, y el porqué vive hoy en el docblock de
 * `app/rootMetadata.ts`.
 *
 * `title` sale de `SITE.homeTitle`, NO de `SITE.name`: la marca desnuda no
 * dice qué es el sitio ni en la pestaña ni en el resultado de búsqueda.
 */
export const metadata: Metadata = buildMetadata({
  routeKey: "home",
  locale: "es",
  title: HOME_COPY_ES.title,
  description: HOME_COPY_ES.description,
});

export default function HomePage(): ReactElement {
  return (
    <HomeRoute
      locale="es"
      title={HOME_COPY_ES.title}
      description={HOME_COPY_ES.description}
    />
  );
}
