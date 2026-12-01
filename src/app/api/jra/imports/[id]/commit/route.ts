import { NextResponse } from "next/server";
import { ActivityStatus, ImportModule, ImportStatus, JraVersionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import type { JraImportRow } from "@/lib/jra/excel";

interface StoredPreview {
  versionId: string;
  rows: JraImportRow[];
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const batch = await prisma.importBatch.findUnique({ where: { id } });

    if (!batch || batch.module !== ImportModule.JRA) {
      return NextResponse.json({ error: "Batch impor JRA tidak ditemukan." }, { status: 404 });
    }
    if (batch.uploadedById !== user.id) {
      return NextResponse.json(
        { error: "Hanya pengunggah batch yang dapat mengonfirmasi impor ini." },
        { status: 403 }
      );
    }
    if (batch.status !== ImportStatus.PREVIEW) {
      return NextResponse.json(
        { error: "Batch impor ini sudah diproses atau tidak lagi tersedia untuk dikonfirmasi." },
        { status: 409 }
      );
    }

    const preview = batch.errorReport as unknown as StoredPreview | null;
    if (!preview?.versionId || !Array.isArray(preview.rows)) {
      return NextResponse.json(
        { error: "Data pratinjau impor tidak valid atau telah kedaluwarsa." },
        { status: 400 }
      );
    }

    const validRows = preview.rows.filter((row) => row.errors.length === 0);
    if (validRows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris valid untuk disimpan. Perbaiki file dan unggah kembali." },
        { status: 400 }
      );
    }

    const version = await prisma.jraVersion.findUnique({ where: { id: preview.versionId } });
    if (!version || version.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Versi JRA tujuan tidak tersedia atau sudah tidak berstatus DRAFT." },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Cegah perubahan akibat batch lain yang disimpan setelah pratinjau dibuat.
      const currentItems = await tx.jraItem.findMany({
        where: { jraVersionId: preview.versionId },
        select: { classificationCode: true, archiveType: true },
      });
      const existingKeys = new Set(
        currentItems.map((item) => `${item.classificationCode}::${item.archiveType.toLowerCase()}`)
      );
      const conflicts = validRows.filter((row) =>
        existingKeys.has(`${row.classificationCode}::${row.archiveType.toLowerCase()}`)
      );
      if (conflicts.length > 0) {
        throw new Error("CONCURRENT_DUPLICATE_IMPORT");
      }

      await tx.jraItem.createMany({
        data: validRows.map((row) => ({
          jraVersionId: preview.versionId,
          classificationCode: row.classificationCode,
          archiveType: row.archiveType,
          description: row.description,
          keywords: row.keywords,
          unitContext: row.unitContext,
          activeYears: row.activeYears,
          inactiveYears: row.inactiveYears,
          retentionBasis: row.retentionBasis,
          retentionBasisNote: row.retentionBasisNote,
          finalDisposition: row.finalDisposition,
          specialRule: row.specialRule,
        })),
      });

      await tx.importBatch.update({
        where: { id: batch.id },
        data: { status: ImportStatus.COMMITTED },
      });
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "COMMIT_JRA_IMPORT",
      module: "Master JRA",
      entityType: "ImportBatch",
      entityId: batch.id,
      afterData: { versionId: preview.versionId, committedRows: validRows.length },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: `${validRows.length} butir JRA valid berhasil disimpan ke versi ${version.versionNumber}.`,
      committedRows: validRows.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "CONCURRENT_DUPLICATE_IMPORT") {
      return NextResponse.json(
        { error: "Data JRA berubah setelah pratinjau dibuat. Buat pratinjau impor baru sebelum menyimpan." },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
