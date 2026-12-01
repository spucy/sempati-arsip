import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, DataScope, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  unitId: z.string().min(1).optional(),
  roleCode: z.nativeEnum(RoleCode).optional(),
  dataScope: z.nativeEnum(DataScope).optional(),
  canVerifyArchive: z.boolean().optional(),
  canManageJra: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      include: {
        unit: true,
        userRoles: { include: { role: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    // Lindungi Administrator agar tidak menonaktifkan dirinya sendiri
    if (existing.id === admin.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." },
        { status: 400 }
      );
    }

    if (existing.id === admin.id && parsed.data.roleCode === RoleCode.ARSIPARIS) {
      return NextResponse.json(
        { error: "Anda tidak dapat menurunkan peran akun Administrator Anda sendiri." },
        { status: 400 }
      );
    }

    const nextRoleCode =
      parsed.data.roleCode ??
      existing.userRoles[0]?.role.code ??
      RoleCode.ARSIPARIS;
    const isAdminRole = nextRoleCode === RoleCode.ADMIN;

    const targetRole = await prisma.role.findUnique({
      where: { code: nextRoleCode },
    });
    if (!targetRole) {
      return NextResponse.json({ error: "Peran tidak valid." }, { status: 400 });
    }

    const beforeSnapshot = {
      fullName: existing.fullName,
      unitId: existing.unitId,
      roleCode: existing.userRoles[0]?.role.code ?? null,
      dataScope: existing.dataScope,
      canVerifyArchive: existing.canVerifyArchive,
      canManageJra: existing.canManageJra,
      isActive: existing.isActive,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: existing.id },
        data: {
          fullName: parsed.data.fullName ?? existing.fullName,
          unitId: parsed.data.unitId ?? existing.unitId,
          dataScope: isAdminRole
            ? DataScope.CROSS_UNIT
            : (parsed.data.dataScope ?? existing.dataScope),
          canVerifyArchive: isAdminRole
            ? true
            : (parsed.data.canVerifyArchive ?? existing.canVerifyArchive),
          canManageJra: isAdminRole
            ? true
            : (parsed.data.canManageJra ?? existing.canManageJra),
          isActive: parsed.data.isActive ?? existing.isActive,
        },
        include: {
          unit: { select: { id: true, code: true, name: true } },
        },
      });

      if (parsed.data.roleCode) {
        await tx.userRole.deleteMany({ where: { userId: existing.id } });
        await tx.userRole.create({
          data: { userId: existing.id, roleId: targetRole.id },
        });
      }

      // Jika akun dinonaktifkan, cabut seluruh sesi aktifnya
      if (parsed.data.isActive === false) {
        await tx.session.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return user;
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "UPDATE_USER",
      module: "Manajemen Pengguna",
      entityType: "User",
      entityId: updated.id,
      beforeData: beforeSnapshot,
      afterData: {
        fullName: updated.fullName,
        unitId: updated.unitId,
        roleCode: targetRole.code,
        dataScope: updated.dataScope,
        canVerifyArchive: updated.canVerifyArchive,
        canManageJra: updated.canManageJra,
        isActive: updated.isActive,
      },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Data pengguna berhasil diperbarui.",
      user: {
        id: updated.id,
        employeeId: updated.employeeId,
        fullName: updated.fullName,
        isDefaultPassword: updated.isDefaultPassword,
        unit: updated.unit,
        roleCode: targetRole.code,
        roleName: targetRole.name,
        dataScope: updated.dataScope,
        canVerifyArchive: updated.canVerifyArchive,
        canManageJra: updated.canManageJra,
        isActive: updated.isActive,
        lastLoginAt: updated.lastLoginAt,
        createdAt: updated.createdAt,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
