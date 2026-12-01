import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await requireAuth();
    const { id } = await context.params;

    if (id === "all") {
      await prisma.notification.updateMany({
        where: { userId: authUser.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ message: "Semua notifikasi ditandai telah dibaca." });
    }

    const notif = await prisma.notification.findUnique({ where: { id } });
    if (!notif || notif.userId !== authUser.id) {
      return NextResponse.json(
        { error: "Notifikasi tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return NextResponse.json({ message: "Notifikasi ditandai telah dibaca." });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
