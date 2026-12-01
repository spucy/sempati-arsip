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
const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
exports.MAX_DOCUMENT_BYTES = MAX_DOCUMENT_BYTES;
const ALLOWED_MIME_TYPES = new Set([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
]);
function getStorageRoot() {
    return node_path_1.default.resolve(process.env.JRA_STORAGE_DIR ?? "./storage/jra-documents");
}
function hasValidSignature(buffer, mimeType) {
    if (mimeType === "application/pdf") {
        return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    }
    if (mimeType ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
        return buffer.subarray(0, 2).toString("hex") === "504b";
    }
    // Legacy .xls format OLE Compound File header.
    if (mimeType === "application/vnd.ms-excel") {
        return buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
    }
    return false;
}
async function storeJraDocument(file) {
    if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) {
        throw new Error("Ukuran dokumen JRA harus lebih dari 0 dan maksimal 20 MB.");
    }
    const extension = node_path_1.default.extname(file.name).toLowerCase();
    const allowedExtensions = new Set([".pdf", ".xlsx", ".xls"]);
    if (!allowedExtensions.has(extension) || !ALLOWED_MIME_TYPES.has(file.type)) {
        throw new Error("Jenis file tidak diizinkan. Unggah dokumen JRA PDF atau Excel saja.");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidSignature(buffer, file.type)) {
        throw new Error("Isi file tidak sesuai dengan format dokumen yang dipilih.");
    }
    const safeExtension = extension;
    const fileName = `${(0, node_crypto_1.randomUUID)()}${safeExtension}`;
    const root = getStorageRoot();
    const absolutePath = node_path_1.default.join(root, fileName);
    await (0, promises_1.mkdir)(root, { recursive: true });
    await (0, promises_1.writeFile)(absolutePath, buffer, { flag: "wx", mode: 0o600 });
    return {
        storagePath: fileName,
        checksumSha256: (0, node_crypto_1.createHash)("sha256").update(buffer).digest("hex"),
        fileSize: buffer.length,
        mimeType: file.type,
    };
}
async function readStoredJraDocument(storagePath) {
    if (!/^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(storagePath)) {
        throw new Error("Path dokumen JRA tidak valid.");
    }
    const root = getStorageRoot();
    const resolved = node_path_1.default.resolve(root, storagePath);
    if (node_path_1.default.dirname(resolved) !== root) {
        throw new Error("Path dokumen JRA di luar direktori penyimpanan yang diizinkan.");
    }
    return (0, promises_1.readFile)(resolved);
}
async function removeStoredJraDocument(storagePath) {
    if (!/^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(storagePath))
        return;
    const root = getStorageRoot();
    const resolved = node_path_1.default.resolve(root, storagePath);
    if (node_path_1.default.dirname(resolved) !== root)
        return;
    try {
        await (0, promises_1.unlink)(resolved);
    }
    catch {
        // Penghapusan bersifat best-effort, audit/database tetap menjadi acuan.
    }
}
//# sourceMappingURL=documents.js.map