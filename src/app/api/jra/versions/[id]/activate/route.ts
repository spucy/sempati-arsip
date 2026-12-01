import { NextResponse } from "next/server";
import { ActivityStatus, JraVersionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { emitRealtimeEvent } from "@/lib/realtime/emitter";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;

    const candidate = await prisma.jraVersion.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });
    }
    if (candidate.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Hanya versi JRA berstatus DRAFT yang dapat diaktifkan." },
        { status: 409 }
      );
    }
    if (candidate._count.items === 0) {
      return NextResponse.json(
        { error: "Versi JRA tidak dapat diaktifkan karena belum memiliki butir JRA." },
        { status: 400 }
      );
    }

    const version = await prisma.$transaction(async (tx) => {
      await tx.jraVersion.updateMany({
        where: { status: JraVersionStatus.ACTIVE },
        data: { status: JraVersionStatus.ARCHIVED },
      });
      return tx.jraVersion.update({
        where: { id },
        data: { status: JraVersionStatus.ACTIVE },
      });
    });

    emitRealtimeEvent("scope:CROSS_UNIT", "jra:active-version-changed", {
      versionId: version.id,
      versionNumber: version.versionNumber,
      title: version.title,
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "ACTIVATE_JRA_VERSION",
      module: "Master JRA",
      entityType: "JraVersion",
      entityId: version.id,
      afterData: { versionNumber: version.versionNumber, status: version.status },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: `Versi JRA ${version.versionNumber} berhasil diaktifkan. Versi aktif sebelumnya telah diarsipkan.`,
      version,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
