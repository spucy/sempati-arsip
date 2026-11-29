"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

interface BentoCardProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function BentoCard({ children, className = "", delay = 0 }: BentoCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className={`rounded-[22px] border border-[#E2E8F0] bg-white p-5 shadow-[0_2px_12px_rgba(11,74,139,0.04)] transition-colors hover:border-[#0EA5E9]/40 ${className}`}
    >
      {children}
    </motion.div>
  );
}
