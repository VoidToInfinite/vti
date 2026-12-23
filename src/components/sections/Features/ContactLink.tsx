import type { ReactElement, ReactNode } from "react";
import { focusNavAnchorTarget } from "@/components/layout/Navbar/navAnchorFocus";
import { ScTextLink } from "@/components/scenes/materia/Paper";
import type { NavItem } from "@/config/navigation";

const CONTACT_ANCHOR: NavItem = {
  key: "contact",
  href: "#contact",
  kind: "section",
};

export function ContactLink({
  children,
}: {
  readonly children: ReactNode;
}): ReactElement {
  return (
    <ScTextLink
      href={CONTACT_ANCHOR.href}
      onClick={() => focusNavAnchorTarget(CONTACT_ANCHOR)}
    >
      {children} <span aria-hidden="true">→</span>
    </ScTextLink>
  );
}
