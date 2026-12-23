import type { ReactElement } from "react";
import styled from "styled-components";

/** Con la letra al doble en 320 px baja un peldaño para no partirse. */
const ScBrandName = styled.span`
  overflow-wrap: anywhere;
  font-family: ${({ theme }) => theme.data.type.fontBody};
  font-weight: 700;
  letter-spacing: 0.01em;
  color: ${({ theme }) => theme.data.semantic.text};

  @media (max-width: 17em) {
    font-size: ${({ theme }) => theme.data.type.scale.caption.size};
  }
`;

export function BrandName(): ReactElement {
  return <ScBrandName>VoidToInfinite</ScBrandName>;
}
