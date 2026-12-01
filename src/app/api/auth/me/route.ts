import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";

export async function GET() {
  try {
    const user = await requireAuth();
    const unreadNotifications = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });

    return NextResponse.json({
      user,
      unreadNotifications,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
