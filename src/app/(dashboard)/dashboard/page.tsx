import Link from "next/link";
import { Archive, ArrowUpRight, Clock3, FileCheck2, ShieldCheck, TimerReset, TriangleAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { JraVersionStatus, RetentionStatus, RoleCode, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getArchiveUnitScopeWhere } from "@/lib/auth/rbac";
import { getCurrentUser } from "@/lib/auth/session";
import { BentoCard } from "@/components/ui/BentoCard";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { DashboardLiveRefresh } from "./DashboardLiveRefresh";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const unitWhere = getArchiveUnitScopeWhere(user);
  const [totalArchives, pendingVerification, expiredRetentionCount, activeRetentionCount, inactiveRetentionCount, nearingRetentionCount, activeJraVersion, scheduledRetentions, recentActivities] = await Promise.all([
    prisma.archive.count({ where: unitWhere }),
    prisma.archive.count({ where: { ...unitWhere, verificationStatus: VerificationStatus.MENUNGGU_VERIFIKASI } }),
    prisma.archiveRetentionCalculation.count({ where: { isCurrent: true, retentionStatus: RetentionStatus.MELEWATI_RETENSI, archive: unitWhere } }),
    prisma.archiveRetentionCalculation.count({ where: { isCurrent: true, retentionStatus: RetentionStatus.AKTIF, archive: unitWhere } }),
    prisma.archiveRetentionCalculation.count({ where: { isCurrent: true, retentionStatus: RetentionStatus.INAKTIF, archive: unitWhere } }),
    prisma.archiveRetentionCalculation.count({ where: { isCurrent: true, retentionStatus: { in: [RetentionStatus.MENDEKATI_AKHIR_AKTIF, RetentionStatus.MENDEKATI_AKHIR_INAKTIF] }, archive: unitWhere } }),
    prisma.jraVersion.findFirst({ where: { status: JraVersionStatus.ACTIVE }, select: { versionNumber: true, title: true } }),
    prisma.archiveRetentionCalculation.findMany({
      where: { isCurrent: true, archive: unitWhere },
      select: { activeEndDate: true, inactiveEndDate: true },
      orderBy: { inactiveEndDate: "asc" },
      take: 100,
    }),
    prisma.activityLog.findMany({
      where: user.roleCode === RoleCode.ADMIN ? {} : { actorUserId: user.id },
      select: { id: true, action: true, module: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);
  const today = new Date();
  const scheduledThisMonth = scheduledRetentions.some((retention) => {
    const date = retention.activeEndDate ?? retention.inactiveEndDate;
    return date?.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth();
  });

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <BentoCard className="relative min-h-[230px] overflow-hidden border-0 bg-gradient-to-br from-[#0B4A8B] via-[#0E5AA7] to-[#073363] p-7 text-white shadow-lg" delay={0.05}>
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[30px] border-white/10" />
            <div className="relative max-w-xl">
              <p className="mb-3 text-sm font-medium text-sky-200">Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi</p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Selamat datang, {user.fullName}</h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-blue-100">Kelola arsip, verifikasi dokumen, dan pantau masa retensi dalam satu ruang kerja yang terukur.</p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold">JRA aktif: {activeJraVersion?.versionNumber ?? "Belum ditetapkan"}</div>
            </div>
          </BentoCard>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [Archive, "Total arsip", totalArchives, "inventaris tersimpan"],
              [TimerReset, "Jumlah arsip aktif", activeRetentionCount, "masih dalam masa aktif"],
              [Clock3, "Jumlah arsip inaktif", inactiveRetentionCount, "menunggu keputusan"],
              [Clock3, "Arsip mendekati akhir masa retensi", nearingRetentionCount, "perlu dipersiapkan"],
              [TriangleAlert, "Arsip melewati masa retensi", expiredRetentionCount, "perlu pemeriksaan"],
              [FileCheck2, "Data menunggu verifikasi", pendingVerification, "perlu ditinjau"],
            ].map(([Icon, label, value, detail], index) => {
              const StatIcon = Icon as typeof Archive;
              return <BentoCard key={label as string} delay={0.1 + index * 0.04} className="min-h-[150px]">
                <div className="flex items-start justify-between"><div className="rounded-xl bg-blue-50 p-2.5 text-[#0B4A8B]"><StatIcon className="h-5 w-5" /></div><ArrowUpRight className="h-4 w-4 text-slate-300" /></div>
                <p className="mt-5 text-sm text-slate-500">{label as string}</p><p className="mt-1 text-3xl"><AnimatedCounter target={value as number} /></p><p className="mt-1 text-[11px] text-slate-400">{detail as string}</p>
              </BentoCard>;
            })}
          </div>
          <BentoCard className="border-amber-200 bg-amber-50" delay={0.35}><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-semibold text-amber-950">Aksi cepat</p><p className="mt-1 text-xs leading-5 text-amber-800">Tambahkan dokumen baru ke inventaris arsip.</p></div><Link href="/data-arsip" className="inline-flex min-h-11 items-center rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 active:bg-amber-800">Input arsip baru</Link></div></BentoCard>
        </div>
        <div className="space-y-5 xl:col-span-4">
          <BentoCard className="min-h-[230px]" delay={0.2}>
            <div className="flex items-center justify-between"><div><p className="text-sm font-semibold text-[#0B4A8B]">Kalender retensi</p><p className="mt-1 text-xs text-slate-500">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(today)}</p></div><Clock3 className="h-5 w-5 text-[#F59E0B]" /></div>
            <div className="mt-7 grid grid-cols-7 gap-2 text-center text-xs text-slate-500">
              {["M", "S", "S", "R", "K", "J", "S"].map((day, index) => <span key={`${day}-${index}`} className="font-semibold">{day}</span>)}
              {Array.from({ length: (new Date(today.getFullYear(), today.getMonth(), 1).getDay() + 6) % 7 }).map((_, index) => <span key={`empty-${index}`} />)}
              {Array.from({ length: new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() }).map((_, index) => {
                const day = index + 1;
                const scheduled = scheduledRetentions.some((retention) => {
                  const date = retention.activeEndDate ?? retention.inactiveEndDate;
                  return date?.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === day;
                });
                return <span key={day} title={scheduled ? "Jadwal retensi arsip" : undefined} className={`flex h-7 items-center justify-center rounded-full ${day === today.getDate() ? "bg-[#0B4A8B] font-bold text-white" : scheduled ? "bg-[#FEF3C7] font-semibold text-amber-800" : "hover:bg-sky-50"}`}>{day}</span>;
              })}
            </div>
            {scheduledThisMonth && <p className="mt-3 text-[11px] text-slate-500">Tanggal berwarna menandai jadwal retensi.</p>}
          </BentoCard>
          <BentoCard delay={0.25}>
            <div className="flex items-center justify-between"><p className="text-sm font-semibold text-[#0B4A8B]">Aktivitas terbaru</p><DashboardLiveRefresh /></div>
            <div className="mt-4 space-y-3">
              {recentActivities.length === 0 ? <p className="text-xs text-slate-400">Belum ada aktivitas.</p> : recentActivities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3">
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${activity.status === "SUCCESS" ? "bg-[#0EA5E9]" : activity.status === "DENIED" ? "bg-[#F59E0B]" : "bg-red-500"}`} />
                  <div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-700">{activity.action}</p><p className="text-[11px] text-slate-400">{activity.module} · {new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short" }).format(activity.createdAt)}</p></div>
                </div>
              ))}
            </div>
          </BentoCard>
        </div>
      </section>
      <div className="text-xs text-slate-400">Data dashboard diperbarui dari PostgreSQL SEMPATI.</div>
    </div>
  );
}
