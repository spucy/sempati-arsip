import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/rbac";
import { createJraTemplateWorkbook } from "@/lib/jra/excel";

export async function GET() {
  try {
    await requireAuth();
    const buffer = await createJraTemplateWorkbook();
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="Template_Import_Master_JRA_SEMPATI.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membuat template JRA.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
