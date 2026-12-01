import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, FinalDisposition, JraVersionStatus, RetentionBasis } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { normalizeCode, parseKeywordList } from "@/lib/jra/normalization";

const jraItemSchema = z.object({
  classificationCode: z.string().trim().min(1, "Kode klasifikasi wajib diisi").max(64),
  archiveType: z.string().trim().min(2, "Jenis arsip wajib diisi").max(255),
  description: z.string().trim().min(2, "Uraian arsip wajib diisi").max(10000),
  keywords: z.union([z.string(), z.array(z.string())]).optional(),
  unitContext: z.string().trim().max(150).nullable().optional(),
  activeYears: z.coerce.number().int().min(0).max(999),
  inactiveYears: z.coerce.number().int().min(0).max(999),
  retentionBasis: z.nativeEnum(RetentionBasis),
  retentionBasisNote: z.string().trim().max(255).nullable().optional(),
  finalDisposition: z.nativeEnum(FinalDisposition),
  specialRule: z.string().trim().max(10000).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    const items = await prisma.jraItem.findMany({
      where: { jraVersionId: id },
      orderBy: [{ classificationCode: "asc" }, { archiveType: "asc" }],
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = jraItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Butir JRA tidak valid." },
        { status: 400 }
      );
    }

    const version = await prisma.jraVersion.findUnique({ where: { id } });
    if (!version) {
      return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });
    }
    if (version.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Butir hanya dapat ditambahkan ke versi JRA DRAFT. Versi aktif/arsip bersifat terkunci." },
        { status: 409 }
      );
    }

    const item = await prisma.jraItem.create({
      data: {
        jraVersionId: id,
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
      action: "CREATE_JRA_ITEM",
      module: "Master JRA",
      entityType: "JraItem",
      entityId: item.id,
      afterData: { classificationCode: item.classificationCode, archiveType: item.archiveType, jraVersionId: id },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
