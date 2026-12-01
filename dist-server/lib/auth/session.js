"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SESSION_COOKIE_NAME = void 0;
exports.hashSessionToken = hashSessionToken;
exports.getClientIpFromHeaders = getClientIpFromHeaders;
exports.createUserSession = createUserSession;
exports.setSessionCookie = setSessionCookie;
exports.clearSessionCookie = clearSessionCookie;
exports.getCurrentUser = getCurrentUser;
exports.getRequestMetadata = getRequestMetadata;
const node_crypto_1 = require("node:crypto");
const headers_1 = require("next/headers");
const prisma_1 = require("../db/prisma");
const config_1 = require("./config");
const client_1 = require("@prisma/client");
exports.SESSION_COOKIE_NAME = "sempati_session";
const DEFAULT_SESSION_MINUTES = 480; // 8 jam
function hashSessionToken(token) {
    const secret = (0, config_1.getSessionSecret)();
    return (0, node_crypto_1.createHash)("sha256").update(`${secret}:${token}`).digest("hex");
}
function getClientIpFromHeaders(headerList) {
    const forwarded = headerList.get("x-forwarded-for");
    if (forwarded) {
        const first = forwarded.split(",")[0]?.trim();
        if (first)
            return first;
    }
    const realIp = headerList.get("x-real-ip")?.trim();
    return realIp || "127.0.0.1";
}
async function createUserSession(userId, ipAddress, userAgent, sessionMinutes = DEFAULT_SESSION_MINUTES) {
    const token = (0, node_crypto_1.randomBytes)(32).toString("hex");
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + sessionMinutes * 60 * 1000);
    const session = await prisma_1.prisma.session.create({
        data: {
            tokenHash,
            userId,
            ipAddress,
            userAgent: userAgent?.slice(0, 500) ?? null,
            expiresAt,
        },
    });
    return { token, expiresAt, sessionId: session.id };
}
async function setSessionCookie(token, expiresAt, isHttpsRequest = false) {
    const cookieStore = await (0, headers_1.cookies)();
    const forceSecure = process.env.COOKIE_SECURE === "true";
    const secure = forceSecure || isHttpsRequest || process.env.NODE_ENV === "production";
    cookieStore.set(exports.SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        expires: expiresAt,
        secure,
    });
}
async function clearSessionCookie() {
    const cookieStore = await (0, headers_1.cookies)();
    cookieStore.delete(exports.SESSION_COOKIE_NAME);
}
async function getCurrentUser() {
    const cookieStore = await (0, headers_1.cookies)();
    const token = cookieStore.get(exports.SESSION_COOKIE_NAME)?.value;
    if (!token)
        return null;
    const tokenHash = hashSessionToken(token);
    const session = await prisma_1.prisma.session.findUnique({
        where: { tokenHash },
        include: {
            user: {
                include: {
                    unit: true,
                    userRoles: {
                        include: {
                            role: true,
                        },
                    },
                },
            },
        },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
        return null;
    }
    if (!session.user.isActive || !session.user.unit.isActive) {
        return null;
    }
    const primaryRole = session.user.userRoles[0]?.role;
    const roleCode = primaryRole?.code ?? client_1.RoleCode.ARSIPARIS;
    const roleName = primaryRole?.name ?? "Arsiparis / Pegawai";
    // Update lastSeenAt secara ringan jika sudah > 60 detik
    if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
        prisma_1.prisma.session
            .update({
            where: { id: session.id },
            data: { lastSeenAt: new Date() },
        })
            .catch(() => { });
    }
    return {
        id: session.user.id,
        employeeId: session.user.employeeId,
        fullName: session.user.fullName,
        isDefaultPassword: session.user.isDefaultPassword,
        unitId: session.user.unitId,
        unitCode: session.user.unit.code,
        unitName: session.user.unit.name,
        roleCode,
        roleName,
        dataScope: roleCode === client_1.RoleCode.ADMIN
            ? client_1.DataScope.CROSS_UNIT
            : session.user.dataScope,
        canVerifyArchive: roleCode === client_1.RoleCode.ADMIN ? true : session.user.canVerifyArchive,
        canManageJra: roleCode === client_1.RoleCode.ADMIN ? true : session.user.canManageJra,
        isActive: session.user.isActive,
        sessionId: session.id,
    };
}
async function getRequestMetadata() {
    const headerList = await (0, headers_1.headers)();
    const proto = headerList.get("x-forwarded-proto") ?? "";
    return {
        ipAddress: getClientIpFromHeaders(headerList),
        userAgent: headerList.get("user-agent"),
        isHttps: proto === "https",
    };
}
//# sourceMappingURL=session.js.map