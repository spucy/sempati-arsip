import { NextResponse } from "next/server";
import { ActivityStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireAuth } from "@/lib/auth/rbac";

export async function GET(request: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const moduleFilter = searchParams.get("module")?.trim() ?? "";
    const status = searchParams.get("status") as ActivityStatus | null;
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? "25") || 25));
    const where = {
      ...(user.roleCode === "ADMIN" ? {} : { actorUserId: user.id }),
      ...(moduleFilter ? { module: { contains: moduleFilter, mode: "insensitive" as const } } : {}),
      ...(status && Object.values(ActivityStatus).includes(status) ? { status } : {}),
      ...(q ? { OR: [{ actorName: { contains: q, mode: "insensitive" as const } }, { actorEmployeeId: { contains: q, mode: "insensitive" as const } }, { action: { contains: q, mode: "insensitive" as const } }, { entityId: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
    const [logs, total, modules] = await prisma.$transaction([
      prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({ where: user.roleCode === "ADMIN" ? {} : { actorUserId: user.id }, distinct: ["module"], select: { module: true }, orderBy: { module: "asc" } }),
    ]);
    return NextResponse.json({ logs, total, page, pageSize, totalPages: Math.ceil(total / pageSize), modules: modules.map((item) => item.module) });
  } catch (error) { return handleApiError(error); }
}

export const runtime = "nodejs";
