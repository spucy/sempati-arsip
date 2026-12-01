import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, DataScope, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth/rbac";
import { DEFAULT_USER_PASSWORD, hashPassword } from "@/lib/auth/password";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const createUserSchema = z.object({
  employeeId: z
    .string()
    .trim()
    .min(2, "ID unik minimal 2 karakter")
    .max(64)
    .regex(/^[A-Za-z0-9_.-]+$/, "ID unik hanya boleh huruf, angka, titik, _ atau -"),
  fullName: z.string().trim().min(2, "Nama lengkap wajib diisi").max(150),
  password: z.string().min(5, "Kata sandi minimal 5 karakter").max(128).optional(),
  roleCode: z.nativeEnum(RoleCode),
  unitId: z.string().min(1, "Unit pengolah wajib dipilih"),
  dataScope: z.nativeEnum(DataScope).default(DataScope.OWN_UNIT),
  canVerifyArchive: z.boolean().default(false),
  canManageJra: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();

    const users = await prisma.user.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      include: {
        unit: { select: { id: true, code: true, name: true } },
        userRoles: { include: { role: { select: { code: true, name: true } } } },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        employeeId: u.employeeId,
        fullName: u.fullName,
        isDefaultPassword: u.isDefaultPassword,
        unit: u.unit,
        roleCode: u.userRoles[0]?.role.code ?? RoleCode.ARSIPARIS,
        roleName: u.userRoles[0]?.role.name ?? "Arsiparis / Pegawai",
        dataScope: u.dataScope,
        canVerifyArchive: u.canVerifyArchive,
        canManageJra: u.canManageJra,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const parsed = createUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    const employeeId = parsed.data.employeeId.toUpperCase();
    const existing = await prisma.user.findUnique({ where: { employeeId } });
    if (existing) {
      return NextResponse.json(
        { error: `ID unik ${employeeId} sudah digunakan.` },
        { status: 409 }
      );
    }

    const unit = await prisma.organizationalUnit.findUnique({
      where: { id: parsed.data.unitId },
    });
    if (!unit) {
      return NextResponse.json(
        { error: "Unit pengolah tidak ditemukan." },
        { status: 404 }
      );
    }

    const role = await prisma.role.findUnique({
      where: { code: parsed.data.roleCode },
    });
    if (!role) {
      return NextResponse.json(
        { error: "Peran pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const plainPassword = parsed.data.password?.trim() || DEFAULT_USER_PASSWORD;
    const isDefaultPassword = plainPassword === DEFAULT_USER_PASSWORD;
    const passwordHash = await hashPassword(plainPassword);

    const isAdminRole = parsed.data.roleCode === RoleCode.ADMIN;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          employeeId,
          fullName: parsed.data.fullName,
          passwordHash,
          isDefaultPassword,
          unitId: unit.id,
          dataScope: isAdminRole ? DataScope.CROSS_UNIT : parsed.data.dataScope,
          canVerifyArchive: isAdminRole ? true : parsed.data.canVerifyArchive,
          canManageJra: isAdminRole ? true : parsed.data.canManageJra,
          isActive: parsed.data.isActive,
        },
        include: {
          unit: { select: { id: true, code: true, name: true } },
        },
      });

      await tx.userRole.create({
        data: { userId: user.id, roleId: role.id },
      });

      return user;
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "CREATE_USER",
      module: "Manajemen Pengguna",
      entityType: "User",
      entityId: created.id,
      afterData: {
        employeeId: created.employeeId,
        fullName: created.fullName,
        roleCode: role.code,
        unitCode: unit.code,
        dataScope: created.dataScope,
        canVerifyArchive: created.canVerifyArchive,
        canManageJra: created.canManageJra,
        isActive: created.isActive,
      },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json(
      {
        message: `Akun ${created.employeeId} berhasil dibuat.`,
        user: {
          id: created.id,
          employeeId: created.employeeId,
          fullName: created.fullName,
          isDefaultPassword: created.isDefaultPassword,
          unit: created.unit,
          roleCode: role.code,
          roleName: role.name,
          dataScope: created.dataScope,
          canVerifyArchive: created.canVerifyArchive,
          canManageJra: created.canManageJra,
          isActive: created.isActive,
          createdAt: created.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
