import { NextResponse } from "next/server";
import { DataScope, RoleCode } from "@prisma/client";
import { AuthenticatedUser, getCurrentUser } from "@/lib/auth/session";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Sesi Anda tidak valid atau telah berakhir. Silakan login kembali.", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (user.roleCode !== RoleCode.ADMIN) {
    throw new AuthError("Akses ditolak. Fitur ini khusus Administrator.", 403);
  }
  return user;
}

export async function requireVerifyAuthority(): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (user.roleCode !== RoleCode.ADMIN && !user.canVerifyArchive) {
    throw new AuthError("Akses ditolak. Anda tidak memiliki wewenang verifikasi arsip.", 403);
  }
  return user;
}

export async function requireJraManageAuthority(): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (user.roleCode !== RoleCode.ADMIN && !user.canManageJra) {
    throw new AuthError("Akses ditolak. Anda tidak memiliki wewenang pengelolaan Master JRA.", 403);
  }
  return user;
}

export function getArchiveUnitScopeWhere(user: AuthenticatedUser): { unitId?: string } {
  if (user.roleCode === RoleCode.ADMIN || user.dataScope === DataScope.CROSS_UNIT) {
    return {};
  }
  return { unitId: user.unitId };
}

export function canAccessUnitData(user: AuthenticatedUser, targetUnitId: string): boolean {
  if (user.roleCode === RoleCode.ADMIN || user.dataScope === DataScope.CROSS_UNIT) {
    return true;
  }
  return user.unitId === targetUnitId;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("[API Error]", error);
  return NextResponse.json(
    { error: "Terjadi kesalahan internal pada server." },
    { status: 500 }
  );
}
