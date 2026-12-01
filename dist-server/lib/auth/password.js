"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_USER_PASSWORD = void 0;
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const node_crypto_1 = require("node:crypto");
const node_util_1 = require("node:util");
const scryptAsync = (0, node_util_1.promisify)(node_crypto_1.scrypt);
exports.DEFAULT_USER_PASSWORD = "12345";
const SALT_BYTES = 16;
const KEY_LEN = 64;
async function hashPassword(plainPassword) {
    const salt = (0, node_crypto_1.randomBytes)(SALT_BYTES).toString("hex");
    const derived = (await scryptAsync(plainPassword, salt, KEY_LEN));
    return `scrypt$${salt}$${derived.toString("hex")}`;
}
async function verifyPassword(plainPassword, storedHash) {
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
        const derived = (await scryptAsync(plainPassword, salt, KEY_LEN));
        if (expected.length !== derived.length) {
            return false;
        }
        return (0, node_crypto_1.timingSafeEqual)(expected, derived);
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=password.js.map