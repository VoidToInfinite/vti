import type { ReactElement } from "react";
import styled from "styled-components";

const ScBrandName = styled.span`
  overflow-wrap: anywhere;
  font-family: ${({ theme }) => theme.data.type.fontBody};
  font-weight: 700;
  letter-spacing: 0.01em;
  color: ${({ theme }) => theme.data.semantic.text};
`;

export function BrandName(): ReactElement {
  return <ScBrandName>VoidToInfinite</ScBrandName>;
}
