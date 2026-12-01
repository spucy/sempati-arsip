import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin, requireAuth } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const createUnitSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Kode unit minimal 2 karakter")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Kode unit hanya boleh huruf, angka, _ atau -"),
  name: z.string().trim().min(2, "Nama unit wajib diisi").max(150),
});

export async function GET() {
  try {
    const authUser = await requireAuth();
    const isAdmin = authUser.roleCode === RoleCode.ADMIN;

    const units = await prisma.organizationalUnit.findMany({
      where: isAdmin ? {} : { isActive: true },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
      },
    });

    return NextResponse.json({ units });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const parsed = createUnitSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data unit tidak valid." },
        { status: 400 }
      );
    }

    const code = parsed.data.code.toUpperCase();
    const existing = await prisma.organizationalUnit.findUnique({
      where: { code },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Kode unit ${code} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const unit = await prisma.organizationalUnit.create({
      data: {
        code,
        name: parsed.data.name,
        isActive: true,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "CREATE_UNIT",
      module: "Pengaturan",
      entityType: "OrganizationalUnit",
      entityId: unit.id,
      afterData: { code: unit.code, name: unit.name },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ unit }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
