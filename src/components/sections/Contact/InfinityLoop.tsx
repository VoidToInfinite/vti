import type { CSSProperties, ReactElement } from "react";
import styled, { keyframes } from "styled-components";
import { INFINITY_PARTS } from "./contact.layers";
import { space } from "@/theme/tokens/space";
import { wide } from "@/theme/tokens/grid";

const join = keyframes`
  from {
    translate: var(--from);
  }
`;

const ScLoop = styled.div`
  position: relative;
  order: -1;
  margin: 0 calc(-1 * ${space[2]}) ${space[5]};
  aspect-ratio: 1500 / 760;
  view-timeline: --loop;

  img {
    position: absolute;
    inset: 0;
    height: auto;

    @media (prefers-reduced-motion: no-preference) {
      @supports ((animation-timeline: view()) and (animation-range: entry)) {
        animation: ${join} linear both;
        animation-timeline: --loop;
        animation-range: entry 10% cover 40%;
      }
    }
  }

  [data-ink] {
    mix-blend-mode: var(--e-ink-blend);
  }

  [data-pixel] {
    image-rendering: pixelated;
  }

  [data-skin="light"] {
    display: var(--e-light);
  }

  [data-skin="dark"] {
    display: var(--e-dark);
  }

  ${wide} {
    order: 0;
    margin: 0 calc(-80 * var(--s)) 0 0;
  }
`;

export function InfinityLoop(): ReactElement {
  return (
    <ScLoop aria-hidden="true">
      {INFINITY_PARTS.map((part) => (
        <img
          key={part.src}
          src={`/e/${part.src}.webp`}
          alt=""
          width={1500}
          height={760}
          loading="lazy"
          decoding="async"
          data-skin={part.skin}
          data-ink={"ink" in part || undefined}
          data-pixel={"pixel" in part || undefined}
          style={{ "--from": part.from } as CSSProperties}
        />
      ))}
    </ScLoop>
  );
}
