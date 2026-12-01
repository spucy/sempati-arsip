import { NextResponse } from "next/server";
import { ActivityStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  clearSessionCookie,
  getCurrentUser,
  getRequestMetadata,
} from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";

export async function POST() {
  try {
    const user = await getCurrentUser();
    const { ipAddress } = await getRequestMetadata();

    if (user) {
      await prisma.session.update({
        where: { id: user.sessionId },
        data: { revokedAt: new Date() },
      });

      await recordActivityLog({
        actorUserId: user.id,
        actorEmployeeId: user.employeeId,
        actorName: user.fullName,
        action: "LOGOUT",
        module: "Autentikasi",
        entityType: "Session",
        entityId: user.sessionId,
        status: ActivityStatus.SUCCESS,
        ipAddress,
      });
    }

    await clearSessionCookie();
    return NextResponse.json({ message: "Logout berhasil." });
  } catch (error) {
    console.error("[Logout Error]", error);
    await clearSessionCookie();
    return NextResponse.json({ message: "Sesi ditutup." });
  }
}

export const runtime = "nodejs";
