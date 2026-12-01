import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";
import {
  DEFAULT_USER_PASSWORD,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi"),
    newPassword: z
      .string()
      .min(6, "Kata sandi baru minimal 6 karakter")
      .max(128, "Kata sandi terlalu panjang"),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi baru tidak cocok.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== DEFAULT_USER_PASSWORD, {
    message: "Kata sandi baru tidak boleh sama dengan kata sandi default (12345).",
    path: ["newPassword"],
  });

export async function POST(request: Request) {
  try {
    const authUser = await requireAuth();
    const body = await request.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
    });

    if (!dbUser) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const validCurrent = await verifyPassword(
      parsed.data.currentPassword,
      dbUser.passwordHash
    );
    if (!validCurrent) {
      return NextResponse.json(
        { error: "Kata sandi saat ini salah." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: authUser.id },
      data: {
        passwordHash: newHash,
        isDefaultPassword: false,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: authUser.id,
      actorEmployeeId: authUser.employeeId,
      actorName: authUser.fullName,
      action: "CHANGE_PASSWORD",
      module: "Pengaturan",
      entityType: "User",
      entityId: authUser.id,
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Kata sandi berhasil diperbarui.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
