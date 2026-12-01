import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, FinalDisposition, JraVersionStatus, RetentionBasis } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { normalizeCode, parseKeywordList } from "@/lib/jra/normalization";

const updateJraItemSchema = z.object({
  classificationCode: z.string().trim().min(1).max(64),
  archiveType: z.string().trim().min(2).max(255),
  description: z.string().trim().min(2).max(10000),
  keywords: z.union([z.string(), z.array(z.string())]).optional(),
  unitContext: z.string().trim().max(150).nullable().optional(),
  activeYears: z.coerce.number().int().min(0).max(999),
  inactiveYears: z.coerce.number().int().min(0).max(999),
  retentionBasis: z.nativeEnum(RetentionBasis),
  retentionBasisNote: z.string().trim().max(255).nullable().optional(),
  finalDisposition: z.nativeEnum(FinalDisposition),
  specialRule: z.string().trim().max(10000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateJraItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data butir JRA tidak valid." }, { status: 400 });
    }

    const existing = await prisma.jraItem.findUnique({
      where: { id },
      include: { jraVersion: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Butir JRA tidak ditemukan." }, { status: 404 });
    }
    if (existing.jraVersion.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Butir pada versi JRA aktif atau terarsip bersifat terkunci." },
        { status: 409 }
      );
    }

    const item = await prisma.jraItem.update({
      where: { id },
      data: {
        classificationCode: normalizeCode(parsed.data.classificationCode),
        archiveType: parsed.data.archiveType,
        description: parsed.data.description,
        keywords: parseKeywordList(parsed.data.keywords),
        unitContext: parsed.data.unitContext || null,
        activeYears: parsed.data.activeYears,
        inactiveYears: parsed.data.inactiveYears,
        retentionBasis: parsed.data.retentionBasis,
        retentionBasisNote: parsed.data.retentionBasisNote || null,
        finalDisposition: parsed.data.finalDisposition,
        specialRule: parsed.data.specialRule || null,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "UPDATE_JRA_ITEM",
      module: "Master JRA",
      entityType: "JraItem",
      entityId: item.id,
      beforeData: { classificationCode: existing.classificationCode, archiveType: existing.archiveType, activeYears: existing.activeYears, inactiveYears: existing.inactiveYears },
      afterData: { classificationCode: item.classificationCode, archiveType: item.archiveType, activeYears: item.activeYears, inactiveYears: item.inactiveYears },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const existing = await prisma.jraItem.findUnique({
      where: { id },
      include: { jraVersion: true, _count: { select: { matches: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Butir JRA tidak ditemukan." }, { status: 404 });
    }
    if (existing.jraVersion.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Butir pada versi JRA aktif atau terarsip tidak dapat dihapus." },
        { status: 409 }
      );
    }
    if (existing._count.matches > 0) {
      return NextResponse.json(
        { error: "Butir JRA sudah menjadi referensi arsip dan tidak dapat dihapus. Gunakan versi JRA baru." },
        { status: 409 }
      );
    }

    await prisma.jraItem.delete({ where: { id } });
    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "DELETE_JRA_ITEM",
      module: "Master JRA",
      entityType: "JraItem",
      entityId: id,
      beforeData: { classificationCode: existing.classificationCode, archiveType: existing.archiveType },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ message: "Butir JRA berhasil dihapus." });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
