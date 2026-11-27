import { MonitoringRetensiClient } from "./MonitoringRetensiClient";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { redirect } from "next/navigation";

export default async function MonitoringRetensiPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const archives = await prisma.archive.findMany({ where: { ...(user.roleCode === "ADMIN" || user.dataScope === "CROSS_UNIT" ? {} : { unitId: user.unitId }), retentions: { some: { isCurrent: true } } }, orderBy: { updatedAt: "desc" }, take: 500, include: { unit: { select: { code: true, name: true } }, jraMatches: { where: { isCurrent: true }, include: { jraVersion: { select: { versionNumber: true } }, jraItem: true }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 } } });
  const initialRows = archives.map((archive) => ({ ...archive, archiveDate: archive.archiveDate.toISOString(), createdAt: archive.createdAt.toISOString(), updatedAt: archive.updatedAt.toISOString(), retentions: archive.retentions.map((r) => ({ ...r, basisStartDate: r.basisStartDate?.toISOString() ?? null, activeEndDate: r.activeEndDate?.toISOString() ?? null, inactiveStartDate: r.inactiveStartDate?.toISOString() ?? null, inactiveEndDate: r.inactiveEndDate?.toISOString() ?? null, calculatedAt: r.calculatedAt.toISOString() })) }));
  return <MonitoringRetensiClient initialRows={initialRows} />;
}
