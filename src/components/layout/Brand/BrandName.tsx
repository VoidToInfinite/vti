import type { ReactElement } from "react";
import styled from "styled-components";

/** Tope por ancho: con la letra al doble en 320 px no cabe entera a su tamaño. */
const ScBrandName = styled.span`
  overflow-wrap: anywhere;
  font-size: clamp(0.85rem, 8.8vw, 100%);
  font-family: ${({ theme }) => theme.data.type.fontBody};
  font-weight: 700;
  letter-spacing: 0.01em;
  color: ${({ theme }) => theme.data.semantic.text};
`;

export function BrandName(): ReactElement {
  return <ScBrandName>VoidToInfinite</ScBrandName>;
}
