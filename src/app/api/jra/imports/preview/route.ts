import { NextResponse } from "next/server";
import { ActivityStatus, ImportModule, ImportStatus, JraVersionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { parseJraWorkbook } from "@/lib/jra/excel";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const user = await requireJraManageAuthority();
    const formData = await request.formData();
    const versionId = String(formData.get("versionId") ?? "").trim();
    const file = formData.get("file");

    if (!versionId) {
      return NextResponse.json({ error: "Versi JRA tujuan wajib dipilih." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File Excel wajib dipilih." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file Excel harus lebih dari 0 dan maksimal 10 MB." },
        { status: 400 }
      );
    }
    const acceptedMimeTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ];
    if (!acceptedMimeTypes.includes(file.type) && !file.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan file Excel .xlsx." },
        { status: 400 }
      );
    }

    const version = await prisma.jraVersion.findUnique({ where: { id: versionId } });
    if (!version) {
      return NextResponse.json({ error: "Versi JRA tujuan tidak ditemukan." }, { status: 404 });
    }
    if (version.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Impor hanya dapat dilakukan pada versi JRA berstatus DRAFT." },
        { status: 409 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // XLSX is a ZIP container; reject renamed/non-Excel payloads before parsing.
    if (buffer.subarray(0, 2).toString("hex") !== "504b") {
      return NextResponse.json({ error: "Isi file bukan workbook XLSX yang valid." }, { status: 400 });
    }
    const preview = await parseJraWorkbook(buffer);
    const existingItems = await prisma.jraItem.findMany({
      where: { jraVersionId: versionId },
      select: { classificationCode: true, archiveType: true },
    });
    const existingKeys = new Set(
      existingItems.map((item) => `${item.classificationCode}::${item.archiveType.toLowerCase()}`)
    );
    const seen = new Set<string>();

    for (const row of preview.rows) {
      const key = `${row.classificationCode}::${row.archiveType.toLowerCase()}`;
      if (row.errors.length === 0 && existingKeys.has(key)) {
        row.errors.push("Duplikasi dengan butir JRA yang sudah ada pada versi ini.");
      }
      if (row.errors.length === 0 && seen.has(key)) {
        row.errors.push("Duplikasi di dalam file impor.");
      }
      seen.add(key);
    }

    const finalErrors = preview.rows
      .filter((row) => row.errors.length > 0)
      .map((row) => ({ rowNumber: row.rowNumber, messages: row.errors }));

    const batch = await prisma.importBatch.create({
      data: {
        module: ImportModule.JRA,
        fileName: file.name.slice(0, 255),
        uploadedById: user.id,
        totalRows: preview.totalRows,
        validRows: preview.rows.filter((row) => row.errors.length === 0).length,
        errorRows: finalErrors.length,
        status: ImportStatus.PREVIEW,
        errorReport: {
          versionId,
          headers: preview.headers,
          rows: preview.rows,
          errors: finalErrors,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "PREVIEW_JRA_IMPORT",
      module: "Master JRA",
      entityType: "ImportBatch",
      entityId: batch.id,
      afterData: { versionId, fileName: file.name, totalRows: batch.totalRows, validRows: batch.validRows, errorRows: batch.errorRows },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      batchId: batch.id,
      preview: {
        ...preview,
        validRows: batch.validRows,
        errorRows: batch.errorRows,
        errors: finalErrors,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
