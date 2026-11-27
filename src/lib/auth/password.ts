import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export const DEFAULT_USER_PASSWORD = "12345";
const SALT_BYTES = 16;
const KEY_LEN = 64;

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  const derived = (await scryptAsync(plainPassword, salt, KEY_LEN)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }

  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) {
    return false;
  }

  try {
    const expected = Buffer.from(hashHex, "hex");
    const derived = (await scryptAsync(plainPassword, salt, KEY_LEN)) as Buffer;
    if (expected.length !== derived.length) {
      return false;
    }
    return timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}
