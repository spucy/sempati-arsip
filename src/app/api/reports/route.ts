import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getArchiveUnitScopeWhere, handleApiError, requireAuth } from "@/lib/auth/rbac";
import { createExcelReport, createPdfReport, ReportRow } from "@/lib/reports/export";

const reportTitles: Record<string, string> = {
  inventory: "Laporan Inventaris Arsip", unit: "Laporan Arsip Per Unit", active: "Laporan Arsip Aktif dan Inaktif", classification: "Laporan Arsip Per Klasifikasi", year: "Laporan Arsip Per Tahun", location: "Laporan Lokasi Penyimpanan Arsip", disposition: "Laporan Keterangan Akhir Arsip", retention: "Laporan Mendekati atau Melewati Retensi", followup: "Laporan Tindak Lanjut Verifikasi",
};

export async function GET(request: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") ?? "inventory";
    const format = searchParams.get("format") ?? "json";
    const title = reportTitles[type] ?? reportTitles.inventory;
    const archives = await prisma.archive.findMany({ where: getArchiveUnitScopeWhere(user), orderBy: [{ year: "desc" }, { archiveUid: "asc" }], take: 5000, include: { unit: { select: { code: true, name: true } }, locations: { where: { isCurrent: true }, take: 1 }, jraMatches: { where: { isCurrent: true }, include: { jraItem: true }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 } } });
    const rows: ReportRow[] = archives.filter((archive) => {
      const retention = archive.retentions[0];
      if (type === "active") return retention?.retentionStatus === "AKTIF" || retention?.retentionStatus === "INAKTIF";
      if (type === "retention") return ["MENDEKATI_AKHIR_AKTIF", "MENDEKATI_AKHIR_INAKTIF", "MELEWATI_RETENSI"].includes(retention?.retentionStatus ?? "");
      if (type === "followup") return ["DRAFT", "MENUNGGU_VERIFIKASI", "PERLU_PERBAIKAN", "DITOLAK"].includes(archive.verificationStatus);
      return true;
    }).map((archive) => ({ archiveUid: archive.archiveUid, unit: `${archive.unit.code} — ${archive.unit.name}`, fileNumber: archive.fileNumber, archiveType: archive.archiveTypeInput, classificationCode: archive.classificationCode ?? archive.jraMatches[0]?.jraItem?.classificationCode ?? "Belum ditemukan dalam JRA", year: archive.year, archiveDate: archive.archiveDate.toLocaleDateString("id-ID"), verificationStatus: archive.verificationStatus, retentionStatus: archive.retentions[0]?.retentionStatus ?? "PERLU_PEMERIKSAAN", recommendedAction: archive.retentions[0]?.recommendedAction ?? "—", location: archive.locations[0] ? `${archive.locations[0].building} / ${archive.locations[0].room} / ${archive.locations[0].rackOrCabinet}` : "—" }));
    if (format === "xlsx") { const buffer = await createExcelReport(title, rows); return new NextResponse(new Uint8Array(buffer), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${type}-sempati.xlsx"` } }); }
    if (format === "pdf") return new NextResponse(createPdfReport(title, rows), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${type}-sempati.pdf"` } });
    return NextResponse.json({ title, rows, total: rows.length });
  } catch (error) { return handleApiError(error); }
}

export const runtime = "nodejs";
