"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkLoginLockout = checkLoginLockout;
exports.recordFailedLoginAttempt = recordFailedLoginAttempt;
exports.clearLoginAttempts = clearLoginAttempts;
const prisma_1 = require("../db/prisma");
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5);
const LOCKOUT_MINUTES = Number(process.env.LOGIN_LOCKOUT_MINUTES ?? 5);
async function checkLoginLockout(employeeId, ipAddress) {
    const normalizedId = employeeId.trim().toUpperCase();
    const attempt = await prisma_1.prisma.loginAttempt.findUnique({
        where: {
            employeeId_ipAddress: {
                employeeId: normalizedId,
                ipAddress,
            },
        },
    });
    if (!attempt || !attempt.lockedUntil) {
        return {
            isLocked: false,
            remainingSeconds: 0,
            failedCount: attempt?.failedCount ?? 0,
            maxAttempts: MAX_ATTEMPTS,
        };
    }
    const now = Date.now();
    const lockedUntilMs = attempt.lockedUntil.getTime();
    if (lockedUntilMs > now) {
        return {
            isLocked: true,
            remainingSeconds: Math.ceil((lockedUntilMs - now) / 1000),
            failedCount: attempt.failedCount,
            maxAttempts: MAX_ATTEMPTS,
        };
    }
    await prisma_1.prisma.loginAttempt.update({
        where: { id: attempt.id },
        data: { failedCount: 0, lockedUntil: null },
    });
    return {
        isLocked: false,
        remainingSeconds: 0,
        failedCount: 0,
        maxAttempts: MAX_ATTEMPTS,
    };
}
async function recordFailedLoginAttempt(employeeId, ipAddress) {
    const normalizedId = employeeId.trim().toUpperCase();
    const existing = await prisma_1.prisma.loginAttempt.findUnique({
        where: {
            employeeId_ipAddress: {
                employeeId: normalizedId,
                ipAddress,
            },
        },
    });
    const nextCount = (existing?.failedCount ?? 0) + 1;
    const shouldLock = nextCount >= MAX_ATTEMPTS;
    const lockedUntil = shouldLock
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
        : null;
    await prisma_1.prisma.loginAttempt.upsert({
        where: {
            employeeId_ipAddress: {
                employeeId: normalizedId,
                ipAddress,
            },
        },
        create: {
            employeeId: normalizedId,
            ipAddress,
            failedCount: nextCount,
            lockedUntil,
            lastFailedAt: new Date(),
        },
        update: {
            failedCount: nextCount,
            lockedUntil,
            lastFailedAt: new Date(),
        },
    });
    return {
        isLocked: shouldLock,
        remainingSeconds: shouldLock ? LOCKOUT_MINUTES * 60 : 0,
        failedCount: nextCount,
        maxAttempts: MAX_ATTEMPTS,
    };
}
async function clearLoginAttempts(employeeId, ipAddress) {
    const normalizedId = employeeId.trim().toUpperCase();
    await prisma_1.prisma.loginAttempt.deleteMany({
        where: {
            employeeId: normalizedId,
            ipAddress,
        },
    });
}
//# sourceMappingURL=rate-limit.js.map