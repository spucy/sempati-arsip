import { NextResponse } from "next/server";
import { ActivityStatus, JraVersionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { removeStoredJraDocument, storeJraDocument } from "@/lib/jra/documents";
import { parseJraWorkbook } from "@/lib/jra/excel";
import { previewJraPdf } from "@/lib/jra/pdf-preview";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireJraManageAuthority();
    const formData = await request.formData();
    const versionId = String(formData.get("versionId") ?? "").trim();
    const file = formData.get("file");

    if (!versionId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Versi JRA dan dokumen sumber wajib dipilih." },
        { status: 400 }
      );
    }

    const version = await prisma.jraVersion.findUnique({ where: { id: versionId } });
    if (!version) {
      return NextResponse.json({ error: "Versi JRA tidak ditemukan." }, { status: 404 });
    }
    if (version.status !== JraVersionStatus.DRAFT) {
      return NextResponse.json(
        { error: "Dokumen hanya dapat ditambahkan ke versi JRA berstatus DRAFT." },
        { status: 409 }
      );
    }

    // Pratinjau wajib berhasil sebelum file sumber dipersistenkan. Untuk PDF,
    // ini hanya mengolah text layer—tanpa OCR atau pengenalan gambar.
    const documentBuffer = Buffer.from(await file.arrayBuffer());
    let preview: unknown;
    try {
      if (file.type === "application/pdf") {
        preview = await previewJraPdf(documentBuffer);
      } else {
        preview = await parseJraWorkbook(documentBuffer);
      }
    } catch (previewError) {
      return NextResponse.json(
        {
          error:
            previewError instanceof Error
              ? `Pratinjau dokumen gagal: ${previewError.message}`
              : "Pratinjau dokumen gagal diproses. Dokumen tidak disimpan.",
          requiresManualReview: true,
        },
        { status: 422 }
      );
    }

    const stored = await storeJraDocument(file);
    const previousSourceDocumentId = version.sourceDocumentId;
    const document = await prisma.jraDocument.create({
      data: {
        title: `${version.title} — ${file.name}`.slice(0, 200),
        fileName: file.name.slice(0, 255),
        storagePath: stored.storagePath,
        mimeType: stored.mimeType,
        fileSize: stored.fileSize,
        checksumSha256: stored.checksumSha256,
        uploadedById: user.id,
      },
    });
    await prisma.jraVersion.update({
      where: { id: versionId },
      data: { sourceDocumentId: document.id },
    });

    // Dokumen yang baru diganti pada draft tidak lagi memiliki referensi.
    // Bersihkan aman setelah relasi versi dipindahkan agar storage privat tidak menumpuk.
    if (previousSourceDocumentId) {
      const previousDocument = await prisma.jraDocument.findUnique({
        where: { id: previousSourceDocumentId },
        select: { storagePath: true, _count: { select: { versions: true } } },
      });
      if (previousDocument && previousDocument._count.versions === 0) {
        await prisma.jraDocument.delete({ where: { id: previousSourceDocumentId } });
        await removeStoredJraDocument(previousDocument.storagePath);
      }
    }

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "UPLOAD_JRA_DOCUMENT",
      module: "Master JRA",
      entityType: "JraDocument",
      entityId: document.id,
      afterData: { versionId, fileName: document.fileName, mimeType: document.mimeType, fileSize: document.fileSize },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({
      message: "Dokumen JRA berhasil diunggah dan menunggu pemeriksaan manual.",
      document: {
        id: document.id,
        title: document.title,
        fileName: document.fileName,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
        checksumSha256: document.checksumSha256,
      },
      preview,
      requiresManualReview: true,
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
