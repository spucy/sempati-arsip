import assert from "node:assert/strict";
import { MatchStatus } from "@prisma/client";
import { findJraMatch } from "../src/lib/jra/matching";
import { calculateRetentionDates } from "../src/lib/retention/calculator";

const base = { id: "1", classificationCode: "HM.01", archiveType: "Surat Undangan", keywords: ["undangan", "rapat"], retentionBasis: "TANGGAL_ARSIP" as const, activeYears: 2, inactiveYears: 3, finalDisposition: "MUSNAH" as const };
assert.equal(findJraMatch([base], { classificationCode: "HM 01", archiveType: "lain" }).method, "EXACT_CODE");
assert.equal(findJraMatch([base], { archiveType: "Surat Undangan" }).status, MatchStatus.FOUND);
assert.equal(findJraMatch([base], { archiveType: "Surat Rapat" }).method, "KEYWORD");
assert.equal(findJraMatch([base, { ...base, id: "2" }], { classificationCode: "HM.01", archiveType: "lain" }).status, MatchStatus.AMBIGUOUS);
assert.equal(findJraMatch([base], { archiveType: "Memo Keuangan" }).status, MatchStatus.NOT_FOUND);
const dates = calculateRetentionDates({ archiveDate: new Date("2020-01-01T00:00:00Z"), retentionBasis: "SELESAI_KEGIATAN", completionDate: new Date("2021-01-01T00:00:00Z"), activeYears: 2, inactiveYears: 3, finalDisposition: "PERMANEN", now: new Date("2022-01-02T00:00:00Z") });
assert.equal(dates.basisStartDate.toISOString(), "2021-01-01T00:00:00.000Z");
const missing = calculateRetentionDates({ archiveDate: new Date("2020-01-01T00:00:00Z"), retentionBasis: "BERAKHIR_PERJANJIAN", activeYears: 1, inactiveYears: 1, finalDisposition: "MUSNAH" });
assert.equal(missing.retentionStatus, "PERLU_PEMERIKSAAN");
console.log("Core SEMPATI tests passed");
