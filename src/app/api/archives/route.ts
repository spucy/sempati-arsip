import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ActivityStatus,
  DevelopmentLevel,
  RetentionBasis,
  RetentionStatus,
  VerificationStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getArchiveUnitScopeWhere, handleApiError, requireAuth } from "@/lib/auth/rbac";
import { getRequestMetadata } from "@/lib/auth/session";
import { recordActivityLog } from "@/lib/audit/logger";
import { emitRealtimeEvent } from "@/lib/realtime/emitter";
import { findJraMatch } from "@/lib/jra/matching";

const archiveSchema = z.object({
  unitId: z.string().min(1),
  fileNumber: z.string().trim().min(1).max(100),
  archiveTypeInput: z.string().trim().min(2).max(255),
  classificationCode: z.string().trim().max(64).optional().nullable(),
  informationSummary: z.string().trim().min(2),
  year: z.coerce.number().int().min(1900).max(2200),
  archiveDate: z.string().date(),
  completionDate: z.string().date().optional().nullable(),
  contractEndDate: z.string().date().optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(100000),
  quantityUnit: z.string().trim().min(1).max(50),
  developmentLevel: z.nativeEnum(DevelopmentLevel),
  notes: z.string().trim().max(10000).optional().nullable(),
  location: z.object({
    building: z.string().trim().min(1).max(120),
    room: z.string().trim().min(1).max(120),
    rackOrCabinet: z.string().trim().min(1).max(120),
    boxNumber: z.string().trim().min(1).max(80),
    folderNumber: z.string().trim().min(1).max(80),
    locationNotes: z.string().trim().max(5000).optional().nullable(),
  }),
});

