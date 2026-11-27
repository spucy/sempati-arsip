import { DataArsipClient } from "./DataArsipClient";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { redirect } from "next/navigation";

export default async function DataArsipPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const units = await prisma.organizationalUnit.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } });
  const archives = await prisma.archive.findMany({ where: user.roleCode === "ADMIN" || user.dataScope === "CROSS_UNIT" ? {} : { unitId: user.unitId }, orderBy: { updatedAt: "desc" }, take: 100, include: { unit: { select: { code: true, name: true } }, locations: { where: { isCurrent: true }, take: 1 }, jraMatches: { where: { isCurrent: true }, include: { jraVersion: { select: { versionNumber: true } }, jraItem: { select: { classificationCode: true, archiveType: true } } }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 } } });
  return <DataArsipClient user={{ unitId: user.unitId, crossUnit: user.roleCode === "ADMIN" || user.dataScope === "CROSS_UNIT" }} units={units} initialArchives={archives.map((archive) => ({ ...archive, archiveDate: archive.archiveDate.toISOString(), createdAt: archive.createdAt.toISOString(), updatedAt: archive.updatedAt.toISOString(), locations: archive.locations, jraMatches: archive.jraMatches, retentions: archive.retentions.map((retention) => ({ ...retention, activeEndDate: retention.activeEndDate?.toISOString() ?? null, inactiveEndDate: retention.inactiveEndDate?.toISOString() ?? null })) }))} />;
}
