import { NextResponse } from "next/server";
import { ActivityStatus, VerificationDecision, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, requireVerifyAuthority, getArchiveUnitScopeWhere } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { emitRealtimeEvent } from "@/lib/realtime/emitter";

const decisionSchema = z.object({
  archiveId: z.string().min(1),
  decision: z.nativeEnum(VerificationDecision),
  correctionReason: z.string().trim().max(10000).optional().nullable(),
  jraCheckPassed: z.boolean(),
  retentionCheckPassed: z.boolean(),
  expectedVersion: z.coerce.number().int().min(1),
});

export async function GET() {
  try {
    const user = await requireVerifyAuthority();
    const archives = await prisma.archive.findMany({
      where: { ...getArchiveUnitScopeWhere(user), verificationStatus: { in: [VerificationStatus.DRAFT, VerificationStatus.MENUNGGU_VERIFIKASI, VerificationStatus.PERLU_PERBAIKAN] } },
      orderBy: { updatedAt: "asc" },
      take: 200,
      include: { unit: { select: { code: true, name: true } }, locations: { where: { isCurrent: true }, take: 1 }, jraMatches: { where: { isCurrent: true }, include: { jraVersion: { select: { versionNumber: true } }, jraItem: true }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 }, verifications: { orderBy: { verifiedAt: "desc" }, take: 3, include: { verifier: { select: { fullName: true, employeeId: true } } } } },
    });
    return NextResponse.json({ archives });
  } catch (error) { return handleApiError(error); }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireVerifyAuthority();
    const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data verifikasi tidak valid." }, { status: 400 });
    const data = parsed.data;
    if ((data.decision === VerificationDecision.PERLU_PERBAIKAN || data.decision === VerificationDecision.DITOLAK) && !data.correctionReason) return NextResponse.json({ error: "Alasan wajib diisi untuk Perlu Perbaikan atau Ditolak." }, { status: 400 });
    if (data.decision === VerificationDecision.DISETUJUI && (!data.jraCheckPassed || !data.retentionCheckPassed)) return NextResponse.json({ error: "Pemeriksaan JRA dan retensi harus lulus sebelum arsip disetujui." }, { status: 400 });
    const archive = await prisma.archive.findFirst({ where: { id: data.archiveId, ...getArchiveUnitScopeWhere(user) }, include: { locations: { where: { isCurrent: true }, take: 1 }, jraMatches: { where: { isCurrent: true }, take: 1 }, retentions: { where: { isCurrent: true }, take: 1 } } });
    if (!archive) return NextResponse.json({ error: "Arsip tidak ditemukan atau di luar kewenangan Anda." }, { status: 404 });
    if (archive.version !== data.expectedVersion) return NextResponse.json({ error: "Data arsip berubah oleh pengguna lain. Muat ulang antrean sebelum memproses." }, { status: 409 });
    const nextStatus = data.decision === VerificationDecision.DISETUJUI ? VerificationStatus.DISETUJUI : data.decision === VerificationDecision.PERLU_PERBAIKAN ? VerificationStatus.PERLU_PERBAIKAN : VerificationStatus.DITOLAK;
    const updated = await prisma.$transaction(async (tx) => {
      const guarded = await tx.archive.updateMany({ where: { id: archive.id, version: data.expectedVersion }, data: { verificationStatus: nextStatus, version: { increment: 1 }, updatedById: user.id } });
      if (guarded.count !== 1) throw new Error("CONCURRENT_ARCHIVE_UPDATE");
      await tx.archiveVerification.create({ data: { archiveId: archive.id, verifierId: user.id, decision: data.decision, correctionReason: data.correctionReason || null, jraCheckPassed: data.jraCheckPassed, retentionCheckPassed: data.retentionCheckPassed } });
      return tx.archive.findUnique({ where: { id: archive.id } });
    });
    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({ actorUserId: user.id, actorEmployeeId: user.employeeId, actorName: user.fullName, action: "VERIFY_ARCHIVE", module: "Verifikasi Arsip", entityType: "Archive", entityId: archive.id, beforeData: { verificationStatus: archive.verificationStatus, version: archive.version }, afterData: { verificationStatus: nextStatus, decision: data.decision, version: updated?.version }, status: ActivityStatus.SUCCESS, ipAddress });
    emitRealtimeEvent(`unit:${archive.unitId}`, "verification:changed", { archiveId: archive.id, decision: data.decision });
    emitRealtimeEvent("scope:CROSS_UNIT", "verification:changed", { archiveId: archive.id, decision: data.decision });
    return NextResponse.json({ archive: updated, message: `Arsip berhasil diproses dengan keputusan ${data.decision}.` });
  } catch (error) { return handleApiError(error); }
}

export const runtime = "nodejs";
