import { MatchStatus } from "@prisma/client";

type JraMatchItem = { id: string; classificationCode: string; archiveType: string; keywords: string[]; retentionBasis: "TANGGAL_ARSIP" | "AKHIR_TAHUN" | "SELESAI_KEGIATAN" | "BERAKHIR_PERJANJIAN" | "KHUSUS"; activeYears: number; inactiveYears: number; finalDisposition: "MUSNAH" | "DINILAI_KEMBALI" | "PERMANEN" };
export type JraMatchResult = { item: JraMatchItem | null; status: MatchStatus; confidenceScore: number; method: string };

function normalize(value: string) { return value.toLowerCase().normalize("NFKC").replace(/[^a-z0-9]+/g, " ").trim(); }
function compact(value: string) { return normalize(value).replace(/\s+/g, ""); }

export function findJraMatch(items: JraMatchItem[], input: { classificationCode?: string | null; archiveType: string }): JraMatchResult {
  const code = compact(input.classificationCode ?? "");
  const type = normalize(input.archiveType);
  if (code) {
    const exactCode = items.filter((item) => compact(item.classificationCode) === code);
    if (exactCode.length === 1) return { item: exactCode[0], status: MatchStatus.FOUND, confidenceScore: 1, method: "EXACT_CODE" };
    if (exactCode.length > 1) return { item: null, status: MatchStatus.AMBIGUOUS, confidenceScore: 0.5, method: "AMBIGUOUS_CODE" };
  }
  const exactType = items.filter((item) => normalize(item.archiveType) === type);
  if (exactType.length === 1) return { item: exactType[0], status: MatchStatus.FOUND, confidenceScore: 0.95, method: "EXACT_TYPE" };
  if (exactType.length > 1) return { item: null, status: MatchStatus.AMBIGUOUS, confidenceScore: 0.5, method: "AMBIGUOUS_TYPE" };
  const scored = items.map((item) => {
    const keywords = item.keywords.map(normalize).filter(Boolean);
    const hits = keywords.filter((keyword) => type.includes(keyword) || keyword.includes(type));
    return { item, score: hits.length ? Math.min(0.9, 0.55 + hits.length * 0.1) : 0, hits: hits.length };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
  if (scored.length === 0) return { item: null, status: MatchStatus.NOT_FOUND, confidenceScore: 0, method: "NOT_FOUND" };
  if (scored.length > 1 && scored[0].score === scored[1].score) return { item: null, status: MatchStatus.AMBIGUOUS, confidenceScore: scored[0].score, method: "AMBIGUOUS_KEYWORD" };
  return { item: scored[0].item, status: MatchStatus.FOUND, confidenceScore: scored[0].score, method: "KEYWORD" };
}
