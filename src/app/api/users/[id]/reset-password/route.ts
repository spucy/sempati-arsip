import { NextResponse } from "next/server";
import { ActivityStatus, PasswordResetStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth/rbac";
import { DEFAULT_USER_PASSWORD, hashPassword } from "@/lib/auth/password";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const defaultHash = await hashPassword(DEFAULT_USER_PASSWORD);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash: defaultHash,
          isDefaultPassword: true,
        },
      });

      // Selesaikan tiket lupa kata sandi yang masih PENDING jika ada
      await tx.passwordResetRequest.updateMany({
        where: {
          userId: target.id,
          status: PasswordResetStatus.PENDING,
        },
        data: {
          status: PasswordResetStatus.RESOLVED,
          resolvedBy: admin.id,
          resolvedAt: new Date(),
        },
      });

      // Bersihkan lockout percobaan login agar pengguna bisa login ulang
      await tx.loginAttempt.deleteMany({
        where: { employeeId: target.employeeId },
      });

      await tx.notification.create({
        data: {
          userId: target.id,
          type: "PASSWORD_RESET_BY_ADMIN",
          title: "Kata Sandi Direset Administrator",
          message:
            "Kata sandi akun Anda telah direset ke password default (12345). Anda dapat mengubahnya kapan saja melalui menu Pengaturan.",
          entityType: "User",
          entityId: target.id,
        },
      });
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "RESET_USER_PASSWORD",
      module: "Manajemen Pengguna",
      entityType: "User",
      entityId: target.id,
      afterData: { targetEmployeeId: target.employeeId, resetToDefault: true },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: `Kata sandi ${target.fullName} (${target.employeeId}) telah direset ke password default (12345).`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
