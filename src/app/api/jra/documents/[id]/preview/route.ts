import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireJraManageAuthority } from "@/lib/auth/rbac";
import { readStoredJraDocument } from "@/lib/jra/documents";
import { previewJraPdf } from "@/lib/jra/pdf-preview";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireJraManageAuthority();
    const { id } = await context.params;
    const document = await prisma.jraDocument.findUnique({ where: { id } });
    if (!document) {
      return NextResponse.json({ error: "Dokumen JRA tidak ditemukan." }, { status: 404 });
    }
    if (document.mimeType !== "application/pdf") {
      return NextResponse.json(
        { error: "Pratinjau teks hanya tersedia untuk dokumen PDF. Gunakan pratinjau Excel pada proses impor." },
        { status: 400 }
      );
    }

    const buffer = await readStoredJraDocument(document.storagePath);
    const preview = await previewJraPdf(buffer);
    return NextResponse.json({ preview });
  } catch (error) {
    return handleApiError(error);
  }
}
