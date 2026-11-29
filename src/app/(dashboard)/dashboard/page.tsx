import Link from "next/link";
import {
  Archive,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ClockAlert,
  FileCheck2,
  FolderClock,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { redirect } from "next/navigation";
import {
  JraVersionStatus,
  PasswordResetStatus,
  RetentionStatus,
  RoleCode,
  VerificationStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getArchiveUnitScopeWhere } from "@/lib/auth/rbac";
import { getCurrentUser } from "@/lib/auth/session";
import { DashboardLiveRefresh } from "./DashboardLiveRefresh";

// Dashboard membaca PostgreSQL saat render dan dapat diperbarui melalui event realtime.


export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  const unitWhere = getArchiveUnitScopeWhere(user);

  const [
    totalArchives,
    pendingVerification,
    verifiedArchives,
    expiredRetentionCount,
    unitGroups,
    units,
    activeJraVersion,
    pendingResetTickets,
  ] = await Promise.all([
    prisma.archive.count({ where: unitWhere }),
    prisma.archive.count({
      where: {
        ...unitWhere,
        verificationStatus: VerificationStatus.MENUNGGU_VERIFIKASI,
      },
    }),
    prisma.archive.count({
      where: {
        ...unitWhere,
        verificationStatus: VerificationStatus.DISETUJUI,
      },
    }),
    prisma.archiveRetentionCalculation.count({
      where: {
        isCurrent: true,
        retentionStatus: RetentionStatus.MELEWATI_RETENSI,
        archive: unitWhere,
      },
    }),
    prisma.archive.groupBy({
      by: ["unitId"],
      where: unitWhere,
      _count: { _all: true },
    }),
    prisma.organizationalUnit.findMany({
      where: unitWhere.unitId ? { id: unitWhere.unitId } : { isActive: true },
      orderBy: { code: "asc" },
    }),
    prisma.jraVersion.findFirst({
      where: { status: JraVersionStatus.ACTIVE },
      select: { versionNumber: true, title: true },
    }),
    user.roleCode === RoleCode.ADMIN
      ? prisma.passwordResetRequest.count({
          where: { status: PasswordResetStatus.PENDING },
        })
      : Promise.resolve(0),
  ]);

  const unitCountMap = new Map(
    unitGroups.map((g) => [g.unitId, g._count._all])
  );

  const unitDistribution = units.map((u) => ({
    id: u.id,
    code: u.code,
    name: u.name,
    count: unitCountMap.get(u.id) ?? 0,
  }));

  const maxUnitCount = Math.max(
    1,
    ...unitDistribution.map((u) => u.count)
  );

  const statCards = [
    {
      label: "Total Arsip / Dokumen",
      value: totalArchives,
      icon: Archive,
      borderColor: "border-[#0B4A8B]",
      textColor: "text-[#0B4A8B]",
    },
    {
      label: "Arsip Terverifikasi",
      value: verifiedArchives,
      icon: CheckCircle2,
      borderColor: "border-[#0EA5E9]",
      textColor: "text-[#0EA5E9]",
    },
    {
      label: "Menunggu Verifikasi",
      value: pendingVerification,
      icon: FileCheck2,
      borderColor: "border-[#F59E0B]",
      textColor: "text-[#F59E0B]",
    },
    {
      label: "Jadwal Retensi / Penyusutan",
      value: expiredRetentionCount,
      icon: ClockAlert,
      borderColor: "border-[#0284C7]",
      textColor: "text-[#0284C7]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner Sambutan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B4A8B]">
            Selamat datang, {user.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cakupan akses Anda:{" "}
            <strong className="text-[#0B4A8B]">
              {user.dataScope === "CROSS_UNIT"
                ? "Lintas Unit Pengolah"
                : `Unit Sendiri (${user.unitName})`}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-500">Versi JRA Aktif: </span>
            <strong className="text-[#0B4A8B]">
              {activeJraVersion
                ? `${activeJraVersion.versionNumber}`
                : "Belum ditetapkan"}
            </strong>
          </div>
        </div>
      </div>

      {/* 4 Kartu KPI Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`bg-white rounded-xl border-l-4 ${card.borderColor} p-5 shadow-sm flex items-center justify-between`}
            >
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  {card.label}
                </p>
                <p className={`text-3xl font-extrabold ${card.textColor} mt-2`}>
                  {card.value}
                </p>
              </div>
              <Icon className={`w-8 h-8 ${card.textColor} opacity-80`} />
            </div>
          );
        })}
      </div>

      {/* Distribusi Unit Pengolah & Status Fondasi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-50">
                <Building2 className="w-5 h-5 text-[#0EA5E9]" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0B4A8B]">
                Distribusi Arsip per Unit Pengolah
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                Realtime Data
              </span>
              <DashboardLiveRefresh />
            </div>
          </div>

          <div className="space-y-5">
            {unitDistribution.map((u) => {
              const pct = Math.round((u.count / maxUnitCount) * 100);
              return (
                <div key={u.id} className="group">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold text-slate-700 group-hover:text-[#0EA5E9] transition-colors">
                      {u.code} — {u.name}
                    </span>
                    <span className="font-extrabold text-[#0B4A8B] bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                      {u.count}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B4A8B] to-[#0EA5E9] transition-all duration-1000 ease-out shadow-[0_0_8px_rgba(14,165,233,0.3)]"
                      style={{ width: `${u.count === 0 ? 0 : Math.max(pct, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#0B4A8B] rounded-2xl border border-[#08365F] p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group">
          {/* Subtle background decoration for the status card */}
          <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/5 rounded-full blur-3xl group-hover:bg-white/10 transition-all duration-700" />

          <div className="relative z-10">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="p-2 rounded-lg bg-white/10 backdrop-blur-md">
                <ShieldCheck className="w-5 h-5 text-sky-300" />
              </div>
              <h2 className="text-lg font-bold text-white">
                Status Implementasi
              </h2>
            </div>
            <p className="text-xs text-sky-100/80 leading-relaxed font-medium">
              Sistem telah mengaktifkan seluruh modul keamanan, RBAC, dan audit trail untuk menjamin integritas arsip negara.
            </p>
            <ul className="mt-5 space-y-3 text-xs text-white/90">
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="font-medium">Otentikasi & Keamanan Lapis 2</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="font-medium">RBAC Granular Unit Pengolah</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="font-medium">Audit Trail Aktivitas Pengguna</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-sky-500/20 flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-3.5 h-3.5 text-sky-300" />
                </div>
                <span className="font-semibold text-sky-200 italic">Tahap 2: Master JRA & Versi</span>
              </li>
            </ul>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10 flex flex-wrap gap-2.5 relative z-10">
            {user.roleCode === "ADMIN" && (
              <Link
                href="/manajemen-pengguna"
                className="flex-1 text-center px-4 py-2.5 rounded-xl bg-white text-[#0B4A8B] text-xs font-bold hover:bg-sky-50 transition shadow-md active:scale-95"
              >
                Kelola Pengguna
              </Link>
            )}
            <Link
              href="/pengaturan"
              className="flex-1 text-center px-4 py-2.5 rounded-xl border border-white/20 text-white text-xs font-bold hover:bg-white/10 transition backdrop-blur-sm active:scale-95"
            >
              Pengaturan
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
