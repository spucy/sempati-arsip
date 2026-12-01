import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, PasswordResetStatus, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { emitRealtimeEvent } from "@/lib/realtime/emitter";

const forgotSchema = z.object({
  employeeId: z.string().trim().min(2, "ID unik wajib diisi").max(64),
  notes: z.string().trim().max(255).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = forgotSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "ID unik tidak valid." },
        { status: 400 }
      );
    }

    const employeeId = parsed.data.employeeId.trim().toUpperCase();
    const { ipAddress } = await getRequestMetadata();

    const user = await prisma.user.findUnique({
      where: { employeeId },
      include: { unit: true },
    });

    // Untuk keamanan, respons selalu informatif tanpa membocorkan apakah akun ada atau tidak secara eksplisit
    if (user && user.isActive) {
      const existingPending = await prisma.passwordResetRequest.findFirst({
        where: {
          userId: user.id,
          status: PasswordResetStatus.PENDING,
        },
      });

      if (!existingPending) {
        const ticket = await prisma.passwordResetRequest.create({
          data: {
            userId: user.id,
            employeeId: user.employeeId,
            notes: parsed.data.notes || "Permintaan reset kata sandi dari halaman login.",
            status: PasswordResetStatus.PENDING,
          },
        });

        // Kirim notifikasi ke seluruh Administrator aktif
        const admins = await prisma.user.findMany({
          where: {
            isActive: true,
            userRoles: {
              some: {
                role: { code: RoleCode.ADMIN },
              },
            },
          },
          select: { id: true },
        });

        if (admins.length > 0) {
          await prisma.notification.createMany({
            data: admins.map((adm) => ({
              userId: adm.id,
              type: "PASSWORD_RESET_REQUEST",
              title: "Permintaan Reset Kata Sandi",
              message: `Pegawai ${user.fullName} (${user.employeeId} - ${user.unit.name}) mengajukan reset kata sandi ke password default.`,
              entityType: "PasswordResetRequest",
              entityId: ticket.id,
            })),
          });
        }

        emitRealtimeEvent("role:ADMIN", "notification:new", {
          type: "PASSWORD_RESET_REQUEST",
          title: "Permintaan Reset Kata Sandi",
          employeeId: user.employeeId,
        });

        await recordActivityLog({
          actorUserId: user.id,
          actorEmployeeId: user.employeeId,
          actorName: user.fullName,
          action: "PASSWORD_RESET_REQUESTED",
          module: "Autentikasi",
          entityType: "PasswordResetRequest",
          entityId: ticket.id,
          status: ActivityStatus.SUCCESS,
          ipAddress,
        });
      }
    } else {
      await recordActivityLog({
        actorEmployeeId: employeeId,
        actorName: employeeId,
        action: "PASSWORD_RESET_REQUEST_UNKNOWN",
        module: "Autentikasi",
        status: ActivityStatus.FAILED,
        ipAddress,
      });
    }

    return NextResponse.json({
      message:
        "Jika ID unik terdaftar dan aktif, permintaan reset kata sandi telah dikirim ke Administrator untuk diproses.",
    });
  } catch (error) {
    console.error("[Forgot Password Error]", error);
    return NextResponse.json(
      { error: "Gagal mengirim permintaan reset kata sandi." },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
