import { FinalDisposition, RetentionBasis, RetentionStatus } from "@prisma/client";

export interface RetentionDates {
  basisStartDate: Date;
  activeEndDate: Date;
  inactiveStartDate: Date;
  inactiveEndDate: Date;
  retentionStatus: RetentionStatus;
  recommendedAction: FinalDisposition;
}

function addYears(date: Date, years: number) {
  const result = new Date(date);
  result.setUTCFullYear(result.getUTCFullYear() + years);
  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function getRetentionBasisStartDate(input: { archiveDate: Date; basis: RetentionBasis; completionDate?: Date | null; contractEndDate?: Date | null }): Date | null {
  if (input.basis === RetentionBasis.AKHIR_TAHUN) return new Date(Date.UTC(input.archiveDate.getUTCFullYear(), 11, 31));
  if (input.basis === RetentionBasis.SELESAI_KEGIATAN) return input.completionDate ? new Date(input.completionDate) : null;
  if (input.basis === RetentionBasis.BERAKHIR_PERJANJIAN) return input.contractEndDate ? new Date(input.contractEndDate) : null;
  return new Date(input.archiveDate);
}

export function calculateRetentionDates(input: {
  archiveDate: Date;
  retentionBasis: RetentionBasis;
  activeYears: number;
  inactiveYears: number;
  finalDisposition: FinalDisposition;
  completionDate?: Date | null;
  contractEndDate?: Date | null;
  now?: Date;
}): RetentionDates {
  const now = input.now ?? new Date();
  const basisStartDate = getRetentionBasisStartDate({ archiveDate: input.archiveDate, basis: input.retentionBasis, completionDate: input.completionDate, contractEndDate: input.contractEndDate });
  if (!basisStartDate) return { basisStartDate: input.archiveDate, activeEndDate: input.archiveDate, inactiveStartDate: input.archiveDate, inactiveEndDate: input.archiveDate, retentionStatus: RetentionStatus.PERLU_PEMERIKSAAN, recommendedAction: input.finalDisposition };
  const activeEndDate = addYears(basisStartDate, input.activeYears);
  const inactiveStartDate = activeEndDate;
  const inactiveEndDate = addYears(inactiveStartDate, input.inactiveYears);
  const warningDate = addDays(now, 90);

  let retentionStatus: RetentionStatus;
  if (now >= inactiveEndDate) retentionStatus = RetentionStatus.MELEWATI_RETENSI;
  else if (now >= inactiveStartDate) retentionStatus = warningDate >= inactiveEndDate ? RetentionStatus.MENDEKATI_AKHIR_INAKTIF : RetentionStatus.INAKTIF;
  else retentionStatus = warningDate >= activeEndDate ? RetentionStatus.MENDEKATI_AKHIR_AKTIF : RetentionStatus.AKTIF;

  return { basisStartDate, activeEndDate, inactiveStartDate, inactiveEndDate, retentionStatus, recommendedAction: input.finalDisposition };
}

export function retentionStatusLabel(status: RetentionStatus) {
  const labels: Record<RetentionStatus, string> = {
    AKTIF: "Aktif",
    MENDEKATI_AKHIR_AKTIF: "Mendekati Akhir Aktif",
    INAKTIF: "Inaktif",
    MENDEKATI_AKHIR_INAKTIF: "Mendekati Akhir Inaktif",
    MELEWATI_RETENSI: "Melewati Retensi",
    PERLU_PEMERIKSAAN: "Perlu Pemeriksaan",
  };
  return labels[status];
}
