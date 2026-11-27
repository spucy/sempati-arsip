import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

export interface StoredJraDocument {
  storagePath: string;
  checksumSha256: string;
  fileSize: number;
  mimeType: string;
}

function getStorageRoot(): string {
  return path.resolve(process.env.JRA_STORAGE_DIR ?? "./storage/jra-documents");
}

function hasValidSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return buffer.subarray(0, 2).toString("hex") === "504b";
  }
  // Legacy .xls format OLE Compound File header.
  if (mimeType === "application/vnd.ms-excel") {
    return buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
  }
  return false;
}

export async function storeJraDocument(
  file: File
): Promise<StoredJraDocument> {
  if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("Ukuran dokumen JRA harus lebih dari 0 dan maksimal 20 MB.");
  }

  const extension = path.extname(file.name).toLowerCase();
  const allowedExtensions = new Set([".pdf", ".xlsx", ".xls"]);
  if (!allowedExtensions.has(extension) || !ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Jenis file tidak diizinkan. Unggah dokumen JRA PDF atau Excel saja.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidSignature(buffer, file.type)) {
    throw new Error("Isi file tidak sesuai dengan format dokumen yang dipilih.");
  }

  const safeExtension = extension;
  const fileName = `${randomUUID()}${safeExtension}`;
  const root = getStorageRoot();
  const absolutePath = path.join(root, fileName);
  await mkdir(root, { recursive: true });
  await writeFile(absolutePath, buffer, { flag: "wx", mode: 0o600 });

  return {
    storagePath: fileName,
    checksumSha256: createHash("sha256").update(buffer).digest("hex"),
    fileSize: buffer.length,
    mimeType: file.type,
  };
}

export async function readStoredJraDocument(storagePath: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(storagePath)) {
    throw new Error("Path dokumen JRA tidak valid.");
  }
  const root = getStorageRoot();
  const resolved = path.resolve(root, storagePath);
  if (path.dirname(resolved) !== root) {
    throw new Error("Path dokumen JRA di luar direktori penyimpanan yang diizinkan.");
  }
  return readFile(resolved);
}

export async function removeStoredJraDocument(storagePath: string): Promise<void> {
  if (!/^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(storagePath)) return;
  const root = getStorageRoot();
  const resolved = path.resolve(root, storagePath);
  if (path.dirname(resolved) !== root) return;
  try {
    await unlink(resolved);
  } catch {
    // Penghapusan bersifat best-effort, audit/database tetap menjadi acuan.
  }
}

export { MAX_DOCUMENT_BYTES };
