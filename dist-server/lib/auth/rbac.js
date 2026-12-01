"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthError = void 0;
exports.requireAuth = requireAuth;
exports.requireAdmin = requireAdmin;
exports.requireVerifyAuthority = requireVerifyAuthority;
exports.requireJraManageAuthority = requireJraManageAuthority;
exports.getArchiveUnitScopeWhere = getArchiveUnitScopeWhere;
exports.canAccessUnitData = canAccessUnitData;
exports.handleApiError = handleApiError;
const server_1 = require("next/server");
const client_1 = require("@prisma/client");
const session_1 = require("./session");
class AuthError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}
exports.AuthError = AuthError;
async function requireAuth() {
    const user = await (0, session_1.getCurrentUser)();
    if (!user) {
        throw new AuthError("Sesi Anda tidak valid atau telah berakhir. Silakan login kembali.", 401);
    }
    return user;
}
async function requireAdmin() {
    const user = await requireAuth();
    if (user.roleCode !== client_1.RoleCode.ADMIN) {
        throw new AuthError("Akses ditolak. Fitur ini khusus Administrator.", 403);
    }
    return user;
}
async function requireVerifyAuthority() {
    const user = await requireAuth();
    if (user.roleCode !== client_1.RoleCode.ADMIN && !user.canVerifyArchive) {
        throw new AuthError("Akses ditolak. Anda tidak memiliki wewenang verifikasi arsip.", 403);
    }
    return user;
}
async function requireJraManageAuthority() {
    const user = await requireAuth();
    if (user.roleCode !== client_1.RoleCode.ADMIN && !user.canManageJra) {
        throw new AuthError("Akses ditolak. Anda tidak memiliki wewenang pengelolaan Master JRA.", 403);
    }
    return user;
}
function getArchiveUnitScopeWhere(user) {
    if (user.roleCode === client_1.RoleCode.ADMIN || user.dataScope === client_1.DataScope.CROSS_UNIT) {
        return {};
    }
    return { unitId: user.unitId };
}
function canAccessUnitData(user, targetUnitId) {
    if (user.roleCode === client_1.RoleCode.ADMIN || user.dataScope === client_1.DataScope.CROSS_UNIT) {
        return true;
    }
    return user.unitId === targetUnitId;
}
function handleApiError(error) {
    if (error instanceof AuthError) {
        return server_1.NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[API Error]", error);
    return server_1.NextResponse.json({ error: "Terjadi kesalahan internal pada server." }, { status: 500 });
}
//# sourceMappingURL=rbac.js.map