function addYears(date: Date, years: number) {
  const result = new Date(date);
  result.setUTCFullYear(result.getUTCFullYear() + years);
  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function getBasisStartDate(archiveDate: Date, basis: RetentionBasis, completionDate: Date | null, contractEndDate: Date | null) {
  if (basis === RetentionBasis.AKHIR_TAHUN) return new Date(Date.UTC(archiveDate.getUTCFullYear(), 11, 31));
  if (basis === RetentionBasis.SELESAI_KEGIATAN) return completionDate;
  if (basis === RetentionBasis.BERAKHIR_PERJANJIAN) return contractEndDate;
  return archiveDate;
}

function calculateStatus(now: Date, activeEnd: Date, inactiveEnd: Date): RetentionStatus {
  const warningDays = 90;
  const warning = addDays(now, warningDays);
  if (now < activeEnd) return warning >= activeEnd ? RetentionStatus.MENDEKATI_AKHIR_AKTIF : RetentionStatus.AKTIF;
  if (now < inactiveEnd) return warning >= inactiveEnd ? RetentionStatus.MENDEKATI_AKHIR_INAKTIF : RetentionStatus.INAKTIF;
  return RetentionStatus.MELEWATI_RETENSI;
}

function archiveUid() {
  return `ARC-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function GET(request: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("verificationStatus") as VerificationStatus | null;
    const where = {
      ...getArchiveUnitScopeWhere(user),
      ...(status && Object.values(VerificationStatus).includes(status) ? { verificationStatus: status } : {}),
      ...(q ? { OR: [{ archiveUid: { contains: q, mode: "insensitive" as const } }, { fileNumber: { contains: q, mode: "insensitive" as const } }, { archiveTypeInput: { contains: q, mode: "insensitive" as const } }, { classificationCode: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
    const archives = await prisma.archive.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 200,
      include: {
        unit: { select: { id: true, code: true, name: true } },
        locations: { where: { isCurrent: true }, take: 1 },
        jraMatches: { where: { isCurrent: true }, include: { jraVersion: { select: { versionNumber: true } }, jraItem: true }, take: 1 },
        retentions: { where: { isCurrent: true }, take: 1 },
      },
    });
    return NextResponse.json({ archives });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const parsed = archiveSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data arsip tidak valid." }, { status: 400 });
    const data = parsed.data;
    if (!user || (user.roleCode !== "ADMIN" && user.dataScope === "OWN_UNIT" && user.unitId !== data.unitId)) return NextResponse.json({ error: "Anda hanya dapat mencatat arsip pada unit yang menjadi kewenangan Anda." }, { status: 403 });
    const unit = await prisma.organizationalUnit.findUnique({ where: { id: data.unitId } });
    if (!unit || !unit.isActive) return NextResponse.json({ error: "Unit pengolah tidak ditemukan atau tidak aktif." }, { status: 400 });

    const activeVersion = await prisma.jraVersion.findFirst({ where: { status: "ACTIVE" }, include: { items: true } });
    if (!activeVersion) return NextResponse.json({ error: "Belum ada versi JRA ACTIVE. Arsip belum dapat diidentifikasi." }, { status: 409 });
    const normalizedCode = data.classificationCode?.toUpperCase().replace(/\s+/g, "") || null;
    const matching = findJraMatch(activeVersion.items, { classificationCode: normalizedCode, archiveType: data.archiveTypeInput });
    const match = matching.item;
    const matchStatus = matching.status;
    const now = new Date();
    const archiveDate = new Date(`${data.archiveDate}T00:00:00.000Z`);
    const completionDate = data.completionDate ? new Date(`${data.completionDate}T00:00:00.000Z`) : null;
    const contractEndDate = data.contractEndDate ? new Date(`${data.contractEndDate}T00:00:00.000Z`) : null;

    const result = await prisma.$transaction(async (tx) => {
      const archive = await tx.archive.create({ data: { archiveUid: archiveUid(), unitId: data.unitId, fileNumber: data.fileNumber, archiveTypeInput: data.archiveTypeInput, classificationCode: normalizedCode, informationSummary: data.informationSummary, year: data.year, archiveDate, completionDate, contractEndDate, quantity: data.quantity, quantityUnit: data.quantityUnit, developmentLevel: data.developmentLevel, notes: data.notes || null, verificationStatus: VerificationStatus.DRAFT, createdById: user.id, updatedById: user.id } });
      await tx.archiveLocation.create({ data: { archiveId: archive.id, ...data.location, locationNotes: data.location.locationNotes || null } });
      const jraMatch = await tx.archiveJraMatch.create({ data: { archiveId: archive.id, jraVersionId: activeVersion.id, jraItemId: match?.id ?? null, matchStatus, confidenceScore: matching.confidenceScore, matchMethod: matching.method, matchedById: user.id } });
      if (match) {
        const basisStartDate = getBasisStartDate(archiveDate, match.retentionBasis, completionDate, contractEndDate);
        if (!basisStartDate) return archive;
        const activeEndDate = addYears(basisStartDate, match.activeYears);
        const inactiveStartDate = activeEndDate;
        const inactiveEndDate = addYears(inactiveStartDate, match.inactiveYears);
        await tx.archiveRetentionCalculation.create({ data: { archiveId: archive.id, jraMatchId: jraMatch.id, retentionBasis: match.retentionBasis, basisStartDate, activeYears: match.activeYears, inactiveYears: match.inactiveYears, activeEndDate, inactiveStartDate, inactiveEndDate, retentionStatus: calculateStatus(now, activeEndDate, inactiveEndDate), recommendedAction: match.finalDisposition } });
      }
      return archive;
    });
    const { ipAddress } = await getRequestMetadata();
    await recordActivityLog({ actorUserId: user.id, actorEmployeeId: user.employeeId, actorName: user.fullName, action: "CREATE_ARCHIVE", module: "Data Arsip", entityType: "Archive", entityId: result.id, afterData: { archiveUid: result.archiveUid, unitId: result.unitId, matchStatus }, status: ActivityStatus.SUCCESS, ipAddress });
    emitRealtimeEvent(`unit:${result.unitId}`, "archive:changed", { archiveId: result.id, action: "CREATE_ARCHIVE" });
    emitRealtimeEvent("scope:CROSS_UNIT", "archive:changed", { archiveId: result.id, action: "CREATE_ARCHIVE" });
    return NextResponse.json({ archive: result, matchStatus, message: match ? "Arsip berhasil dicatat dan JRA ditemukan." : "Arsip berhasil dicatat, tetapi belum ditemukan dalam JRA." }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export const runtime = "nodejs";
