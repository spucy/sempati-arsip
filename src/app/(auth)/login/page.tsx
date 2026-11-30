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

  // Security Illustration with 3 pulsing bars
  const SecurityIllustration = () => (
    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
      <h2 className="mb-4 max-w-md text-xl font-bold leading-tight text-white">
        Kelola arsip lebih tertata, cepat, dan terintegrasi.
      </h2>
      <p className="mb-5 max-w-md text-[11.5px] leading-5 text-blue-100">
        Selamat datang di ruang kerja digital untuk menyimpan, memverifikasi, dan menjaga arsip tetap terlindungi.
      </p>

      {/* Animated Bars Container */}
      <div className="mb-4 flex h-14 items-end justify-center gap-4">
        {/* White Bar (pulses opacity) */}
        <motion.div
          className="flex w-4 flex-col items-center justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <div className="h-10 w-full rounded-t-lg bg-white opacity-80" />
          <span className="sr-only">Dokumen</span>
        </motion.div>

        {/* Sky Cyan Bar (pulses scale) */}
        <motion.div
          className="flex w-5 flex-col items-center justify-end"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: [0.8, 1, 0.8], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: 0.2 }}
        >
          <div className="h-12 w-full rounded-t-lg bg-[#0EA5E9]" />
          <span className="sr-only">Verifikasi</span>
        </motion.div>

        {/* Amber Bar (pulses both) */}
        <motion.div
          className="flex w-3 flex-col items-center justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.5, 1, 0.5], y: [0, -4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        >
          <div className="h-14 w-full rounded-t-lg bg-[#F59E0B]" />
          <span className="sr-only">Aman</span>
        </motion.div>
      </div>

      <div className="mb-4 flex items-center justify-center gap-2">
        {[
          ["Dokumen", "bg-white/15"],
          ["Verifikasi", "bg-[#0EA5E9]/35"],
          ["Aman", "bg-amber-400/25"],
        ].map(([label, color]) => (
          <span key={label} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold text-white ${color}`}>
            {label}
          </span>
        ))}
      </div>

      {/* File Icons */}
      <div className="mb-4 flex items-center justify-center gap-4">
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/15 p-2 backdrop-blur-sm"
        >
          <ShieldCheck className="h-5 w-5 text-white" />
        </motion.div>
        <motion.div
          initial={{ rotate: 0, opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/15 p-2 backdrop-blur-sm"
        >
          <Lock className="h-5 w-5 text-white" />
        </motion.div>
      </div>

      <p className="text-[10px] font-semibold tracking-wide text-sky-200">
        SEMPATI · ARSIP DIGITAL TERINTEGRASI
      </p>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-[#EEF4FB] via-[#E5EFFA] to-[#D9E7F6] p-4 sm:flex sm:items-center sm:justify-center sm:p-6">
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(#0B4A8B22_1px,transparent_1px)] [background-size:22px_22px]" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#0EA5E9]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#0B4A8B]/10 blur-3xl" />

      <motion.div
        className="relative z-10 grid w-full max-w-[740px] grid-cols-1 overflow-hidden rounded-[22px] border border-white/80 bg-white shadow-[0_24px_60px_rgba(11,74,139,0.12)] lg:grid-cols-2"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        {/* LEFT SIDE - WHITE FORM AREA (~48%) */}
        <div className="relative flex w-full flex-col">
          <div className="flex flex-1 flex-col px-6 py-6">
            {/* Logo & Brand */}
            <div className="mb-5 flex items-center justify-center">
              <Image
                src="/assets/logo-full.png"
                alt="Logo SEMPATI"
                width={1796}
                height={900}
                priority
                className="mx-auto h-auto max-h-24 w-56 object-contain sm:w-60"
              />
            </div>

            <div className="relative z-20 mx-auto flex w-full max-w-[295px] flex-1 flex-col justify-center">
              <h1 className="mb-2 text-center text-lg font-bold leading-tight text-[#0B4A8B]">
                Masuk ke Akun Anda
              </h1>
              <p className="mb-5 whitespace-nowrap text-center text-[11px] leading-4 text-slate-500">
                Gunakan ID Unik Pegawai untuk mengakses sistem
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

              <form onSubmit={handleLogin} className="relative z-20 space-y-4">
                <div>
                  <label htmlFor="employeeId" className="mb-1.5 block text-[11px] font-semibold text-slate-700">
                    ID Unik Pegawai
                  </label>
                  <div className="relative">
                    <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      id="employeeId"
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="Masukan ID"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="w-full rounded-full border-2 border-slate-200 bg-[#F8FAFC] py-2.5 pl-12 pr-4 text-[11px] transition-all duration-200 focus:border-[#0B4A8B] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="mb-1.5 block text-[11px] font-semibold text-slate-700">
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
                      className="w-full rounded-full border-2 border-slate-200 bg-[#F8FAFC] py-2.5 pl-12 pr-14 text-[11px] transition-all duration-200 focus:border-[#0B4A8B] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center text-slate-400 transition-colors duration-200 hover:text-[#0B4A8B]"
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

                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1 text-[10.5px]">
                  <span className="flex items-center gap-1.5 font-medium text-slate-500">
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
                    className="min-h-11 py-2 text-[10.5px] font-semibold text-[#0B4A8B] transition-colors duration-200 hover:text-[#08365F] hover:underline underline-offset-4"
                  >
                    Lupa Kata Sandi?
                  </button>
                </div>

                <motion.button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  whileTap={{ scale: 0.97 }}
                  className="w-full whitespace-nowrap rounded-full bg-[#0B4A8B] px-6 py-2.5 text-[13px] font-semibold text-white shadow-lg transition-all duration-200 hover:bg-[#08365F] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <span className="flex items-center justify-center" aria-label="Sedang masuk">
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

              <p className="mx-auto mt-6 max-w-[300px] text-center text-[10.5px] font-medium leading-4 text-slate-400">
                Akun pegawai dibuat oleh Administrator. Tidak tersedia pendaftaran mandiri.
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE - BLUE GRADIENT (~52%) */}
        <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#0B4A8B] via-[#0D539E] to-[#072E59] lg:flex lg:p-6">
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0EA5E9]/25 blur-3xl" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
          <div className="absolute inset-0">
            <svg className="pointer-events-none absolute top-0 right-0 w-full h-full" viewBox="0 0 600 600" fill="none">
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
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-password-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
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
                  <h2 id="forgot-password-title" className="text-base font-bold text-[#0B4A8B]">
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
                      className="w-full pl-10 pr-4 py-3 rounded-full border-2 border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4A8B]/15 focus:border-[#0B4A8B] transition-all duration-200"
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