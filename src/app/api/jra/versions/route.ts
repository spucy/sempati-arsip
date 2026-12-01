import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, JraVersionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const versionSchema = z.object({
  versionNumber: z.string().trim().min(1, "Nomor versi wajib diisi").max(40),
  title: z.string().trim().min(2, "Judul versi wajib diisi").max(200),
  effectiveDate: z.string().date("Tanggal berlaku tidak valid"),
  notes: z.string().trim().max(4000).optional(),
});

export async function GET() {
  try {
    await requireAuth();
    const versions = await prisma.jraVersion.findMany({
      orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
      include: {
        sourceDocument: {
          select: {
            id: true,
            title: true,
            fileName: true,
            mimeType: true,
            fileSize: true,
            createdAt: true,
          },
        },
        _count: { select: { items: true, matches: true } },
      },
    });
    return NextResponse.json({ versions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireJraManageAuthority();
    const body = await request.json().catch(() => null);
    const parsed = versionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data versi JRA tidak valid." },
        { status: 400 }
      );
    }

    const versionNumber = parsed.data.versionNumber.trim();
    const duplicate = await prisma.jraVersion.findUnique({ where: { versionNumber } });
    if (duplicate) {
      return NextResponse.json(
        { error: `Versi JRA ${versionNumber} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const version = await prisma.jraVersion.create({
      data: {
        versionNumber,
        title: parsed.data.title,
        effectiveDate: new Date(`${parsed.data.effectiveDate}T00:00:00.000Z`),
        notes: parsed.data.notes || null,
        status: JraVersionStatus.DRAFT,
        createdById: user.id,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "CREATE_JRA_VERSION",
      module: "Master JRA",
      entityType: "JraVersion",
      entityId: version.id,
      afterData: {
        versionNumber: version.versionNumber,
        title: version.title,
        status: version.status,
      },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ version }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
