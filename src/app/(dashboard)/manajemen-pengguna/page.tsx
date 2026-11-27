"use client";

import { useEffect, useState } from "react";
import {
  Check,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";

interface UnitItem {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

interface UserItem {
  id: string;
  employeeId: string;
  fullName: string;
  isDefaultPassword: boolean;
  unit: { id: string; code: string; name: string };
  roleCode: "ADMIN" | "ARSIPARIS";
  roleName: string;
  dataScope: "OWN_UNIT" | "CROSS_UNIT";
  canVerifyArchive: boolean;
  canManageJra: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
}

interface ResetTicket {
  id: string;
  employeeId: string;
  status: "PENDING" | "RESOLVED" | "REJECTED";
  notes: string | null;
  createdAt: string;
  resolvedAt: string | null;
  user: {
    fullName: string;
    unit: { code: string; name: string };
  };
  resolver: { employeeId: string; fullName: string } | null;
}

export default function ManajemenPenggunaPage() {
  const [tab, setTab] = useState<"users" | "tickets">("users");
  const [users, setUsers] = useState<UserItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [tickets, setTickets] = useState<ResetTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modal Tambah/Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [unitId, setUnitId] = useState("");
  const [roleCode, setRoleCode] = useState<"ADMIN" | "ARSIPARIS">("ARSIPARIS");
  const [dataScope, setDataScope] = useState<"OWN_UNIT" | "CROSS_UNIT">("OWN_UNIT");
  const [canVerifyArchive, setCanVerifyArchive] = useState(false);
  const [canManageJra, setCanManageJra] = useState(false);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [uRes, unitRes, tRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/password-reset-requests", { cache: "no-store" }),
      ]);

      if (uRes.status === 403) {
        setForbidden(true);
        return;
      }

      if (uRes.ok) {
        const d = await uRes.json();
        setUsers(d.users ?? []);
      }
      if (unitRes.ok) {
        const d = await unitRes.json();
        const activeUnits = (d.units ?? []).filter((x: UnitItem) => x.isActive);
        setUnits(activeUnits);
        if (!unitId && activeUnits[0]) setUnitId(activeUnits[0].id);
      }
      if (tRes.ok) {
        const d = await tRes.json();
        setTickets(d.requests ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreateModal() {
    setEditingUser(null);
    setEmployeeId("");
    setFullName("");
    setPassword("");
    setUnitId(units[0]?.id ?? "");
    setRoleCode("ARSIPARIS");
    setDataScope("OWN_UNIT");
    setCanVerifyArchive(false);
    setCanManageJra(false);
    setModalOpen(true);
  }

  function openEditModal(u: UserItem) {
    setEditingUser(u);
    setEmployeeId(u.employeeId);
    setFullName(u.fullName);
    setPassword("");
    setUnitId(u.unit.id);
    setRoleCode(u.roleCode);
    setDataScope(u.dataScope);
    setCanVerifyArchive(u.canVerifyArchive);
    setCanManageJra(u.canManageJra);
    setModalOpen(true);
  }

  async function handleSubmitUser(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);

    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName,
            unitId,
            roleCode,
            dataScope,
            canVerifyArchive,
            canManageJra,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFeedback({ type: "error", text: data.error });
          return;
        }
        setFeedback({ type: "success", text: data.message });
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId,
            fullName,
            password: password.trim() || undefined,
            unitId,
            roleCode,
            dataScope,
            canVerifyArchive,
            canManageJra,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFeedback({ type: "error", text: data.error });
          return;
        }
        setFeedback({ type: "success", text: data.message });
      }
      setModalOpen(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function toggleUserActive(u: UserItem) {
    setFeedback(null);
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({
      type: "success",
      text: `Akun ${u.employeeId} ${!u.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
    });
    loadAll();
  }

  async function resetPasswordToDefault(u: UserItem) {
    setFeedback(null);
    const res = await fetch(`/api/users/${u.id}/reset-password`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    loadAll();
  }

  async function resolveTicket(ticketId: string, decision: "APPROVE" | "REJECT") {
    setFeedback(null);
    const res = await fetch(`/api/password-reset-requests/${ticketId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    loadAll();
  }

  if (forbidden) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-red-200 p-8 text-center">
        <ShieldAlert className="w-10 h-10 text-red-600 mx-auto mb-3" />
        <h1 className="text-lg font-bold text-slate-900">Akses Ditolak</h1>
        <p className="text-sm text-slate-600 mt-1">
          Halaman Manajemen Pengguna hanya dapat diakses oleh akun Administrator.
        </p>
      </div>
    );
  }

  const pendingTicketCount = tickets.filter((t) => t.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2952]">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelola akun pegawai, ID unik, peran, hak akses granular, dan tiket reset kata sandi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2952] hover:bg-[#173B75] text-white text-sm font-semibold shadow-xs cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pegawai</span>
        </button>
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

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
            tab === "users"
              ? "border-[#2563EB] text-[#0F2952]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          Daftar Pengguna ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("tickets")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition flex items-center gap-2 cursor-pointer ${
            tab === "tickets"
              ? "border-[#2563EB] text-[#0F2952]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <span>Permintaan Reset Kata Sandi</span>
          {pendingTicketCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {pendingTicketCount}
            </span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Memuat data pengguna...
        </div>
      ) : tab === "users" ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">ID Unik & Nama</th>
                  <th className="px-4 py-3.5">Unit Pengolah</th>
                  <th className="px-4 py-3.5">Peran</th>
                  <th className="px-4 py-3.5">Hak Akses Granular</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0F2952]">{u.employeeId}</p>
                      <p className="text-slate-700">{u.fullName}</p>
                      {u.isDefaultPassword && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-medium">
                          Password Default (12345)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <span className="font-semibold">{u.unit.code}</span> —{" "}
                      {u.unit.name}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          u.roleCode === "ADMIN"
                            ? "bg-[#0F2952] text-white"
                            : "bg-blue-50 text-[#2563EB]"
                        }`}
                      >
                        {u.roleName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {u.dataScope === "CROSS_UNIT"
                            ? "Lintas Unit"
                            : "Unit Sendiri"}
                        </span>
                        {u.canVerifyArchive && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200">
                            Verifikasi Arsip
                          </span>
                        )}
                        {u.canManageJra && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Master JRA
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                          <UserCheck className="w-3.5 h-3.5" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-50 px-2.5 py-1 rounded-full">
                          <UserX className="w-3.5 h-3.5" /> Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Ubah Izin
                      </button>
                      <button
                        type="button"
                        onClick={() => resetPasswordToDefault(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-xs font-medium text-amber-800 hover:bg-amber-50 cursor-pointer"
                        title="Reset password kembali ke 12345"
                      >
                        <KeyRound className="w-3.5 h-3.5 inline mr-1" />
                        Reset 12345
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          u.isActive
                            ? "border border-red-200 text-red-700 hover:bg-red-50"
                            : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Pegawai</th>
                  <th className="px-4 py-3.5">Keterangan</th>
                  <th className="px-4 py-3.5">Waktu Permintaan</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      Belum ada permintaan reset kata sandi.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0F2952]">{t.employeeId}</p>
                        <p className="text-slate-700">
                          {t.user.fullName} ({t.user.unit.code})
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {t.notes ?? "-"}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 text-xs">
                        {new Date(t.createdAt).toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            t.status === "PENDING"
                              ? "bg-amber-50 text-amber-800"
                              : t.status === "RESOLVED"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2">
                        {t.status === "PENDING" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => resolveTicket(t.id, "APPROVE")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" /> Reset ke 12345
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveTicket(t.id, "REJECT")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" /> Tolak
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Oleh {t.resolver?.employeeId ?? "-"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Ubah Pengguna */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-h-[92vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-[#0F2952] mb-1">
              {editingUser ? `Ubah Pengguna: ${editingUser.employeeId}` : "Buat Akun Pegawai Baru"}
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              {editingUser
                ? "Perbarui unit pengolah, peran, serta izin granular pengguna."
                : "ID unik digunakan sebagai username login. Kosongkan kata sandi untuk memakai password default (12345)."}
            </p>

            <form onSubmit={handleSubmitUser} className="space-y-4">
              {!editingUser && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    ID Unik Pegawai (Username)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: ARS002"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {!editingUser && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Kata Sandi Awal (Opsional, default: 12345)
                  </label>
                  <input
                    type="password"
                    placeholder="Kosongkan untuk password default 12345"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Unit Pengolah
                  </label>
                  <select
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.code} — {unit.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Peran
                  </label>
                  <select
                    value={roleCode}
                    onChange={(e) =>
                      setRoleCode(e.target.value as "ADMIN" | "ARSIPARIS")
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="ARSIPARIS">Arsiparis / Pegawai</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>
              </div>

              {roleCode === "ARSIPARIS" && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Hak Akses Granular Arsiparis
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cakupan Data Unit
                    </label>
                    <select
                      value={dataScope}
                      onChange={(e) =>
                        setDataScope(e.target.value as "OWN_UNIT" | "CROSS_UNIT")
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="OWN_UNIT">
                        Hanya Unit Sendiri (Terisolasi per Unit)
                      </option>
                      <option value="CROSS_UNIT">
                        Lintas Unit (Semua Unit Pengolah)
                      </option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canVerifyArchive}
                      onChange={(e) => setCanVerifyArchive(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                    <span>Wewenang Verifikasi & Persetujuan Arsip</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canManageJra}
                      onChange={(e) => setCanManageJra(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                    <span>Wewenang Pengelolaan Master JRA</span>
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {saving ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>{editingUser ? "Simpan Perubahan" : "Buat Akun"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
