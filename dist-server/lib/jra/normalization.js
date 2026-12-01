"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeSearchText = normalizeSearchText;
exports.normalizeCode = normalizeCode;
exports.parseKeywordList = parseKeywordList;
exports.parseInteger = parseInteger;
function normalizeSearchText(value) {
    return value
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .replace(/\s+/g, " ");
}
function normalizeCode(value) {
    return value.trim().toUpperCase().replace(/\s+/g, "");
}
function parseKeywordList(value) {
    if (Array.isArray(value)) {
        return value
            .map((item) => String(item).trim())
            .filter(Boolean);
    }
    return String(value ?? "")
        .split(/[;,|\n]/g)
        .map((item) => item.trim())
        .filter(Boolean);
}
function parseInteger(value, fallback = 0) {
    const parsed = Number(String(value ?? "").replace(",", "."));
    return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}
//# sourceMappingURL=normalization.js.map