import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AboutRoute, aboutMetadata } from "../../AboutRoute";

export const metadata: Metadata = aboutMetadata("es");

export default function AboutPage(): ReactElement {
  return <AboutRoute locale="es" />;
}
