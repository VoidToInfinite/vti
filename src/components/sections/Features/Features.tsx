"use client";

import type { ReactElement } from "react";
import { Imagine } from "./Imagine";
import { Learn } from "./Learn";
import { Play } from "./Play";

/** Las tres materias: papel para aprender, tinta para imaginar, pixel para jugar. */
export function Features(): ReactElement {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
    >
      <Learn />
      <Imagine />
      <Play />
    </section>
  );
}
