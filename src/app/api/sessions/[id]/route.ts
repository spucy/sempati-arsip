import { NextResponse } from "next/server";
import { ActivityStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await requireAuth();
    const { id } = await context.params;

    const target = await prisma.session.findUnique({
      where: { id },
    });

    if (!target || target.userId !== authUser.id) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (target.id === authUser.sessionId) {
      return NextResponse.json(
        { error: "Gunakan tombol Logout untuk mengakhiri sesi yang sedang digunakan." },
        { status: 400 }
      );
    }

    await prisma.session.update({
      where: { id: target.id },
      data: { revokedAt: new Date() },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: authUser.id,
      actorEmployeeId: authUser.employeeId,
      actorName: authUser.fullName,
      action: "REVOKE_SESSION",
      module: "Pengaturan",
      entityType: "Session",
      entityId: target.id,
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ message: "Sesi berhasil dicabut." });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
