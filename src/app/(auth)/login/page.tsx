"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State modal Lupa Kata Sandi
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

      setForgotResult({
        type: "success",
        text: data.message,
      });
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
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex">
        {/* Left panel: Logo SEMPATI */}
        <div className="hidden lg:block flex-1 bg-gradient-to-br from-[#0B4A8B] via-[#08365F] to-[#0B4A8B]/90 flex-col items-center justify-center p-8 rounded-3xl xl:rounded-3xl overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(14,165,233,0.15),transparent_60%)]" />
          <div className="z-10 flex flex-col items-center text-center px-6">
            <Image
              src="/logo-sempati.png"
              alt="Logo SEMPATI"
              width={120}
              height={120}
              priority
              className="h-28 w-auto drop-shadow-2xl mb-6"
            />
            <h1 className="text-3xl font-extrabold text-white tracking-wider mb-3 drop-shadow-lg">
              SEMPATI
            </h1>
            <p className="text-sky-200 font-medium mb-4 leading-relaxed max-w-xs">
              Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
            </p>
            <div className="grid grid-cols-3 gap-2.5 mt-auto">
              <div className="text-center">
                <p className="text-2xl font-bold text-white">500+</p>
                <p className="text-xs text-sky-300">Arsip</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-white">3+</p>
                <p className="text-xs text-sky-300">Unit</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-white">24/7</p>
                <p className="text-xs text-sky-300">Aman</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right panel: Login Form */}
        <div className="flex-1 flex flex-col bg-white rounded-tr-none rounded-br-none rounded-[32px] rounded-bl-[32px] rounded-br-[32px] lg:rounded-3xl">
          <div className="h-1.5 bg-gradient-to-r from-[#0B4A8B] via-[#0EA5E9] to-[#0284C7]" />

          <div className="p-6 sm:p-8 lg:p-10 flex-1 flex flex-col">
            {/* Logo mobile */}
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
              <div
                role="alert"
                className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="employeeId"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  ID Unik Pegawai
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="employeeId"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Contoh: ADM001"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B4A8B] transition-colors duration-200"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7]" />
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

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0B4A8B] hover:bg-[#08365F] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-md transition-all duration-200 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="w-4 h-4 mr-2 animate-spin" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A8 8 0 012.09 12H0c0 3.95 1.493 7.524 3.986 10.291l-.001-.001z" />
                    </svg>
                  </span>
                ) : (
                  "Masuk ke SEMPATI"
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400 font-medium">
              Akun pegawai dibuat oleh Administrator. Tidak tersedia pendaftaran mandiri.
            </p>
          </div>
        </div>
      </div>

      {/* Modal Lupa Kata Sandi */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 animate-in fade-in duration-200">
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
              <div
                className={`mt-4 rounded-xl px-4 py-3 text-sm border ${
                  forgotResult.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {forgotResult.text}
              </div>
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200 uppercase tracking-wider"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4A8B]/20 focus:border-[#0B4A8B] transition-all duration-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-all duration-200"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="px-4 py-2 rounded-xl bg-[#0B4A8B] hover:bg-[#08365F] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-all duration-200"
                >
                  {forgotLoading ? "Mengirim..." : "Kirim Permintaan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
