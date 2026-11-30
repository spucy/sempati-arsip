"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export function SplashScreen() {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShow(false), 950);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="sempati-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-[#0B4A8B] via-[#0E5AA7] to-[#073363]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl bg-white p-5 shadow-2xl"
          >
            <Image src="/logo-sempati.png" alt="SEMPATI" width={240} height={96} priority className="h-24 w-auto object-contain" />
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-white/90"
          >
            Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
