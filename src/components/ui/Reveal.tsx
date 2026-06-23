import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Tasteful, subtle scroll reveal (the one React island on the page).
 *
 * - Hydrated with `client:visible`, so it costs nothing until scrolled near.
 * - Respects `prefers-reduced-motion`: renders plain, fully-visible content.
 * - Tagged `.js-reveal` so a <noscript> rule in the Layout forces visibility
 *   for users without JS (framer-motion's initial inline opacity:0 is overridden).
 *
 * Note: we use the full `motion` import rather than LazyMotion + `m`, because
 * `whileInView` (the viewport trigger this whole component relies on) is not in
 * the lighter `domAnimation` feature set. Framer Motion is a required part of
 * the stack, so its bundle is the page's main JS cost by design.
 */
interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger helper, in seconds. */
  delay?: number;
  /** Vertical travel distance, px. */
  y?: number;
}

export default function Reveal({
  children,
  className = "",
  delay = 0,
  y = 18,
}: RevealProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={`js-reveal ${className}`}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
