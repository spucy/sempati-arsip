import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, Prisma, RoleCode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin, requireAuth } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const updateSettingSchema = z.object({
  key: z.enum([
    "app.identity",
    "retention.warningDays",
    "notifications.config",
    "security.session",
  ]),
  value: z.record(z.string(), z.unknown()),
});

export async function GET() {
  try {
    const authUser = await requireAuth();
    const settings = await prisma.systemSetting.findMany({
      orderBy: { key: "asc" },
    });

    const isAdmin = authUser.roleCode === RoleCode.ADMIN;
    const filtered = isAdmin
      ? settings
      : settings.filter((s) => s.key === "app.identity");

    return NextResponse.json({ settings: filtered });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const parsed = updateSettingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload pengaturan tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.systemSetting.findUnique({
      where: { key: parsed.data.key },
    });

    const updated = await prisma.systemSetting.upsert({
      where: { key: parsed.data.key },
      update: {
        value: parsed.data.value as Prisma.InputJsonValue,
        updatedById: admin.id,
      },
      create: {
        key: parsed.data.key,
        value: parsed.data.value as Prisma.InputJsonValue,
        updatedById: admin.id,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: admin.id,
      actorEmployeeId: admin.employeeId,
      actorName: admin.fullName,
      action: "UPDATE_SYSTEM_SETTING",
      module: "Pengaturan",
      entityType: "SystemSetting",
      entityId: updated.key,
      beforeData: (existing?.value as Prisma.InputJsonValue) ?? null,
      afterData: updated.value as Prisma.InputJsonValue,
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Pengaturan berhasil disimpan.",
      setting: updated,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
