import { prisma } from "@/lib/db/prisma";

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5);
const LOCKOUT_MINUTES = Number(process.env.LOGIN_LOCKOUT_MINUTES ?? 5);

export interface RateLimitStatus {
  isLocked: boolean;
  remainingSeconds: number;
  failedCount: number;
  maxAttempts: number;
}

export async function checkLoginLockout(
  employeeId: string,
  ipAddress: string
): Promise<RateLimitStatus> {
  const normalizedId = employeeId.trim().toUpperCase();
  const attempt = await prisma.loginAttempt.findUnique({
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

  await prisma.loginAttempt.update({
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

export async function recordFailedLoginAttempt(
  employeeId: string,
  ipAddress: string
): Promise<RateLimitStatus> {
  const normalizedId = employeeId.trim().toUpperCase();
  const existing = await prisma.loginAttempt.findUnique({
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

  await prisma.loginAttempt.upsert({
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

export async function clearLoginAttempts(
  employeeId: string,
  ipAddress: string
): Promise<void> {
  const normalizedId = employeeId.trim().toUpperCase();
  await prisma.loginAttempt.deleteMany({
    where: {
      employeeId: normalizedId,
      ipAddress,
    },
  });
}
