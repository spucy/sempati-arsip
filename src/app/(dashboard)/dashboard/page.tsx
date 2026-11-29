import Link from "next/link";
import { Archive, ArrowUpRight, Building2, CheckCircle2, Clock3, FileCheck2, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { JraVersionStatus, RetentionStatus, RoleCode, VerificationStatus, PasswordResetStatus } from "@prisma/client";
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
  const [totalArchives, pendingVerification, verifiedArchives, expiredRetentionCount, unitGroups, units, activeJraVersion, pendingResetTickets, scheduledRetentions, recentActivities] = await Promise.all([
    prisma.archive.count({ where: unitWhere }),
    prisma.archive.count({ where: { ...unitWhere, verificationStatus: VerificationStatus.MENUNGGU_VERIFIKASI } }),
    prisma.archive.count({ where: { ...unitWhere, verificationStatus: VerificationStatus.DISETUJUI } }),
    prisma.archiveRetentionCalculation.count({ where: { isCurrent: true, retentionStatus: RetentionStatus.MELEWATI_RETENSI, archive: unitWhere } }),
    prisma.archive.groupBy({ by: ["unitId"], where: unitWhere, _count: { _all: true } }),
    prisma.organizationalUnit.findMany({ where: unitWhere.unitId ? { id: unitWhere.unitId } : { isActive: true }, orderBy: { code: "asc" } }),
    prisma.jraVersion.findFirst({ where: { status: JraVersionStatus.ACTIVE }, select: { versionNumber: true, title: true } }),
    user.roleCode === RoleCode.ADMIN ? prisma.passwordResetRequest.count({ where: { status: PasswordResetStatus.PENDING } }) : Promise.resolve(0),
    prisma.archiveRetentionCalculation.findMany({
      where: { isCurrent: true, archive: unitWhere },
      select: { activeEndDate: true, inactiveEndDate: true, retentionStatus: true },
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
  const counts = new Map(unitGroups.map((group) => [group.unitId, group._count._all]));
  const distribution = units.map((unit) => ({ ...unit, count: counts.get(unit.id) ?? 0 }));
  const maxCount = Math.max(1, ...distribution.map((unit) => unit.count));
  const cards = [
    ["Arsip aktif", totalArchives, Archive, "text-[#0B4A8B]"],
    ["Terverifikasi", verifiedArchives, CheckCircle2, "text-[#0EA5E9]"],
    ["Menunggu verifikasi", pendingVerification, FileCheck2, "text-[#F59E0B]"],
    ["Melewati retensi", expiredRetentionCount, Clock3, "text-[#0284C7]"],
  ] as const;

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
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <BentoCard delay={0.1}>
              <div className="flex items-start justify-between"><div className="rounded-xl bg-blue-50 p-2.5 text-[#0B4A8B]"><Archive className="h-5 w-5" /></div><ArrowUpRight className="h-5 w-5 text-slate-300" /></div>
              <p className="mt-7 text-sm text-slate-500">Total arsip aktif</p><p className="mt-1 text-4xl"><AnimatedCounter target={totalArchives} /></p>
            </BentoCard>
            <BentoCard delay={0.15}>
              <div className="flex items-start justify-between"><div className="rounded-xl bg-sky-50 p-2.5 text-[#0EA5E9]"><ShieldCheck className="h-5 w-5" /></div><ArrowUpRight className="h-5 w-5 text-slate-300" /></div>
              <p className="mt-7 text-sm text-slate-500">Persentase verifikasi</p><p className="mt-1 text-4xl"><AnimatedCounter target={totalArchives ? Math.round((verifiedArchives / totalArchives) * 100) : 0} suffix="%" /></p>
            </BentoCard>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <BentoCard delay={0.2}><p className="text-sm text-slate-500">Menunggu tindakan</p><p className="mt-3 text-3xl font-bold text-[#F59E0B]"><AnimatedCounter target={pendingVerification} /></p><p className="mt-2 text-xs text-slate-400">verifikasi arsip</p></BentoCard>
            <BentoCard delay={0.25}><p className="text-sm text-slate-500">Reset tertunda</p><p className="mt-3 text-3xl font-bold text-[#0B4A8B]"><AnimatedCounter target={pendingResetTickets} /></p><p className="mt-2 text-xs text-slate-400">permintaan pengguna</p></BentoCard>
            <BentoCard className="border-[#BAE6FD] bg-[#E0F2FE]" delay={0.3}><p className="text-sm font-semibold text-[#0B4A8B]">Aksi cepat</p><p className="mt-2 text-xs leading-5 text-sky-800">Tambahkan dokumen baru ke inventaris arsip.</p><Link href="/data-arsip" className="mt-4 inline-flex rounded-xl bg-[#0B4A8B] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#08365F] active:scale-95">Input arsip baru</Link></BentoCard>
          </div>
        </div>
        <div className="space-y-5 xl:col-span-4">
          <BentoCard className="min-h-[230px]" delay={0.2}>
            <div className="flex items-center justify-between"><div><p className="text-sm font-semibold text-[#0B4A8B]">Kalender retensi</p><p className="mt-1 text-xs text-slate-500">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date())}</p></div><Clock3 className="h-5 w-5 text-[#F59E0B]" /></div>
            <div className="mt-7 grid grid-cols-7 gap-2 text-center text-xs text-slate-500">
              {["S", "S", "R", "K", "J", "S", "M"].map((day, index) => <span key={`${day}-${index}`} className="font-semibold">{day}</span>)}
              {Array.from({ length: new Date(new Date().getFullYear(), new Date().getMonth(), 1).getDay() }).map((_, index) => <span key={`empty-${index}`} />)}
              {Array.from({ length: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() }).map((_, index) => {
                const day = index + 1;
                const date = new Date(new Date().getFullYear(), new Date().getMonth(), day);
                const scheduled = scheduledRetentions.some((retention) => {
                  const dateValue = retention.activeEndDate ?? retention.inactiveEndDate;
                  return dateValue?.toDateString() === date.toDateString();
                });
                const today = day === new Date().getDate();
                return <span key={day} title={scheduled ? "Jadwal retensi arsip" : undefined} className={`flex h-7 items-center justify-center rounded-full ${today ? "bg-[#0B4A8B] font-bold text-white" : scheduled ? "bg-[#FEF3C7] font-semibold text-amber-800" : "hover:bg-sky-50"}`}>{day}</span>;
              })}
            </div>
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
