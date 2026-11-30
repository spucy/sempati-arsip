"use client";

/* eslint-disable react-hooks/static-components -- illustrations are local, stateless render helpers. */
import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from "lucide-react";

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

  // Wave Divider SVG - smooth S-curve separation
  const WaveDivider = () => (
    <svg
      className="absolute inset-y-0 left-[-1px] z-10 hidden lg:block"
      viewBox="0 0 100 800"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 0C40 150 40 250 0 400C-40 550 -40 650 0 800H100V0H0Z" fill="#0B4A8B" opacity="0.1" />
    </svg>
  );

  // Security Illustration with 3 pulsing bars
  const SecurityIllustration = () => (
    <div className="flex h-full w-full flex-col items-center justify-center px-8 pb-12 pt-20 text-center">
      <h2 className="mb-6 max-w-md text-3xl font-bold leading-tight text-white">
        Kelola arsip lebih tertata, cepat, dan terintegrasi.
      </h2>
      <p className="mb-8 max-w-md text-base leading-7 text-blue-100">
        Selamat datang di ruang kerja digital untuk menyimpan, memverifikasi, dan menjaga arsip tetap terlindungi.
      </p>

      {/* Animated Bars Container */}
      <div className="mb-10 flex h-32 items-end justify-center gap-6">
        {/* White Bar (pulses opacity) */}
        <motion.div
          className="flex w-4 flex-col items-center justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <div className="h-20 w-full rounded-t-lg bg-white opacity-80" />
          <span className="mt-2 text-xs text-white/80">Dokumen</span>
        </motion.div>

        {/* Sky Cyan Bar (pulses scale) */}
        <motion.div
          className="flex w-5 flex-col items-center justify-end"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: [0.8, 1, 0.8], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: 0.2 }}
        >
          <div className="h-24 w-full rounded-t-lg bg-[#0EA5E9]" />
          <span className="mt-2 text-xs text-white/80">Verifikasi</span>
        </motion.div>

        {/* Amber Bar (pulses both) */}
        <motion.div
          className="flex w-3 flex-col items-center justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.5, 1, 0.5], y: [0, -4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        >
          <div className="h-28 w-full rounded-t-lg bg-[#F59E0B]" />
          <span className="mt-2 text-xs text-white/80">Aman</span>
        </motion.div>
      </div>

      {/* File Icons */}
      <div className="mb-6 flex items-center justify-center gap-8">
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="rounded-xl bg-[#0B4A8B]/40 p-4"
        >
          <ShieldCheck className="h-8 w-8 text-white" />
        </motion.div>
        <motion.div
          initial={{ rotate: 0, opacity: 0 }}
          animate={{ rotate: 360, opacity: 1 }}
          transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
          className="rounded-xl bg-[#0EA5E9]/40 p-4"
        >
          <Lock className="h-8 w-8 text-white" />
        </motion.div>
      </div>

      <p className="text-xs font-semibold tracking-wide text-sky-200">
        SEMPATI · ARSIP DIGITAL TERINTEGRASI
      </p>
    </div>
  );

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white p-4 sm:flex sm:items-center sm:justify-center sm:p-6">
      {/* Background gradients */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-gradient-to-br from-[#0B4A8B]/20 to-[#0EA5E9]/20 rounded-full blur-3xl -top-48 -left-48" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-gradient-to-tl from-[#0EA5E9]/20 to-[#0B4A8B]/20 rounded-full blur-3xl -bottom-48 -right-48" />

      <motion.div
        className="relative flex w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl"
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* LEFT SIDE - WHITE FORM AREA (~48%) */}
        <div className="relative flex w-full flex-col lg:w-[48%]">
          <div className="p-8 sm:p-10 lg:p-12 flex-1 flex flex-col">
            {/* Logo & Brand */}
            {/* Logo SEMPATI - Navy with white bird emblem */}
            <div className="mb-10 flex items-center justify-center">
              <Image
                src="/assets/logo-corporate.png"
                alt="Logo SEMPATI"
                width={180}
                height={48}
                priority
                className="h-12 w-auto object-contain"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
              <h1 className="text-2xl font-bold text-[#0B4A8B] text-center mb-2">
                Masuk ke Akun Anda
              </h1>
              <p className="text-sm text-slate-500 text-center mb-8">
                Gunakan ID Unik pegawai untuk mengakses sistem
              </p>

              {errorMessage && (
                <motion.div
                  role="alert"
                  className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {errorMessage}
                </motion.div>
              )}

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label htmlFor="employeeId" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    ID Unik Pegawai
                  </label>
                  <div className="relative">
                    <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      id="employeeId"
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="Contoh: ADM001"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 rounded-full border-2 border-slate-300 bg-white text-sm focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-12 pr-14 py-4 rounded-full border-2 border-slate-300 bg-white text-sm focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15 focus:border-[#0B4A8B] transition-all duration-200"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B4A8B] transition-colors duration-200"
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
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
                  className="w-full py-4 px-6 rounded-full bg-[#0B4A8B] hover:bg-[#08365F] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-lg transition-all duration-200 cursor-pointer"
                >
                  {loading ? (
                    <span className="flex items-center justify-center">
                      <svg className="h-5 w-5 mr-2 animate-spin" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A8 8 0 012.09 12H0c0 3.95 1.493 7.524 3.986 10.291l-.001-.001z" />
                      </svg>
                    </span>
                  ) : (
                    "Masuk ke SEMPATI"
                  )}
                </motion.button>
              </form>

              <p className="mt-8 text-center text-xs text-slate-400 font-medium">
                Akun pegawai dibuat oleh Administrator. Tidak tersedia pendaftaran mandiri.
              </p>
            </div>
          </div>
        </div>

        {/* WAVE DIVIDER */}
        <WaveDivider />

        {/* RIGHT SIDE - BLUE GRADIENT (~52%) */}
        <div className="relative hidden min-h-[620px] flex-1 overflow-hidden bg-gradient-to-br from-[#0B4A8B] via-[#0E5AA7] to-[#073363] lg:flex">
          <div className="absolute inset-0">
            <svg className="absolute top-0 right-0 w-full h-full" viewBox="0 0 600 600" fill="none">
              <circle cx="500" cy="-100" r="300" fill="white" opacity="0.05" />
              <circle cx="550" cy="-150" r="200" fill="#0EA5E9" opacity="0.08" />
            </svg>
          </div>
          <SecurityIllustration />
        </div>
      </motion.div>

      {/* FORGOT PASSWORD MODAL */}
      <AnimatePresence>
        {forgotOpen && (
          <motion.div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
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
                  <label htmlFor="forgotId" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    ID Unik Pegawai
                  </label>
                  <div className="relative">
                    <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="forgotId"
                      type="text"
                      required
                      placeholder="Masukkan ID unik Anda"
                      value={forgotId}
                      onChange={(e) => setForgotId(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-full border-2 border-slate-300 bg-white text-sm focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="forgotNotes" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <input
                    id="forgotNotes"
                    type="text"
                    placeholder="Mis. Lupa kata sandi setelah ganti perangkat"
                    value={forgotNotes}
                    onChange={(e) => setForgotNotes(e.target.value)}
                    className="w-full px-4 py-3 rounded-full border-2 border-slate-300 bg-white text-sm focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15 focus:border-[#0B4A8B] transition-all duration-200"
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