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
    <div className="min-h-screen bg-gradient-to-br from-[#0F2952] via-[#15366B] to-[#0D9488]/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#0F2952] via-[#2563EB] to-[#0D9488]" />

        <div className="p-8 sm:p-10">
          {/* Logo beserta tulisan SEMPATI tepat di atas tulisan Login */}
          <div className="flex flex-col items-center text-center mb-6">
            <Image
              src="/assets/logo-full.png"
              alt="Logo SEMPATI"
              width={260}
              height={80}
              priority
              className="h-20 w-auto object-contain mb-4"
            />
            <h1 className="text-2xl font-bold text-[#0F2952] tracking-tight">
              Login
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Masuk menggunakan ID Unik pegawai Anda
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="employeeId"
                className="block text-sm font-medium text-slate-700 mb-1.5"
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
                  placeholder="Contoh: ADM001 atau ARS001"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition uppercase"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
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
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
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
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                Sesi Terenkripsi Internal
              </span>
              <button
                type="button"
                onClick={() => {
                  setForgotResult(null);
                  setForgotId(employeeId);
                  setForgotOpen(true);
                }}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#0F2952] transition"
              >
                Lupa Kata Sandi?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F2952] hover:bg-[#173B75] disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
            >
              {loading ? "Memverifikasi..." : "Masuk ke SEMPATI"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            Akun pegawai dibuat oleh Administrator. Tidak tersedia pendaftaran mandiri.
          </p>
        </div>
      </div>

      {/* Modal Lupa Kata Sandi */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F2952]">
                  Permintaan Reset Kata Sandi
                </h2>
                <p className="text-xs text-slate-500">
                  Tiket akan dikirim ke Administrator untuk reset ke password default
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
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
