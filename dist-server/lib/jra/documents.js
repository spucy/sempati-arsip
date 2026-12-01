"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_DOCUMENT_BYTES = void 0;
exports.storeJraDocument = storeJraDocument;
exports.readStoredJraDocument = readStoredJraDocument;
exports.removeStoredJraDocument = removeStoredJraDocument;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = __importDefault(require("node:path"));
const blob_1 = require("@vercel/blob");
const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
exports.MAX_DOCUMENT_BYTES = MAX_DOCUMENT_BYTES;
const ALLOWED_MIME_TYPES = new Set([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
]);
const ALLOWED_EXTENSIONS = new Set([".pdf", ".xlsx", ".xls"]);
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
function getStorageRoot() {
    return node_path_1.default.resolve(process.env.JRA_STORAGE_DIR ?? "./storage/jra-documents");
}
function validLocalStorageName(value) {
    return /^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(value);
}
function isStoredBlobUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" &&
            /^\/jra-documents\/[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(url.pathname);
    }
    catch {
        return false;
    }
}
function hasValidSignature(buffer, mimeType) {
    if (mimeType === "application/pdf")
        return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        return buffer.subarray(0, 2).toString("hex") === "504b";
    if (mimeType === "application/vnd.ms-excel")
        return buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
    return false;
}
async function storeJraDocument(file) {
    if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES)
        throw new Error("Ukuran dokumen JRA harus lebih dari 0 dan maksimal 20 MB.");
    const extension = node_path_1.default.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension) || !ALLOWED_MIME_TYPES.has(file.type))
        throw new Error("Jenis file tidak diizinkan. Unggah dokumen JRA PDF atau Excel saja.");
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidSignature(buffer, file.type))
        throw new Error("Isi file tidak sesuai dengan format dokumen yang dipilih.");
    const fileName = `${(0, node_crypto_1.randomUUID)()}${extension}`;
    if (useBlob()) {
        const blob = await (0, blob_1.put)(`jra-documents/${fileName}`, buffer, { access: "public", contentType: file.type, addRandomSuffix: false });
        return { storagePath: blob.url, checksumSha256: (0, node_crypto_1.createHash)("sha256").update(buffer).digest("hex"), fileSize: buffer.length, mimeType: file.type };
    }
    const root = getStorageRoot();
    await (0, promises_1.mkdir)(root, { recursive: true });
    await (0, promises_1.writeFile)(node_path_1.default.join(root, fileName), buffer, { flag: "wx", mode: 0o600 });
    return { storagePath: fileName, checksumSha256: (0, node_crypto_1.createHash)("sha256").update(buffer).digest("hex"), fileSize: buffer.length, mimeType: file.type };
}
async function readStoredJraDocument(storagePath) {
    if (isStoredBlobUrl(storagePath)) {
        const response = await fetch(storagePath);
        if (!response.ok)
            throw new Error("Dokumen JRA tidak ditemukan.");
        return Buffer.from(await response.arrayBuffer());
    }
    if (!validLocalStorageName(storagePath))
        throw new Error("Path dokumen JRA tidak valid.");
    const root = getStorageRoot();
    const resolved = node_path_1.default.resolve(root, storagePath);
    if (node_path_1.default.dirname(resolved) !== root)
        throw new Error("Path dokumen JRA di luar direktori penyimpanan yang diizinkan.");
    return (0, promises_1.readFile)(resolved);
}
async function removeStoredJraDocument(storagePath) {
    try {
        if (isStoredBlobUrl(storagePath)) {
            if (useBlob())
                await (0, blob_1.del)(storagePath);
            return;
        }
        if (!validLocalStorageName(storagePath))
            return;
        const root = getStorageRoot();
        const resolved = node_path_1.default.resolve(root, storagePath);
        if (node_path_1.default.dirname(resolved) === root)
            await (0, promises_1.unlink)(resolved);
    }
    catch {
        // Best effort; database remains authoritative.
    }
}
//# sourceMappingURL=documents.js.map