"use client";
import type { ReactElement } from "react";
import styled from "styled-components";
import { useFarArt } from "@/hooks/useFarArt";
import { useFragmentLanding } from "@/hooks/useFragmentLanding";
import { useReloadLanding } from "@/hooks/useReloadLanding";
import { useTheme } from "@/theme/ThemeProvider";
import { Story } from "./Story/Story";
import { Journey } from "./Journey/Journey";
import { Features } from "./Features/Features";
import { About } from "./About/About";
import { Contact } from "./Contact/Contact";

/** Los tres `:root` ganan a la regla de tema de `skinImage`. */
const ScFarArt = styled.div`
  display: contents;

  @media (scripting: enabled) {
    :root:root:root &[data-far="true"] {
      *,
      *::before,
      *::after {
        background-image: none;
        border-image-source: none;
      }
    }
  }
`;

/*
 * Las cinco secciones, en el orden en que se leen. Son el mismo árbol en los
 * dos temas; `themeName` solo avisa a los dos hooks de aterrizaje de que el
 * tema guardado ya está aplicado.
 */
export function HomeSections(): ReactElement {
  const { themeName } = useTheme();
  useFragmentLanding(themeName);
  useReloadLanding(themeName);
  const far = useFarArt("features");

  return (
    <>
      <Story />
      <ScFarArt data-far={far}>
        <Features />
        <Journey />
        <Contact />
        <About />
      </ScFarArt>
    </>
  );
}
