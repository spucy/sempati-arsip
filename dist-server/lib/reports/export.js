"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createExcelReport = createExcelReport;
exports.createPdfReport = createPdfReport;
const exceljs_1 = __importDefault(require("exceljs"));
async function createExcelReport(title, rows) {
    const workbook = new exceljs_1.default.Workbook();
    workbook.creator = "SEMPATI";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("Laporan Arsip");
    sheet.mergeCells("A1:K1");
    sheet.getCell("A1").value = title;
    sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
    sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2952" } };
    sheet.getCell("A1").alignment = { horizontal: "center" };
    sheet.addRow(["Dicetak oleh SEMPATI", new Date().toLocaleString("id-ID")]);
    sheet.addRow([]);
    sheet.addRow(["UID Arsip", "Unit", "Nomor Berkas", "Jenis Arsip", "Kode Klasifikasi", "Tahun", "Tanggal Arsip", "Status Verifikasi", "Status Retensi", "Rekomendasi", "Lokasi"]);
    const header = sheet.getRow(4);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    for (const row of rows)
        sheet.addRow([row.archiveUid, row.unit, row.fileNumber, row.archiveType, row.classificationCode, row.year, row.archiveDate, row.verificationStatus, row.retentionStatus, row.recommendedAction, row.location]);
    sheet.columns.forEach((column) => { column.width = 20; });
    sheet.getColumn(4).width = 32;
    sheet.getColumn(11).width = 34;
    sheet.views = [{ state: "frozen", ySplit: 4 }];
    return workbook.xlsx.writeBuffer();
}
function escapePdf(value) {
    return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/[^\x20-\x7E]/g, "?");
}
function createPdfReport(title, rows) {
    const lines = [title, `SEMPATI | ${new Date().toLocaleString("id-ID")}`, `Total arsip: ${rows.length}`, ""];
    for (const row of rows)
        lines.push(`${row.archiveUid} | ${row.unit} | ${row.archiveType} | ${row.year} | ${row.retentionStatus} | ${row.recommendedAction}`);
    const content = ["BT", "/F1 9 Tf", "40 800 Td", ...lines.flatMap((line) => [`(${escapePdf(line.slice(0, 150))}) Tj`, "0 -14 Td"]), "ET"].join("\n");
    const objects = [`<< /Type /Catalog /Pages 2 0 R >>`, `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++)
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return Buffer.from(pdf, "latin1");
}
//# sourceMappingURL=export.js.map