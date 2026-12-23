import { css, type RuleSet } from "styled-components";

/** Sin JavaScript nadie escribe `data-theme`: decide la preferencia del sistema. */
export const darkWithoutScript =
  "@media (scripting: none) and (prefers-color-scheme: dark)";

/** Declaraciones de una pieza que solo valen en el tema oscuro. */
export function dark(declarations: string): RuleSet {
  return css`
    :root[data-theme="dark"] & {
      ${declarations}
    }
    ${darkWithoutScript} {
      ${declarations}
    }
  `;
}
