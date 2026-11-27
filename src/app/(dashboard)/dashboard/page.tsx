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
    activeCount,
    inactiveCount,
    approachingRetentionCount,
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
    prisma.archiveRetentionCalculation.count({
      where: {
        isCurrent: true,
        retentionStatus: {
          in: [RetentionStatus.AKTIF, RetentionStatus.MENDEKATI_AKHIR_AKTIF],
        },
        archive: unitWhere,
      },
    }),
    prisma.archiveRetentionCalculation.count({
      where: {
        isCurrent: true,
        retentionStatus: {
          in: [
            RetentionStatus.INAKTIF,
            RetentionStatus.MENDEKATI_AKHIR_INAKTIF,
          ],
        },
        archive: unitWhere,
      },
    }),
    prisma.archiveRetentionCalculation.count({
      where: {
        isCurrent: true,
        retentionStatus: {
          in: [
            RetentionStatus.MENDEKATI_AKHIR_AKTIF,
            RetentionStatus.MENDEKATI_AKHIR_INAKTIF,
          ],
        },
        archive: unitWhere,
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
      label: "Total Arsip",
      value: totalArchives,
      icon: Archive,
      tone: "text-[#0F2952] bg-blue-50 border-blue-100",
    },
    {
      label: "Arsip Aktif",
      value: activeCount,
      icon: CheckCircle2,
      tone: "text-emerald-700 bg-emerald-50 border-emerald-100",
    },
    {
      label: "Arsip Inaktif",
      value: inactiveCount,
      icon: FolderClock,
      tone: "text-[#2563EB] bg-blue-50 border-blue-100",
    },
    {
      label: "Mendekati Akhir Retensi",
      value: approachingRetentionCount,
      icon: ClockAlert,
      tone: "text-amber-700 bg-amber-50 border-amber-100",
    },
    {
      label: "Melewati Masa Retensi",
      value: expiredRetentionCount,
      icon: ClockAlert,
      tone: "text-red-700 bg-red-50 border-red-100",
    },
    {
      label: "Menunggu Verifikasi",
      value: pendingVerification,
      icon: FileCheck2,
      tone: "text-[#0D9488] bg-teal-50 border-teal-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner Sambutan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2952]">
            Selamat datang, {user.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cakupan akses Anda:{" "}
            <strong className="text-[#0F2952]">
              {user.dataScope === "CROSS_UNIT"
                ? "Lintas Unit Pengolah"
                : `Unit Sendiri (${user.unitName})`}
            </strong>
            {user.canVerifyArchive ? " • Wewenang Verifikasi Aktif" : ""}
            {user.canManageJra ? " • Wewenang Master JRA Aktif" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-500">Versi JRA Aktif: </span>
            <strong className="text-[#0F2952]">
              {activeJraVersion
                ? `${activeJraVersion.versionNumber} (${activeJraVersion.title})`
                : "Belum ditetapkan (Tahap 2)"}
            </strong>
          </div>
          {user.roleCode === "ADMIN" && pendingResetTickets > 0 && (
            <Link
              href="/manajemen-pengguna"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{pendingResetTickets} Tiket Reset Sandi</span>
            </Link>
          )}
        </div>
      </div>

      {/* 6 Kartu Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between shadow-xs"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {card.label}
                </p>
                <p className="text-3xl font-bold text-[#0F2952] mt-1">
                  {card.value}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${card.tone}`}
              >
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Distribusi Unit Pengolah & Status Fondasi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#0F2952]">
                Distribusi Arsip per Unit Pengolah
              </h2>
            </div>
            <div className="flex items-center gap-2"><span className="text-xs text-slate-500">Data langsung dari PostgreSQL</span><DashboardLiveRefresh /></div>
          </div>

          <div className="space-y-4">
            {unitDistribution.map((u) => {
              const pct = Math.round((u.count / maxUnitCount) * 100);
              return (
                <div key={u.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700">
                      {u.code} — {u.name}
                    </span>
                    <span className="font-bold text-[#0F2952]">
                      {u.count} arsip
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F2952] via-[#2563EB] to-[#0D9488]"
                      style={{ width: `${u.count === 0 ? 0 : Math.max(pct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
              <h2 className="text-base font-bold text-[#0F2952]">
                Status Implementasi Tahap 1
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Fondasi autentikasi, RBAC granular berbasis unit pengolah, skema
              database 18+ tabel, dan pencatatan audit telah aktif.
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Login ID unik, blokir 5x gagal/5 menit, & tiket reset</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Manajemen Pengguna & izin granular (Admin)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Pengaturan kata sandi, sesi aktif, & unit pengolah</span>
              </li>
              <li className="flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Tahap 2 berikutnya: Modul Master JRA & Versi</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            {user.roleCode === "ADMIN" && (
              <Link
                href="/manajemen-pengguna"
                className="px-3.5 py-2 rounded-xl bg-[#0F2952] text-white text-xs font-semibold hover:bg-[#173B75] transition"
              >
                Kelola Pengguna
              </Link>
            )}
            <Link
              href="/pengaturan"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
            >
              Pengaturan Akun
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
