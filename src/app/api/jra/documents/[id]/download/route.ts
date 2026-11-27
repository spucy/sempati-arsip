import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";
import { readStoredJraDocument } from "@/lib/jra/documents";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    const document = await prisma.jraDocument.findUnique({ where: { id } });
    if (!document) {
      return NextResponse.json({ error: "Dokumen JRA tidak ditemukan." }, { status: 404 });
    }

    const buffer = await readStoredJraDocument(document.storagePath);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `attachment; filename="${document.fileName.replace(/["\\\r\n]/g, "_")}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
