"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findJraMatch = findJraMatch;
const client_1 = require("@prisma/client");
function normalize(value) { return value.toLowerCase().normalize("NFKC").replace(/[^a-z0-9]+/g, " ").trim(); }
function compact(value) { return normalize(value).replace(/\s+/g, ""); }
function findJraMatch(items, input) {
    const code = compact(input.classificationCode ?? "");
    const type = normalize(input.archiveType);
    if (code) {
        const exactCode = items.filter((item) => compact(item.classificationCode) === code);
        if (exactCode.length === 1)
            return { item: exactCode[0], status: client_1.MatchStatus.FOUND, confidenceScore: 1, method: "EXACT_CODE" };
        if (exactCode.length > 1)
            return { item: null, status: client_1.MatchStatus.AMBIGUOUS, confidenceScore: 0.5, method: "AMBIGUOUS_CODE" };
    }
    const exactType = items.filter((item) => normalize(item.archiveType) === type);
    if (exactType.length === 1)
        return { item: exactType[0], status: client_1.MatchStatus.FOUND, confidenceScore: 0.95, method: "EXACT_TYPE" };
    if (exactType.length > 1)
        return { item: null, status: client_1.MatchStatus.AMBIGUOUS, confidenceScore: 0.5, method: "AMBIGUOUS_TYPE" };
    const scored = items.map((item) => {
        const keywords = item.keywords.map(normalize).filter(Boolean);
        const hits = keywords.filter((keyword) => type.includes(keyword) || keyword.includes(type));
        return { item, score: hits.length ? Math.min(0.9, 0.55 + hits.length * 0.1) : 0, hits: hits.length };
    }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
    if (scored.length === 0)
        return { item: null, status: client_1.MatchStatus.NOT_FOUND, confidenceScore: 0, method: "NOT_FOUND" };
    if (scored.length > 1 && scored[0].score === scored[1].score)
        return { item: null, status: client_1.MatchStatus.AMBIGUOUS, confidenceScore: scored[0].score, method: "AMBIGUOUS_KEYWORD" };
    return { item: scored[0].item, status: client_1.MatchStatus.FOUND, confidenceScore: scored[0].score, method: "KEYWORD" };
}
//# sourceMappingURL=matching.js.map