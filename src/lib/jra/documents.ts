import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);
const ALLOWED_EXTENSIONS = new Set([".pdf", ".xlsx", ".xls"]);

export interface StoredJraDocument {
  storagePath: string;
  checksumSha256: string;
  fileSize: number;
  mimeType: string;
}

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
function getStorageRoot(): string {
  return path.resolve(process.env.JRA_STORAGE_DIR ?? "./storage/jra-documents");
}
function validLocalStorageName(value: string): boolean {
  return /^[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(value);
}
function isStoredBlobUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      /^\/jra-documents\/[0-9a-f-]{36}\.(pdf|xlsx|xls)$/i.test(url.pathname);
  } catch {
    return false;
  }
}
function hasValidSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === "application/pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") return buffer.subarray(0, 2).toString("hex") === "504b";
  if (mimeType === "application/vnd.ms-excel") return buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
  return false;
}

export async function storeJraDocument(file: File): Promise<StoredJraDocument> {
  if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) throw new Error("Ukuran dokumen JRA harus lebih dari 0 dan maksimal 20 MB.");
  const extension = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension) || !ALLOWED_MIME_TYPES.has(file.type)) throw new Error("Jenis file tidak diizinkan. Unggah dokumen JRA PDF atau Excel saja.");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidSignature(buffer, file.type)) throw new Error("Isi file tidak sesuai dengan format dokumen yang dipilih.");
  const fileName = `${randomUUID()}${extension}`;
  if (useBlob()) {
    const blob = await put(`jra-documents/${fileName}`, buffer, { access: "public", contentType: file.type, addRandomSuffix: false });
    return { storagePath: blob.url, checksumSha256: createHash("sha256").update(buffer).digest("hex"), fileSize: buffer.length, mimeType: file.type };
  }
  const root = getStorageRoot();
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, fileName), buffer, { flag: "wx", mode: 0o600 });
  return { storagePath: fileName, checksumSha256: createHash("sha256").update(buffer).digest("hex"), fileSize: buffer.length, mimeType: file.type };
}

export async function readStoredJraDocument(storagePath: string): Promise<Buffer> {
  if (isStoredBlobUrl(storagePath)) {
    const response = await fetch(storagePath);
    if (!response.ok) throw new Error("Dokumen JRA tidak ditemukan.");
    return Buffer.from(await response.arrayBuffer());
  }
  if (!validLocalStorageName(storagePath)) throw new Error("Path dokumen JRA tidak valid.");
  const root = getStorageRoot();
  const resolved = path.resolve(root, storagePath);
  if (path.dirname(resolved) !== root) throw new Error("Path dokumen JRA di luar direktori penyimpanan yang diizinkan.");
  return readFile(resolved);
}

export async function removeStoredJraDocument(storagePath: string): Promise<void> {
  try {
    if (isStoredBlobUrl(storagePath)) {
      if (useBlob()) await del(storagePath);
      return;
    }
    if (!validLocalStorageName(storagePath)) return;
    const root = getStorageRoot();
    const resolved = path.resolve(root, storagePath);
    if (path.dirname(resolved) === root) await unlink(resolved);
  } catch {
    // Best effort; database remains authoritative.
  }
}

export { MAX_DOCUMENT_BYTES };
