"use client";

import { motion } from "framer-motion";
import { FileLock, Shield, Calendar } from "lucide-react";

export function ArchiveSecurityIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center justify-center p-8 text-center"
    >
      <div className="relative mb-6">
        <motion.div
          animate={{ rotate: [0, -2, 0, 2, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-4 -right-4 rounded-full bg-[#0EA5E9]/20 p-2"
        >
          <Shield className="h-6 w-6 text-[#0EA5E9]" />
        </motion.div>
        <div className="h-32 w-32 rounded-full bg-gradient-to-br from-[#0B4A8B] to-[#0EA5E9] flex items-center justify-center">
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex flex-col items-center"
          >
            <FileLock className="h-8 w-8 text-white" />
            <Calendar className="absolute bottom-2 h-4 w-4 text-white/80" />
          </motion.div>
        </div>
      </div>
      <h3 className="text-lg font-bold text-[#0B4A8B] mb-2">Keamanan Terjamin</h3>
      <p className="text-sm text-slate-600 max-w-xs">
        Arsip disimpan dengan enkripsi end-to-end dan kepemilikan terverifikasi
      </p>
    </motion.div>
  );
}