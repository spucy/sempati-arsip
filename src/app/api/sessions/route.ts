import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const authUser = await requireAuth();
    const sessions = await prisma.session.findMany({
      where: {
        userId: authUser.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastSeenAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        lastSeenAt: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return NextResponse.json({
      sessions: sessions.map((s) => ({
        ...s,
        isCurrent: s.id === authUser.sessionId,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
