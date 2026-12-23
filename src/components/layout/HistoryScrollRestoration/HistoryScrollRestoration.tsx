"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { focusAnchorTarget } from "@/components/layout/Navbar/navAnchorFocus";
import { useHistoryScrollRestoration } from "@/hooks/useHistoryScrollRestoration";

/**
 * Componente nulo que monta el restituidor de los recorridos del historial
 * (`useHistoryScrollRestoration`, F20-A). Existe solo porque `Providers` llama
 * a sus hooks por encima de `ThemeProvider` y la ruta renderizada llega por
 * `usePathname`, que tiene que leerse dentro del árbol. No pinta nada.
 *
 * `usePathname` puede devolver `null` fuera del App Router (los tests que
 * montan `Providers` a pelo): ahí ninguna restitución pendiente encuentra su
 * ruta y el hook se queda anotando, sin mover nada.
 */
export function HistoryScrollRestoration(): null {
  const pathname: string | null = usePathname();
  useHistoryScrollRestoration(pathname ?? "");

  /* La barra y el pie sobreviven al cambio de ruta y con ellos su foco: quien
     abre otra página desde ahí no sabría que ha cambiado, y desde el pie
     empezaría por el final. La hoja del móvil se cierra y lo deja en `body`. */
  const previousPathname = useRef(pathname);
  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (window.location.hash !== "") return;
    const { activeElement, body } = document;
    const stale =
      activeElement === body || activeElement?.closest("header, footer");
    if (!stale) return;
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [pathname]);
  /* Atrás y Adelante entre anclas devuelven la vista a su sección, pero no el
     foco: el siguiente Tab salía de la sección que se acaba de dejar. */
  useEffect(() => {
    const followHash = (): void => {
      if (window.location.pathname !== previousPathname.current) return;
      focusAnchorTarget(window.location.hash.slice(1) || "main");
    };
    window.addEventListener("popstate", followHash);
    return () => window.removeEventListener("popstate", followHash);
  }, []);
  return null;
}
