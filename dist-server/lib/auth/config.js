"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSessionSecret = getSessionSecret;
const MIN_SESSION_SECRET_LENGTH = 64;
function getSessionSecret() {
    const secret = process.env.SESSION_SECRET?.trim();
    if (!secret || secret.length < MIN_SESSION_SECRET_LENGTH) {
        throw new Error(`SESSION_SECRET must be configured with at least ${MIN_SESSION_SECRET_LENGTH} characters.`);
    }
    return secret;
}
//# sourceMappingURL=config.js.map