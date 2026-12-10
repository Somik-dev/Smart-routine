"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

export function PageEntrance({ children, className }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();

  return <motion.div
    className={className}
    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: reduceMotion ? 0 : 0.32, ease: "easeOut" }}
  >{children}</motion.div>;
}
