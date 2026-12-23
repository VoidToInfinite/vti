import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AboutRoute, aboutMetadata } from "../../AboutRoute";

export const metadata: Metadata = aboutMetadata("en");

export default function EnAboutPage(): ReactElement {
  return <AboutRoute locale="en" />;
}
