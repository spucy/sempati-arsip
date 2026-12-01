import { NextResponse } from "next/server";
import { RetentionStatus, RoleCode, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  getArchiveUnitScopeWhere,
  handleApiError,
  requireAuth,
} from "@/lib/auth/rbac";

export async function GET() {
  try {
    const authUser = await requireAuth();
    const unitWhere = getArchiveUnitScopeWhere(authUser);

    const [
      totalArchives,
      pendingVerification,
      activeCount,
      inactiveCount,
      approachingRetentionCount,
      expiredRetentionCount,
      unitGroups,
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
      prisma.jraVersion.findFirst({
        where: { status: "ACTIVE" },
        select: { id: true, versionNumber: true, title: true },
      }),
      authUser.roleCode === RoleCode.ADMIN
        ? prisma.passwordResetRequest.count({ where: { status: "PENDING" } })
        : Promise.resolve(0),
    ]);

    const units = await prisma.organizationalUnit.findMany({
      where: unitWhere.unitId ? { id: unitWhere.unitId } : { isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    });

    const countMap = new Map(
      unitGroups.map((g) => [g.unitId, g._count._all])
    );

    return NextResponse.json({
      summary: {
        totalArchives,
        activeCount,
        inactiveCount,
        approachingRetentionCount,
        expiredRetentionCount,
        pendingVerification,
        pendingResetTickets,
        activeJraVersion,
        byUnit: units.map((u) => ({
          unitId: u.id,
          code: u.code,
          name: u.name,
          count: countMap.get(u.id) ?? 0,
        })),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
