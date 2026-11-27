"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  DatabaseBackup,
  KeyRound,
  MonitorSmartphone,
  Plus,
  Save,
  Shield,
  Trash2,
} from "lucide-react";

interface SessionItem {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  lastSeenAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface UnitItem {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export default function PengaturanPage() {
  const [roleCode, setRoleCode] = useState<"ADMIN" | "ARSIPARIS">("ARSIPARIS");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [newUnitCode, setNewUnitCode] = useState("");
  const [newUnitName, setNewUnitName] = useState("");
  const [warningDays, setWarningDays] = useState(90);
  const [sessionMinutes, setSessionMinutes] = useState(480);
  const [orgName, setOrgName] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function loadData() {
    const [meRes, sessRes, unitRes, setRes] = await Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/sessions", { cache: "no-store" }),
      fetch("/api/units", { cache: "no-store" }),
      fetch("/api/settings", { cache: "no-store" }),
    ]);

    if (meRes.ok) {
      const d = await meRes.json();
      setRoleCode(d.user.roleCode);
    }
    if (sessRes.ok) {
      const d = await sessRes.json();
      setSessions(d.sessions ?? []);
    }
    if (unitRes.ok) {
      const d = await unitRes.json();
      setUnits(d.units ?? []);
    }
    if (setRes.ok) {
      const d = await setRes.json();
      for (const s of d.settings ?? []) {
        if (s.key === "app.identity") {
          setOrgName(s.value?.organizationName ?? "");
        }
        if (s.key === "retention.warningDays") {
          setWarningDays(s.value?.activeWarningDays ?? 90);
        }
        if (s.key === "security.session") {
          setSessionMinutes(s.value?.sessionDurationMinutes ?? 480);
        }
      }
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    const data = await res.json();

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }

    setFeedback({ type: "success", text: data.message });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function revokeSession(id: string) {
    setFeedback(null);
    const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    loadData();
  }

  async function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: newUnitCode, name: newUnitName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({
      type: "success",
      text: `Unit pengolah ${data.unit.code} berhasil ditambahkan.`,
    });
    setNewUnitCode("");
    setNewUnitName("");
    loadData();
  }

  async function saveAdminConfigs(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const results = await Promise.all([
      fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "app.identity",
          value: {
            name: "SEMPATI",
            fullName:
              "Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi",
            organizationName: orgName,
          },
        }),
      }),
      fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "retention.warningDays",
          value: {
            activeWarningDays: Number(warningDays),
            inactiveWarningDays: Number(warningDays),
          },
        }),
      }),
      fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "security.session",
          value: {
            sessionDurationMinutes: Number(sessionMinutes),
            maxFailedLoginAttempts: 5,
            lockoutDurationMinutes: 5,
            requireVerificationBeforeApprove: true,
          },
        }),
      }),
    ]);

    if (results.every((r) => r.ok)) {
      setFeedback({
        type: "success",
        text: "Konfigurasi sistem berhasil disimpan.",
      });
    } else {
      setFeedback({
        type: "error",
        text: "Sebagian konfigurasi gagal disimpan.",
      });
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2952]">Pengaturan</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Ubah kata sandi, kelola sesi login aktif, dan konfigurasi aplikasi SEMPATI.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Ubah Kata Sandi */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-5 h-5 text-[#2563EB]" />
          <h2 className="text-base font-bold text-[#0F2952]">
            Ubah Kata Sandi
          </h2>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kata Sandi Baru (min. 6 karakter)
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] text-white text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Kata Sandi</span>
            </button>
          </div>
        </form>
      </section>

      {/* Sesi Login Aktif */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <MonitorSmartphone className="w-5 h-5 text-[#0D9488]" />
          <h2 className="text-base font-bold text-[#0F2952]">
            Sesi Login Aktif Anda
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
            >
              <div>
                <p className="font-semibold text-slate-800">
                  IP: {s.ipAddress ?? "-"}{" "}
                  {s.isCurrent && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold">
                      Sesi Saat Ini
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {s.userAgent ?? "Browser tidak teridentifikasi"} • Aktif terakhir:{" "}
                  {new Date(s.lastSeenAt).toLocaleString("id-ID")}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => revokeSession(s.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Cabut Sesi
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Khusus Administrator: Konfigurasi Sistem & Referensi Unit Pengolah */}
      {roleCode === "ADMIN" && (
        <>
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#0F2952]">
                Konfigurasi Umum, Retensi & Keamanan (Administrator)
              </h2>
            </div>

            <form
              onSubmit={saveAdminConfigs}
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Perusahaan / Instansi
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ambang Peringatan Retensi (Hari)
                </label>
                <input
                  type="number"
                  min={7}
                  max={365}
                  value={warningDays}
                  onChange={(e) => setWarningDays(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Durasi Sesi Login (Menit)
                </label>
                <input
                  type="number"
                  min={30}
                  max={1440}
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="md:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Konfigurasi</span>
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="w-5 h-5 text-[#0F2952]" />
              <h2 className="text-base font-bold text-[#0F2952]">
                Referensi Unit Pengolah
              </h2>
            </div>

            <form
              onSubmit={handleAddUnit}
              className="flex flex-wrap gap-3 mb-4"
            >
              <input
                type="text"
                required
                placeholder="Kode (mis. TI)"
                value={newUnitCode}
                onChange={(e) => setNewUnitCode(e.target.value)}
                className="w-36 px-3.5 py-2 rounded-xl border border-slate-300 text-sm uppercase"
              />
              <input
                type="text"
                required
                placeholder="Nama Unit Pengolah"
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                className="flex-1 min-w-52 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Unit</span>
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {units.map((u) => (
                <div
                  key={u.id}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-bold text-[#0F2952]">{u.code}</span> —{" "}
                  <span className="text-slate-700">{u.name}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-2">
              <DatabaseBackup className="w-5 h-5 text-slate-600" />
              <h2 className="text-base font-bold text-[#0F2952]">
                Backup & Pemulihan Data
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              Ekspor & pemulihan database terintegrasi (`pg_dump` / JSON terverifikasi)
              disediakan pada Tahap 6 & 7 bersama modul audit dan hardening produksi.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
