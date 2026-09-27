"use client";

/**
 * Something surfacing out of the dark: it arrives from blur and shadow, a
 * little low, and settles sharp. The site's one entrance for the hidden-world
 * pages, so every discovery moves at the same unhurried pace.
 *
 * Transform/opacity/filter only — nothing here can shift layout (CLS 0). It
 * plays once; scrolling back up does not make the world forget it was found.
 */

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function Materialize({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.6, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
