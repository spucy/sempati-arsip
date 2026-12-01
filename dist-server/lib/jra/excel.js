"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseJraWorkbook = parseJraWorkbook;
exports.templateHeaders = templateHeaders;
exports.createJraTemplateWorkbook = createJraTemplateWorkbook;
const exceljs_1 = __importDefault(require("exceljs"));
const client_1 = require("@prisma/client");
const normalization_1 = require("./normalization");
const HEADER_ALIASES = {
    classificationCode: [
        "kode klasifikasi",
        "kode",
        "classification code",
        "classification_code",
    ],
    archiveType: ["jenis arsip", "jenis", "archive type", "archive_type"],
    description: ["uraian", "uraian arsip", "deskripsi", "description"],
    keywords: ["kata kunci", "keywords", "keyword"],
    unitContext: ["unit pengolah", "konteks unit", "unit context", "unit_context"],
    activeYears: ["aktif (tahun)", "masa aktif", "active years", "active_years"],
    inactiveYears: [
        "inaktif (tahun)",
        "masa inaktif",
        "inactive years",
        "inactive_years",
    ],
    retentionBasis: [
        "dasar perhitungan",
        "basis retensi",
        "retention basis",
        "retention_basis",
    ],
    retentionBasisNote: [
        "keterangan dasar",
        "catatan dasar",
        "retention basis note",
        "retention_basis_note",
    ],
    finalDisposition: [
        "keterangan akhir",
        "nasib akhir",
        "final disposition",
        "final_disposition",
    ],
    specialRule: ["ketentuan khusus", "special rule", "special_rule"],
};
function normalizeHeader(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ");
}
function findValue(row, headerMap, field) {
    for (const alias of HEADER_ALIASES[field]) {
        const sourceHeader = headerMap.get(normalizeHeader(alias));
        if (sourceHeader)
            return row[sourceHeader];
    }
    return undefined;
}
function enumValue(value, values, aliases) {
    const normalized = normalizeHeader(value);
    const direct = values.find((item) => normalizeHeader(item) === normalized);
    if (direct)
        return direct;
    return aliases[normalized] ?? null;
}
function mapRetentionBasis(value) {
    return enumValue(value, Object.values(client_1.RetentionBasis), {
        "tanggal arsip": client_1.RetentionBasis.TANGGAL_ARSIP,
        "tanggal penciptaan": client_1.RetentionBasis.TANGGAL_ARSIP,
        "akhir tahun": client_1.RetentionBasis.AKHIR_TAHUN,
        "selesai kegiatan": client_1.RetentionBasis.SELESAI_KEGIATAN,
        "berakhir perjanjian": client_1.RetentionBasis.BERAKHIR_PERJANJIAN,
        khusus: client_1.RetentionBasis.KHUSUS,
    });
}
function mapFinalDisposition(value) {
    return enumValue(value, Object.values(client_1.FinalDisposition), {
        musnah: client_1.FinalDisposition.MUSNAH,
        "dinilai kembali": client_1.FinalDisposition.DINILAI_KEMBALI,
        permanen: client_1.FinalDisposition.PERMANEN,
    });
}
async function parseJraWorkbook(buffer) {
    const workbook = new exceljs_1.default.Workbook();
    await workbook.xlsx.load(Buffer.from(buffer));
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
        throw new Error("File Excel tidak memiliki worksheet.");
    }
    const headerValues = worksheet.getRow(1).values;
    const headers = headerValues
        .slice(1)
        .map((value) => String(value ?? "").trim())
        .filter(Boolean);
    const headerMap = new Map();
    headers.forEach((header) => headerMap.set(normalizeHeader(header), header));
    const requiredFields = [
        "classificationCode",
        "archiveType",
        "description",
        "activeYears",
        "inactiveYears",
        "retentionBasis",
        "finalDisposition",
    ];
    const missingHeaders = requiredFields.filter((field) => !HEADER_ALIASES[field].some((alias) => headerMap.has(normalizeHeader(alias))));
    if (missingHeaders.length > 0) {
        throw new Error(`Kolom wajib tidak ditemukan: ${missingHeaders
            .map((field) => HEADER_ALIASES[field][0])
            .join(", ")}.`);
    }
    const rows = [];
    const errors = [];
    worksheet.eachRow((worksheetRow, rowNumber) => {
        if (rowNumber === 1)
            return;
        const row = {};
        headers.forEach((header, index) => {
            const cell = worksheetRow.getCell(index + 1);
            row[header] = cell.value;
        });
        const rowErrors = [];
        const classificationCode = (0, normalization_1.normalizeCode)(String(findValue(row, headerMap, "classificationCode") ?? ""));
        const archiveType = String(findValue(row, headerMap, "archiveType") ?? "").trim();
        const description = String(findValue(row, headerMap, "description") ?? "").trim();
        const activeYears = (0, normalization_1.parseInteger)(String(findValue(row, headerMap, "activeYears") ?? ""), -1);
        const inactiveYears = (0, normalization_1.parseInteger)(String(findValue(row, headerMap, "inactiveYears") ?? ""), -1);
        const retentionBasis = mapRetentionBasis(findValue(row, headerMap, "retentionBasis"));
        const finalDisposition = mapFinalDisposition(findValue(row, headerMap, "finalDisposition"));
        if (!classificationCode)
            rowErrors.push("Kode klasifikasi wajib diisi.");
        if (!archiveType)
            rowErrors.push("Jenis arsip wajib diisi.");
        if (!description)
            rowErrors.push("Uraian arsip wajib diisi.");
        if (activeYears < 0)
            rowErrors.push("Masa aktif harus berupa angka 0 atau lebih.");
        if (inactiveYears < 0)
            rowErrors.push("Masa inaktif harus berupa angka 0 atau lebih.");
        if (!retentionBasis)
            rowErrors.push("Dasar perhitungan retensi tidak dikenali.");
        if (!finalDisposition)
            rowErrors.push("Keterangan akhir tidak dikenali.");
        const parsedRow = {
            rowNumber,
            classificationCode,
            archiveType,
            description,
            keywords: (0, normalization_1.parseKeywordList)(findValue(row, headerMap, "keywords")),
            unitContext: String(findValue(row, headerMap, "unitContext") ?? "").trim() || null,
            activeYears,
            inactiveYears,
            retentionBasis: retentionBasis ?? client_1.RetentionBasis.TANGGAL_ARSIP,
            retentionBasisNote: String(findValue(row, headerMap, "retentionBasisNote") ?? "").trim() || null,
            finalDisposition: finalDisposition ?? client_1.FinalDisposition.MUSNAH,
            specialRule: String(findValue(row, headerMap, "specialRule") ?? "").trim() || null,
            errors: rowErrors,
        };
        rows.push(parsedRow);
        if (rowErrors.length > 0) {
            errors.push({ rowNumber, messages: rowErrors });
        }
    });
    return {
        headers,
        rows,
        totalRows: rows.length,
        validRows: rows.filter((row) => row.errors.length === 0).length,
        errorRows: errors.length,
        errors,
    };
}
function templateHeaders() {
    return [
        "Kode Klasifikasi",
        "Jenis Arsip",
        "Uraian Arsip",
        "Kata Kunci",
        "Unit Pengolah",
        "Masa Aktif (Tahun)",
        "Masa Inaktif (Tahun)",
        "Dasar Perhitungan",
        "Keterangan Dasar",
        "Keterangan Akhir",
        "Ketentuan Khusus",
    ];
}
async function createJraTemplateWorkbook() {
    const workbook = new exceljs_1.default.Workbook();
    const worksheet = workbook.addWorksheet("Master JRA");
    worksheet.columns = templateHeaders().map((header) => ({
        header,
        key: header,
        width: Math.max(18, header.length + 4),
    }));
    worksheet.addRow({
        "Kode Klasifikasi": "HM.01.01",
        "Jenis Arsip": "Surat Undangan Rapat",
        "Uraian Arsip": "Surat undangan rapat internal",
        "Kata Kunci": "undangan; rapat; meeting",
        "Unit Pengolah": "Sekretariat",
        "Masa Aktif (Tahun)": 2,
        "Masa Inaktif (Tahun)": 3,
        "Dasar Perhitungan": "AKHIR_TAHUN",
        "Keterangan Dasar": "Dihitung dari akhir tahun arsip",
        "Keterangan Akhir": "MUSNAH",
        "Ketentuan Khusus": "Menunggu persetujuan pemusnahan sesuai prosedur",
    });
    worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F2952" },
    };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    return Buffer.from(await workbook.xlsx.writeBuffer());
}
//# sourceMappingURL=excel.js.map