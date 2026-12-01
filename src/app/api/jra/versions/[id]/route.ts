import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityStatus, JraVersionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

const updateVersionSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  effectiveDate: z.string().date().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    const version = await prisma.jraVersion.findUnique({
      where: { id },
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
        items: { orderBy: [{ classificationCode: "asc" }, { archiveType: "asc" }] },
        _count: { select: { items: true, matches: true } },
      },
    });
    if (!version) {
      return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ version });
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
    const version = await prisma.jraVersion.findUnique({
      where: { id },
      include: { sourceDocument: true },
    });
    if (!version) return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });

    const archiveMatches = await prisma.archiveJraMatch.findMany({
      where: { jraVersionId: id, jraItemId: { not: null } },
      select: { archiveId: true },
      distinct: ["archiveId"],
    });
    const archiveCount = archiveMatches.length;
    if (archiveCount > 0) {
      return NextResponse.json(
        { error: `Versi JRA ini tidak dapat dihapus karena masih digunakan oleh ${archiveCount} arsip.` },
        { status: 400 }
      );
    }

    let removeDocument = false;
    await prisma.$transaction(async (tx) => {
      await tx.archiveJraMatch.deleteMany({ where: { jraVersionId: id } });
      await tx.jraVersion.delete({ where: { id } });
      if (version.sourceDocument) {
        const references = await tx.jraVersion.count({
          where: { sourceDocumentId: version.sourceDocument.id },
        });
        if (references === 0) {
          await tx.jraDocument.delete({ where: { id: version.sourceDocument.id } });
          removeDocument = true;
        }
      }
    });
    if (removeDocument && version.sourceDocument) {
      const { removeStoredJraDocument } = await import("@/lib/jra/documents");
      await removeStoredJraDocument(version.sourceDocument.storagePath);
    }

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "DELETE_JRA_VERSION",
      module: "Master JRA",
      entityType: "JraVersion",
      entityId: id,
      beforeData: { versionNumber: version.versionNumber, title: version.title, status: version.status },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });
    return NextResponse.json({ message: "Versi JRA berhasil dihapus." });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateVersionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data perubahan tidak valid." }, { status: 400 });
    }

    const existing = await prisma.jraVersion.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });
    }
    if (existing.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Versi JRA aktif atau terarsip bersifat terkunci. Buat versi JRA baru untuk perubahan." },
        { status: 409 }
      );
    }

    const version = await prisma.jraVersion.update({
      where: { id },
      data: {
        title: parsed.data.title ?? existing.title,
        effectiveDate: parsed.data.effectiveDate
          ? new Date(`${parsed.data.effectiveDate}T00:00:00.000Z`)
          : existing.effectiveDate,
        notes: parsed.data.notes === undefined ? existing.notes : parsed.data.notes,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "UPDATE_JRA_VERSION",
      module: "Master JRA",
      entityType: "JraVersion",
      entityId: version.id,
      beforeData: { title: existing.title, effectiveDate: existing.effectiveDate.toISOString(), notes: existing.notes },
      afterData: { title: version.title, effectiveDate: version.effectiveDate.toISOString(), notes: version.notes },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ version });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
