import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/password";
import {
  checkLoginLockout,
  clearLoginAttempts,
  recordFailedLoginAttempt,
} from "@/lib/auth/rate-limit";
import {
  createUserSession,
  getRequestMetadata,
  setSessionCookie,
} from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const loginSchema = z.object({
  employeeId: z.string().trim().min(2, "ID unik wajib diisi").max(64),
  password: z.string().min(1, "Kata sandi wajib diisi").max(128),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." },
        { status: 400 }
      );
    }

    const employeeId = parsed.data.employeeId.trim().toUpperCase();
    const password = parsed.data.password;
    const { ipAddress, userAgent, isHttps } = await getRequestMetadata();

    // 1. Cek pembatasan percobaan login (5x gagal -> blokir 5 menit)
    const lockStatus = await checkLoginLockout(employeeId, ipAddress);
    if (lockStatus.isLocked) {
      const minutes = Math.ceil(lockStatus.remainingSeconds / 60);
      await recordActivityLog({
        actorEmployeeId: employeeId,
        actorName: employeeId,
        action: "LOGIN_BLOCKED",
        module: "Autentikasi",
        status: ActivityStatus.DENIED,
        ipAddress,
        afterData: { remainingSeconds: lockStatus.remainingSeconds },
      });

      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login gagal. Akun diblokir sementara selama ${minutes} menit (${lockStatus.remainingSeconds} detik tersisa).`,
          lockedUntilSeconds: lockStatus.remainingSeconds,
        },
        { status: 429 }
      );
    }

    // 2. Cari pengguna berdasarkan ID unik
    const user = await prisma.user.findUnique({
      where: { employeeId },
      include: {
        unit: true,
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      const afterFail = await recordFailedLoginAttempt(employeeId, ipAddress);
      await recordActivityLog({
        actorEmployeeId: employeeId,
        actorName: employeeId,
        action: "LOGIN_FAILED",
        module: "Autentikasi",
        status: ActivityStatus.FAILED,
        ipAddress,
        afterData: { reason: "ID unik tidak ditemukan", failedCount: afterFail.failedCount },
      });

      if (afterFail.isLocked) {
        return NextResponse.json(
          {
            error:
              "Terlalu banyak percobaan login gagal (5 kali). Akses login diblokir sementara selama 5 menit.",
            lockedUntilSeconds: afterFail.remainingSeconds,
          },
          { status: 429 }
        );
      }

      const remaining = afterFail.maxAttempts - afterFail.failedCount;
      return NextResponse.json(
        {
          error: `ID unik atau kata sandi salah. Sisa percobaan: ${remaining} kali.`,
        },
        { status: 401 }
      );
    }

    // 3. Cek status aktif akun & unit
    if (!user.isActive || !user.unit.isActive) {
      await recordActivityLog({
        actorUserId: user.id,
        actorEmployeeId: user.employeeId,
        actorName: user.fullName,
        action: "LOGIN_INACTIVE_ACCOUNT",
        module: "Autentikasi",
        status: ActivityStatus.DENIED,
        ipAddress,
      });

      return NextResponse.json(
        {
          error:
            "Akun atau unit pengolah Anda sedang dinonaktifkan. Hubungi Administrator.",
        },
        { status: 403 }
      );
    }

    // 4. Verifikasi kata sandi
    const passwordOk = await verifyPassword(password, user.passwordHash);
    if (!passwordOk) {
      const afterFail = await recordFailedLoginAttempt(employeeId, ipAddress);
      await recordActivityLog({
        actorUserId: user.id,
        actorEmployeeId: user.employeeId,
        actorName: user.fullName,
        action: "LOGIN_FAILED",
        module: "Autentikasi",
        status: ActivityStatus.FAILED,
        ipAddress,
        afterData: { reason: "Kata sandi salah", failedCount: afterFail.failedCount },
      });

      if (afterFail.isLocked) {
        return NextResponse.json(
          {
            error:
              "Terlalu banyak percobaan login gagal (5 kali). Akun diblokir sementara selama 5 menit.",
            lockedUntilSeconds: afterFail.remainingSeconds,
          },
          { status: 429 }
        );
      }

      const remaining = afterFail.maxAttempts - afterFail.failedCount;
      return NextResponse.json(
        {
          error: `ID unik atau kata sandi salah. Sisa percobaan: ${remaining} kali.`,
        },
        { status: 401 }
      );
    }

    // 5. Login sukses -> bersihkan hitungan gagal & buat sesi
    await clearLoginAttempts(employeeId, ipAddress);

    const securitySetting = await prisma.systemSetting.findUnique({
      where: { key: "security.session" },
    });
    const sessionMinutes =
      (securitySetting?.value as { sessionDurationMinutes?: number } | null)
        ?.sessionDurationMinutes ?? 480;

    const { token, expiresAt } = await createUserSession(
      user.id,
      ipAddress,
      userAgent,
      sessionMinutes
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await setSessionCookie(token, expiresAt, isHttps);

    const roleCode = user.userRoles[0]?.role.code ?? RoleCode.ARSIPARIS;

    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "LOGIN_SUCCESS",
      module: "Autentikasi",
      entityType: "User",
      entityId: user.id,
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Login berhasil.",
      user: {
        id: user.id,
        employeeId: user.employeeId,
        fullName: user.fullName,
        roleCode,
        isDefaultPassword: user.isDefaultPassword,
        unit: {
          id: user.unit.id,
          code: user.unit.code,
          name: user.unit.name,
        },
      },
    });
  } catch (error) {
    console.error("[Login Error]", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
