"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRetentionBasisStartDate = getRetentionBasisStartDate;
exports.calculateRetentionDates = calculateRetentionDates;
exports.retentionStatusLabel = retentionStatusLabel;
const client_1 = require("@prisma/client");
function addYears(date, years) {
    const result = new Date(date);
    result.setUTCFullYear(result.getUTCFullYear() + years);
    return result;
}
function addDays(date, days) {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
}
function getRetentionBasisStartDate(input) {
    if (input.basis === client_1.RetentionBasis.AKHIR_TAHUN)
        return new Date(Date.UTC(input.archiveDate.getUTCFullYear(), 11, 31));
    if (input.basis === client_1.RetentionBasis.SELESAI_KEGIATAN)
        return input.completionDate ? new Date(input.completionDate) : null;
    if (input.basis === client_1.RetentionBasis.BERAKHIR_PERJANJIAN)
        return input.contractEndDate ? new Date(input.contractEndDate) : null;
    return new Date(input.archiveDate);
}
function calculateRetentionDates(input) {
    const now = input.now ?? new Date();
    const basisStartDate = getRetentionBasisStartDate({ archiveDate: input.archiveDate, basis: input.retentionBasis, completionDate: input.completionDate, contractEndDate: input.contractEndDate });
    if (!basisStartDate)
        return { basisStartDate: input.archiveDate, activeEndDate: input.archiveDate, inactiveStartDate: input.archiveDate, inactiveEndDate: input.archiveDate, retentionStatus: client_1.RetentionStatus.PERLU_PEMERIKSAAN, recommendedAction: input.finalDisposition };
    const activeEndDate = addYears(basisStartDate, input.activeYears);
    const inactiveStartDate = activeEndDate;
    const inactiveEndDate = addYears(inactiveStartDate, input.inactiveYears);
    const warningDate = addDays(now, 90);
    let retentionStatus;
    if (now >= inactiveEndDate)
        retentionStatus = client_1.RetentionStatus.MELEWATI_RETENSI;
    else if (now >= inactiveStartDate)
        retentionStatus = warningDate >= inactiveEndDate ? client_1.RetentionStatus.MENDEKATI_AKHIR_INAKTIF : client_1.RetentionStatus.INAKTIF;
    else
        retentionStatus = warningDate >= activeEndDate ? client_1.RetentionStatus.MENDEKATI_AKHIR_AKTIF : client_1.RetentionStatus.AKTIF;
    return { basisStartDate, activeEndDate, inactiveStartDate, inactiveEndDate, retentionStatus, recommendedAction: input.finalDisposition };
}
function retentionStatusLabel(status) {
    const labels = {
        AKTIF: "Aktif",
        MENDEKATI_AKHIR_AKTIF: "Mendekati Akhir Aktif",
        INAKTIF: "Inaktif",
        MENDEKATI_AKHIR_INAKTIF: "Mendekati Akhir Inaktif",
        MELEWATI_RETENSI: "Melewati Retensi",
        PERLU_PEMERIKSAAN: "Perlu Pemeriksaan",
    };
    return labels[status];
}
//# sourceMappingURL=calculator.js.map