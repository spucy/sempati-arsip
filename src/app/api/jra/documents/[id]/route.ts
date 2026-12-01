import { NextResponse } from "next/server";

export const runtime = "nodejs";
import { ActivityStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { removeStoredJraDocument } from "@/lib/jra/documents";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireJraManageAuthority();
    const { id } = await context.params;
    const document = await prisma.jraDocument.findUnique({
      where: { id },
      include: { versions: { select: { id: true, versionNumber: true } } },
    });
    if (!document) {
      return NextResponse.json({ error: "Dokumen JRA tidak ditemukan." }, { status: 404 });
    }
    const activeReference = await prisma.jraVersion.findFirst({
      where: { sourceDocumentId: id, status: "ACTIVE" },
    });
    if (activeReference) {
      return NextResponse.json(
        { error: "Dokumen menjadi sumber versi JRA aktif dan tidak dapat dihapus." },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.jraVersion.updateMany({
        where: { sourceDocumentId: id },
        data: { sourceDocumentId: null },
      });
      await tx.jraDocument.delete({ where: { id } });
    });
    await removeStoredJraDocument(document.storagePath);

    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({
      actorUserId: user.id,
      actorEmployeeId: user.employeeId,
      actorName: user.fullName,
      action: "DELETE_JRA_DOCUMENT",
      module: "Master JRA",
      entityType: "JraDocument",
      entityId: id,
      beforeData: { fileName: document.fileName, versions: document.versions },
      status: ActivityStatus.SUCCESS,
      ipAddress,
    });

    return NextResponse.json({ message: "Dokumen JRA berhasil dihapus." });
  } catch (error) {
    return handleApiError(error);
  }
}
