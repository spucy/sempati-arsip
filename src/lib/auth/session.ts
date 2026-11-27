import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { getSessionSecret } from "@/lib/auth/config";
import { DataScope, RoleCode } from "@prisma/client";

export const SESSION_COOKIE_NAME = "sempati_session";
const DEFAULT_SESSION_MINUTES = 480; // 8 jam

export interface AuthenticatedUser {
  id: string;
  employeeId: string;
  fullName: string;
  isDefaultPassword: boolean;
  unitId: string;
  unitCode: string;
  unitName: string;
  roleCode: RoleCode;
  roleName: string;
  dataScope: DataScope;
  canVerifyArchive: boolean;
  canManageJra: boolean;
  isActive: boolean;
  sessionId: string;
}

export function hashSessionToken(token: string): string {
  const secret = getSessionSecret();
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

export function getClientIpFromHeaders(headerList: Headers): string {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerList.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

export async function createUserSession(
  userId: string,
  ipAddress: string,
  userAgent: string | null,
  sessionMinutes = DEFAULT_SESSION_MINUTES
): Promise<{ token: string; expiresAt: Date; sessionId: string }> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + sessionMinutes * 60 * 1000);

  const session = await prisma.session.create({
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

export async function setSessionCookie(
  token: string,
  expiresAt: Date,
  isHttpsRequest = false
): Promise<void> {
  const cookieStore = await cookies();
  const forceSecure = process.env.COOKIE_SECURE === "true";
  const secure = forceSecure || isHttpsRequest || process.env.NODE_ENV === "production";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const session = await prisma.session.findUnique({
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
  const roleCode = primaryRole?.code ?? RoleCode.ARSIPARIS;
  const roleName = primaryRole?.name ?? "Arsiparis / Pegawai";

  // Update lastSeenAt secara ringan jika sudah > 60 detik
  if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
    prisma.session
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => {});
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
    dataScope:
      roleCode === RoleCode.ADMIN
        ? DataScope.CROSS_UNIT
        : session.user.dataScope,
    canVerifyArchive:
      roleCode === RoleCode.ADMIN ? true : session.user.canVerifyArchive,
    canManageJra:
      roleCode === RoleCode.ADMIN ? true : session.user.canManageJra,
    isActive: session.user.isActive,
    sessionId: session.id,
  };
}

export async function getRequestMetadata(): Promise<{
  ipAddress: string;
  userAgent: string | null;
  isHttps: boolean;
}> {
  const headerList = await headers();
  const proto = headerList.get("x-forwarded-proto") ?? "";
  return {
    ipAddress: getClientIpFromHeaders(headerList),
    userAgent: headerList.get("user-agent"),
    isHttps: proto === "https",
  };
}
