"use client";

import { useSyncExternalStore } from "react";
import { NAV_GROUPS } from "@/config/navigation";

/**
 * Qué sección está leyendo el visitante, para marcarla en la barra, el panel
 * «Más» y la hoja móvil.
 *
 * Gana la sección que contiene el CENTRO del viewport, y no la primera que
 * asoma: con Viaje ocupando el 72 % de la pantalla se encendía Características
 * por un filo (crítica externa #10). Si el centro cae en un hueco, gana la que
 * más superficie enseña; en los empates, la de abajo, que es la que entra.
 * Una sección que empieza justo bajo la barra gana siempre: es donde deja un
 * enlace, y Historia es más corta que media pantalla.
 * Mientras el centro sigue en el hero no hay ninguna activa, ni arriba del todo
 * aunque el hero sea más bajo que media pantalla (móvil).
 *
 * Es un singleton de módulo: las tres superficies comparten un solo par de
 * listeners y siempre dicen lo mismo.
 */
const ACTIVE_SECTION_IDS: readonly string[] = (
  NAV_GROUPS.find((group) => group.key === "onSite")?.items ?? []
)
  .filter((item) => item.kind === "section")
  .map((item) => item.key);

const VIEWPORT_REFERENCE_FRACTION = 0.5;

let activeKey: string | null = null;
const listeners = new Set<() => void>();

function resolveActiveKey(): string | null {
  if (window.scrollY <= 0) return null;
  const viewport = window.innerHeight;
  const reference = viewport * VIEWPORT_REFERENCE_FRACTION;
  let containing: string | null = null;
  let dominant: string | null = null;
  let largestOverlap = 0;
  let reachedFirst = false;
  const landing =
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) ||
    0;

  for (const id of ACTIVE_SECTION_IDS) {
    const rect = document.getElementById(id)?.getBoundingClientRect();
    if (!rect || rect.top >= viewport || rect.bottom <= 0) continue;
    if (rect.top >= 0 && rect.top <= landing + 1) return id;
    if (rect.top <= reference) reachedFirst = true;
    if (rect.top <= reference && reference < rect.bottom) containing = id;
    const overlap = Math.min(rect.bottom, viewport) - Math.max(rect.top, 0);
    if (overlap >= largestOverlap) {
      largestOverlap = overlap;
      dominant = id;
    }
  }
  return reachedFirst ? (containing ?? dominant) : null;
}

function evaluate(): void {
  const next = resolveActiveKey();
  if (next === activeKey) return;
  activeKey = next;
  listeners.forEach((listener) => listener());
}

function subscribe(onStoreChange: () => void): () => void {
  if (listeners.size === 0) {
    evaluate();
    /* El navegador puede colocar el ancla de la URL después del montaje. */
    window.requestAnimationFrame(evaluate);
    window.addEventListener("scroll", evaluate, { passive: true });
    window.addEventListener("resize", evaluate, { passive: true });
  }
  listeners.add(onStoreChange);

  return () => {
    listeners.delete(onStoreChange);
    if (listeners.size > 0) return;
    window.removeEventListener("scroll", evaluate);
    window.removeEventListener("resize", evaluate);
    activeKey = null;
  };
}

function getSnapshot(): string | null {
  return activeKey;
}

function getServerSnapshot(): string | null {
  return null;
}

export function useActiveSectionKey(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
