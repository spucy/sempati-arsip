import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth/rbac";

export async function GET() {
  try {
    await requireAdmin();

    const requests = await prisma.passwordResetRequest.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            employeeId: true,
            fullName: true,
            isActive: true,
            unit: { select: { code: true, name: true } },
          },
        },
        resolver: {
          select: { employeeId: true, fullName: true },
        },
      },
    });

    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
