"use client";

import { useEffect, useState } from "react";

/**
 * `true` mientras el arte de fondo de lo que hay más allá de `sectionId` puede
 * esperar: quien no baja no lo descarga. Se resuelve al primer desplazamiento
 * o si esa sección ya asoma (pantalla muy alta, enlace con ancla), y no vuelve
 * atrás.
 */
export function useFarArt(sectionId: string): boolean {
  const [far, setFar] = useState(true);

  useEffect(() => {
    if (!far) return;
    const check = (): void => {
      const top = document
        .getElementById(sectionId)
        ?.getBoundingClientRect().top;
      if (window.scrollY > 0 || top === undefined || top < window.innerHeight) {
        setFar(false);
      }
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [far, sectionId]);

  return far;
}
