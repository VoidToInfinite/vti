import styled from "styled-components";
import { materia } from "@/theme/tokens/materia";
import { space } from "@/theme/tokens/space";
import { type } from "@/theme/tokens/type";
import { hyphenated, driftBlock, reading, skinImage } from "./materia.styles";
import { enlarged, grid, wide } from "@/theme/tokens/grid";

/** Hoja sobre la que se escribe. Contiene su parallax. */
export const ScPaper = styled.div`
  position: relative;
  z-index: 1;
  padding: ${space[6]} var(--m) ${space[8]};
  background-position: top;
  background-size: 100vw auto;
  background-repeat: repeat-y;
  color: ${materia.body};
  ${reading("text")}
  line-height: ${type.scale.body.lineHeight};
  ${hyphenated}
  ${skinImage("papel")}
  ${driftBlock}

  ${wide} {
    padding-block: calc(100 * var(--s)) calc(90 * var(--s));
  }
`;

/** Titular ancho y texto en columna estrecha. */
export const ScPair = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${space[5]} calc(60 * var(--s));

  > * {
    max-width: ${grid.measure};
  }

  ${wide} {
    grid-template-columns: minmax(0, 1fr) minmax(0, calc(414 * var(--s)));
  }
`;

export const ScPaperTitle = styled.h2`
  max-width: 9.5em;
  margin: 0;
  color: ${materia.ink};
  font: 800 ${type.canvas.title} / ${type.leading.title} ${type.fontPaper};
  letter-spacing: -0.02em;
  text-wrap: balance;

  ${enlarged} {
    font-size: max(${type.scale.body.size}, 13vw);
  }
`;

/** Enlace de texto dentro de una materia. */
export const ScTextLink = styled.a`
  display: inline-block;
  padding-block: 0.4em;
  color: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.25em;
`;

/** El mismo enlace dentro de una frase. */
export const ScInlineLink = styled(ScTextLink)`
  display: inline;
  padding-block: 0;
`;
