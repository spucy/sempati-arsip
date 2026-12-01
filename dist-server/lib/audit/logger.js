"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordActivityLog = recordActivityLog;
const client_1 = require("@prisma/client");
const prisma_1 = require("../db/prisma");
async function recordActivityLog(input) {
    try {
        await prisma_1.prisma.activityLog.create({
            data: {
                actorUserId: input.actorUserId ?? null,
                actorEmployeeId: input.actorEmployeeId,
                actorName: input.actorName,
                action: input.action,
                module: input.module,
                entityType: input.entityType ?? null,
                entityId: input.entityId ?? null,
                beforeData: input.beforeData === null ? client_1.Prisma.JsonNull : input.beforeData,
                afterData: input.afterData === null ? client_1.Prisma.JsonNull : input.afterData,
                status: input.status ?? client_1.ActivityStatus.SUCCESS,
                ipAddress: input.ipAddress ?? null,
            },
        });
    }
    catch (error) {
        console.error("[ActivityLog] Gagal mencatat aktivitas:", error);
    }
}
//# sourceMappingURL=logger.js.map