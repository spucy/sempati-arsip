import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, PasswordResetStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth/rbac";
import { DEFAULT_USER_PASSWORD, hashPassword } from "@/lib/auth/password";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const resolveSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  notes: z.string().trim().max(255).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = resolveSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Keputusan tidak valid." },
        { status: 400 }
      );
    }

    const ticket = await prisma.passwordResetRequest.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!ticket) {
      return NextResponse.json(
        { error: "Permintaan reset kata sandi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (ticket.status !== PasswordResetStatus.PENDING) {
      return NextResponse.json(
        { error: "Permintaan ini sudah diproses sebelumnya." },
        { status: 400 }
      );
    }

    const { ipAddress } = await getRequestMetadata();

    if (parsed.data.decision === "APPROVE") {
      const defaultHash = await hashPassword(DEFAULT_USER_PASSWORD);

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: ticket.userId },
          data: {
            passwordHash: defaultHash,
            isDefaultPassword: true,
          },
        });

        await tx.passwordResetRequest.update({
          where: { id: ticket.id },
          data: {
            status: PasswordResetStatus.RESOLVED,
            resolvedBy: admin.id,
            resolvedAt: new Date(),
            notes: parsed.data.notes ?? ticket.notes,
          },
        });

        await tx.loginAttempt.deleteMany({
          where: { employeeId: ticket.employeeId },
        });
      });

      await recordActivityLog({
        actorUserId: admin.id,
        actorEmployeeId: admin.employeeId,
        actorName: admin.fullName,
        action: "APPROVE_PASSWORD_RESET_TICKET",
        module: "Manajemen Pengguna",
        entityType: "PasswordResetRequest",
        entityId: ticket.id,
        afterData: { targetEmployeeId: ticket.employeeId },
        status: ActivityStatus.SUCCESS,
        ipAddress,
      });

      return NextResponse.json({
        message: `Permintaan disetujui. Kata sandi ${ticket.employeeId} direset ke password default (12345).`,
      });
    }

    await prisma.passwordResetRequest.update({
      where: { id: ticket.id },
      data: {
        status: PasswordResetStatus.REJECTED,
        resolvedBy: admin.id,
        resolvedAt: new Date(),
        notes: parsed.data.notes ?? ticket.notes,
      },
    });

    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "REJECT_PASSWORD_RESET_TICKET",
      module: "Manajemen Pengguna",
      entityType: "PasswordResetRequest",
      entityId: ticket.id,
      afterData: { targetEmployeeId: ticket.employeeId },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Permintaan reset kata sandi ditolak.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
