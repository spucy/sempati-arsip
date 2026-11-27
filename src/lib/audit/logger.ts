import { ActivityStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

interface RecordActivityInput {
  actorUserId?: string | null;
  actorEmployeeId: string;
  actorName: string;
  action: string;
  module: string;
  entityType?: string | null;
  entityId?: string | null;
  beforeData?: Prisma.InputJsonValue | null;
  afterData?: Prisma.InputJsonValue | null;
  status?: ActivityStatus;
  ipAddress?: string | null;
}

export async function recordActivityLog(input: RecordActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorEmployeeId: input.actorEmployeeId,
        actorName: input.actorName,
        action: input.action,
        module: input.module,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        beforeData: input.beforeData === null ? Prisma.JsonNull : input.beforeData,
        afterData: input.afterData === null ? Prisma.JsonNull : input.afterData,
        status: input.status ?? ActivityStatus.SUCCESS,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (error) {
    console.error("[ActivityLog] Gagal mencatat aktivitas:", error);
  }
}
