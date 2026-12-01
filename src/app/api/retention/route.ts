import { NextResponse } from "next/server";
import { RetentionStatus, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getArchiveUnitScopeWhere, handleApiError, requireAuth } from "@/lib/auth/rbac";
import { calculateRetentionDates } from "@/lib/retention/calculator";

export async function GET(request: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const requestedStatus = searchParams.get("status") as RetentionStatus | null;
    const status = requestedStatus && Object.values(RetentionStatus).includes(requestedStatus) ? requestedStatus : null;
    const verificationStatus = searchParams.get("verificationStatus") as VerificationStatus | null;
    const archives = await prisma.archive.findMany({
      where: { ...getArchiveUnitScopeWhere(user), ...(verificationStatus && Object.values(VerificationStatus).includes(verificationStatus) ? { verificationStatus } : {}), retentions: { some: { isCurrent: true } } },
      orderBy: { updatedAt: "desc" },
      take: 500,
      include: { unit: { select: { code: true, name: true } }, jraMatches: { where: { isCurrent: true }, include: { jraVersion: { select: { versionNumber: true } }, jraItem: true }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 } },
    });
    const rows = archives.map((archive) => {
      const match = archive.jraMatches[0];
      const calculation = archive.retentions[0];
      if (!calculation || !match?.jraItem) return { ...archive, calculated: null };
      const calculated = calculateRetentionDates({ archiveDate: archive.archiveDate, retentionBasis: match.jraItem.retentionBasis, activeYears: match.jraItem.activeYears, inactiveYears: match.jraItem.inactiveYears, finalDisposition: match.jraItem.finalDisposition });
      return { ...archive, calculated: { ...calculated, basisStartDate: calculated.basisStartDate.toISOString(), activeEndDate: calculated.activeEndDate.toISOString(), inactiveStartDate: calculated.inactiveStartDate.toISOString(), inactiveEndDate: calculated.inactiveEndDate.toISOString() } };
    }).filter((row) => !status || row.calculated?.retentionStatus === status);
    return NextResponse.json({ rows, summary: Object.fromEntries(Object.values(RetentionStatus).map((value) => [value, rows.filter((row) => row.calculated?.retentionStatus === value).length])) });
  } catch (error) { return handleApiError(error); }
}

export const runtime = "nodejs";
