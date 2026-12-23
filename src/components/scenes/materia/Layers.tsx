import type { CSSProperties, ReactElement } from "react";
import styled from "styled-components";
import { drifts } from "./materia.styles";

/** `both`: un fichero por tema. `shared`: el mismo en los dos. */
export type LayerSkin = "both" | "shared" | "light" | "dark";

export interface Layer {
  readonly src: string;
  readonly skin: LayerSkin;
  /** Posición y ancho en unidades del lienzo de 1440. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  /** Deriva del parallax. Sin ella la capa no se mueve. */
  readonly d?: number;
  /** Medidas reales del fichero. */
  readonly width: number;
  readonly height: number;
  readonly pixel?: boolean;
  /** Tinta: se mezcla con lo que tiene debajo. */
  readonly ink?: boolean;
  readonly kind?: "figure" | "backdrop" | "band";
}

type LayerStyle = CSSProperties & Record<`--${string}`, number>;

/** Posición de una pieza en el lienzo, para capas que no son una imagen. */
export function place(layer: Pick<Layer, "x" | "y" | "w" | "d">): LayerStyle {
  return {
    "--x": layer.x,
    "--y": layer.y,
    "--w": layer.w,
    ...(layer.d === undefined ? {} : { "--d": layer.d }),
  };
}

const ScLayer = styled.img`
  position: absolute;
  left: calc(var(--x) * var(--u));
  top: calc(var(--y) * var(--u));
  width: calc(var(--w) * var(--u));
  max-width: none;
  height: auto;

  &[data-pixel] {
    image-rendering: pixelated;
  }

  &[data-ink] {
    mix-blend-mode: var(--e-ink-blend);
  }

  &[data-drift] {
    ${drifts}
  }

  &[data-skin="light"] {
    display: var(--e-light);
  }

  &[data-skin="dark"] {
    display: var(--e-dark);
  }
`;

const FOLDER = { light: "claro", dark: "oscuro", shared: "comun" } as const;

export function Layers({
  layers,
}: {
  readonly layers: readonly Layer[];
}): ReactElement {
  return (
    <>
      {layers.flatMap((layer) => {
        const skins =
          layer.skin === "both"
            ? (["light", "dark"] as const)
            : ([layer.skin] as const);
        return skins.map((skin) => (
          <ScLayer
            key={`${skin}-${layer.src}`}
            src={`/e/${FOLDER[skin]}/${layer.src}.webp`}
            alt=""
            width={layer.width}
            height={layer.height}
            loading="lazy"
            decoding="async"
            style={place(layer)}
            data-skin={skin}
            data-kind={layer.kind}
            data-pixel={layer.pixel || undefined}
            data-ink={layer.ink || undefined}
            data-drift={layer.d === undefined ? undefined : true}
          />
        ));
      })}
    </>
  );
}

/** Borde entre dos materiales: papel rasgado o trama de puntos. */
export const ScTear = styled.img`
  position: absolute;
  z-index: 1;
  left: 0;
  width: 100%;
  max-width: none;
  height: auto;
  pointer-events: none;

  &[data-skin="light"] {
    display: var(--e-light);
  }

  &[data-skin="dark"] {
    display: var(--e-dark);
  }
`;

export function Tear({
  src,
  className,
}: {
  readonly src: string;
  readonly className?: string;
}): ReactElement {
  return (
    <>
      {(["light", "dark"] as const).map((skin) => (
        <ScTear
          key={skin}
          className={className}
          src={`/e/${FOLDER[skin]}/${src}.webp`}
          alt=""
          width={1800}
          height={300}
          loading="lazy"
          decoding="async"
          data-skin={skin}
        />
      ))}
    </>
  );
}
