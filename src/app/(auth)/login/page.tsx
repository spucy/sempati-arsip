"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { ArchiveSecurityIllustration } from "@/components/ui/ArchiveSecurityIllustration";

export default function LoginPage() {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotId, setForgotId] = useState("");
  const [forgotNotes, setForgotNotes] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotResult, setForgotResult] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error ?? "Login gagal.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server SEMPATI.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setForgotResult(null);
    setForgotLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: forgotId,
          notes: forgotNotes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setForgotResult({
          type: "error",
          text: data.error ?? "Gagal mengirim permintaan reset kata sandi.",
        });
        return;
      }
      setForgotResult({ type: "success", text: data.message });
      setForgotId("");
      setForgotNotes("");
    } catch {
      setForgotResult({
        type: "error",
        text: "Terjadi gangguan jaringan saat mengirim permintaan.",
      });
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4 overflow-hidden">
      <div className="relative isolate w-full max-w-4xl bg-white rounded-[48px] shadow-2xl border border-slate-200/80 overflow-hidden flex">
        <motion.div
          className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[#0B4A8B] to-[#0EA5E9] rounded-full-bt-full -top-20 -right-20 opacity-30"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 0.3, scale: 1 }}
          transition={{ duration: 0.8 }}
        />
        <div className="hidden lg:block flex-1 bg-gradient-to-br from-[#0B4A8B] via-[#0E5AA7] to-[#073363] overflow-hidden">
          <svg
            className="absolute bottom-0 left-[-20%] w-[400px] h-full"
            viewBox="0 0 400 400"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
          >
            <path
              d="M0 0Q150 150 300 0V400H0Z"
              fill="url(#waveGradient)"
              fillOpacity="0.15"
            />
            <defs>
              <linearGradient id="waveGradient" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#0EA5E9" />
                <stop stopColor="#0284C7" />
              </linearGradient>
            </defs>
          </svg>
          <div className="relative z-10 flex h-full flex-col items-center justify-center p-12 text-left">
            <ArchiveSecurityIllustration />
          </div>
        </div>
        <div className="flex-1 flex flex-col bg-white rounded-tr-none rounded-br-none rounded-[48px] rounded-bl-[48px] lg:rounded-[48px]">
          <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-slate-200 to-transparent" />
          <div className="h-1.5 bg-gradient-to-r from-[#0B4A8B] via-[#0EA5E9] to-[#0284C7]" />
          <div className="p-6 sm:p-8 lg:p-10 flex-1 flex flex-col">
            <div className="lg:hidden flex justify-center mb-6">
              <Image
                src="/logo-sempati.png"
                alt="Logo SEMPATI"
                width={64}
                height={64}
                priority
                className="h-16 w-auto object-contain"
              />
            </div>
            <div className="flex flex-col items-center text-center mb-6">
              <h1 className="text-2xl font-extrabold text-[#0B4A8B] tracking-tight">
                Login
              </h1>
              <p className="text-sm text-slate-500 mt-1.5 font-medium">
                Masuk menggunakan ID Unik pegawai Anda
              </p>
            </div>
            {errorMessage && (
              <motion.div
                role="alert"
                className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {errorMessage}
              </motion.div>
            )}
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label
                  htmlFor="employeeId"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  ID Unik Pegawai
                </label>
                <div className="relative">
                  <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="employeeId"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Contoh: ADM001"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-full border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-12 py-3 rounded-full border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B4A8B] transition-colors duration-200"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0284C7]" />
                  Sesi Terenkripsi Internal
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setForgotResult(null);
                    setForgotId(employeeId);
                    setForgotOpen(true);
                  }}
                  className="text-xs font-semibold text-[#0B4A8B] hover:text-[#08365F] transition-colors duration-200 underline-offset-4 hover:underline"
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{ scale: 0.97 }}
                className="w-full py-3 px-4 rounded-full bg-[#0B4A8B] hover:bg-[#08365F] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-md transition-all duration-200 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg
                      className="h-4 w-4 mr-2 animate-spin"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A8 8 0 012.09 12H0c0 3.95 1.493 7.524 3.986 10.291l-.001-.001z"
                      />
                    </svg>
                  </span>
                ) : (
                  "Masuk ke SEMPATI"
                )}
              </motion.button>
            </form>
            <p className="mt-6 text-center text-xs text-slate-400 font-medium">
              Akun pegawai dibuat oleh Administrator. Tidak tersedia pendaftaran mandiri.
            </p>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {forgotOpen && (
          <motion.div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setForgotOpen(false)}
          >
            <motion.div
              className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-9 h-9 rounded-xl bg-[#F4F7FB] text-[#0B4A8B] flex items-center justify-center border border-slate-200">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0B4A8B]">
                    Permintaan Reset Kata Sandi
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tiket akan dikirim ke Administrator untuk reset ke kata sandi default
                  </p>
                </div>
              </div>
              {forgotResult && (
                <motion.div
                  className={`mt-4 rounded-xl px-4 py-3 text-sm border ${
                    forgotResult.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {forgotResult.text}
                </motion.div>
              )}
              <form onSubmit={handleForgotSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    ID Unik Pegawai
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masukkan ID unik Anda"
                    value={forgotId}
                    onChange={(e) => setForgotId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-full border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Mis. Lupa kata sandi setelah ganti perangkat"
                    value={forgotNotes}
                    onChange={(e) => setForgotNotes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-full border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <motion.button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 rounded-full border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-all duration-200"
                  >
                    Tutup
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={forgotLoading}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 rounded-full bg-[#0B4A8B] hover:bg-[#08365F] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-all duration-200"
                  >
                    {forgotLoading ? "Mengirim..." : "Kirim Permintaan"}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}