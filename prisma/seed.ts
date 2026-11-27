import { PrismaClient, DataScope, RoleCode } from "@prisma/client";
import { DEFAULT_USER_PASSWORD, hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  console.log("[Seed] Memulai inisialisasi database SEMPATI...");

  // 1. Roles
  const adminRole = await prisma.role.upsert({
    where: { code: RoleCode.ADMIN },
    update: {
      name: "Administrator",
      description:
        "Mengelola pengguna, konfigurasi sistem, referensi, dan memiliki akses administratif lintas unit.",
    },
    create: {
      code: RoleCode.ADMIN,
      name: "Administrator",
      description:
        "Mengelola pengguna, konfigurasi sistem, referensi, dan memiliki akses administratif lintas unit.",
    },
  });

  const arsiparisRole = await prisma.role.upsert({
    where: { code: RoleCode.ARSIPARIS },
    update: {
      name: "Arsiparis / Pegawai",
      description:
        "Mengelola pendataan arsip, identifikasi JRA, monitoring, dan pelaporan sesuai hak akses granular.",
    },
    create: {
      code: RoleCode.ARSIPARIS,
      name: "Arsiparis / Pegawai",
      description:
        "Mengelola pendataan arsip, identifikasi JRA, monitoring, dan pelaporan sesuai hak akses granular.",
    },
  });

  // 2. Permissions
  const permissionList = [
    { code: "DASHBOARD_VIEW", module: "Dashboard", description: "Melihat ringkasan dashboard" },
    { code: "ARCHIVE_READ", module: "Data Arsip", description: "Melihat data arsip" },
    { code: "ARCHIVE_WRITE", module: "Data Arsip", description: "Menambah dan mengubah data arsip" },
    { code: "ARCHIVE_DELETE", module: "Data Arsip", description: "Menghapus data arsip sesuai kewenangan" },
    { code: "ARCHIVE_IMPORT", module: "Data Arsip", description: "Mengimpor data arsip dari Excel" },
    { code: "JRA_READ", module: "Master JRA", description: "Melihat referensi Master JRA" },
    { code: "JRA_MANAGE", module: "Master JRA", description: "Mengelola Master JRA & versi" },
    { code: "RETENTION_MONITOR", module: "Monitoring Retensi", description: "Memantau masa retensi arsip" },
    { code: "ARCHIVE_VERIFY", module: "Verifikasi Arsip", description: "Memverifikasi dan menyetujui data arsip" },
    { code: "REPORT_EXPORT", module: "Laporan", description: "Menghasilkan dan mengekspor laporan Excel/PDF" },
    { code: "AUDIT_READ", module: "Riwayat Aktivitas", description: "Melihat catatan audit aktivitas" },
    { code: "USER_MANAGE", module: "Manajemen Pengguna", description: "Mengelola akun pegawai dan hak akses" },
    { code: "SETTINGS_MANAGE", module: "Pengaturan", description: "Mengelola konfigurasi sistem dan backup" },
  ];

  for (const perm of permissionList) {
    const savedPerm = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });

    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: savedPerm.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: savedPerm.id },
    });

    if (
      ["DASHBOARD_VIEW", "ARCHIVE_READ", "ARCHIVE_WRITE", "ARCHIVE_IMPORT", "JRA_READ", "RETENTION_MONITOR", "REPORT_EXPORT"].includes(
        perm.code
      )
    ) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: arsiparisRole.id, permissionId: savedPerm.id } },
        update: {},
        create: { roleId: arsiparisRole.id, permissionId: savedPerm.id },
      });
    }
  }

  // 3. Unit Pengolah Awal (placeholder referensi perusahaan)
  const units = [
    { code: "SET", name: "Sekretariat Perusahaan" },
    { code: "KEU", name: "Keuangan & Akuntansi" },
    { code: "SDM", name: "Sumber Daya Manusia" },
    { code: "HKM", name: "Hukum & Kepatuhan" },
    { code: "OPR", name: "Operasional & Layanan" },
  ];

  const unitMap = new Map<string, string>();
  for (const u of units) {
    const saved = await prisma.organizationalUnit.upsert({
      where: { code: u.code },
      update: { name: u.name, isActive: true },
      create: u,
    });
    unitMap.set(u.code, saved.id);
  }

  const defaultHash = await hashPassword(DEFAULT_USER_PASSWORD);

  // 4. Akun Administrator Awal
  const adminUser = await prisma.user.upsert({
    where: { employeeId: "ADM001" },
    update: {},
    create: {
      employeeId: "ADM001",
      fullName: "Administrator SEMPATI",
      passwordHash: defaultHash,
      isDefaultPassword: true,
      unitId: unitMap.get("SET")!,
      dataScope: DataScope.CROSS_UNIT,
      canVerifyArchive: true,
      canManageJra: true,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });

  // 5. Akun Arsiparis Contoh (Unit Sendiri & Verifikator Lintas Unit)
  const arsiparisUser = await prisma.user.upsert({
    where: { employeeId: "ARS001" },
    update: {},
    create: {
      employeeId: "ARS001",
      fullName: "Budi Santoso",
      passwordHash: defaultHash,
      isDefaultPassword: true,
      unitId: unitMap.get("KEU")!,
      dataScope: DataScope.OWN_UNIT,
      canVerifyArchive: false,
      canManageJra: false,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: arsiparisUser.id, roleId: arsiparisRole.id } },
    update: {},
    create: { userId: arsiparisUser.id, roleId: arsiparisRole.id },
  });

  const verifierUser = await prisma.user.upsert({
    where: { employeeId: "VER001" },
    update: {},
    create: {
      employeeId: "VER001",
      fullName: "Siti Rahayu",
      passwordHash: defaultHash,
      isDefaultPassword: true,
      unitId: unitMap.get("SET")!,
      dataScope: DataScope.CROSS_UNIT,
      canVerifyArchive: true,
      canManageJra: true,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: verifierUser.id, roleId: arsiparisRole.id } },
    update: {},
    create: { userId: verifierUser.id, roleId: arsiparisRole.id },
  });

  // 6. Pengaturan Sistem Default
  const defaultSettings = [
    {
      key: "app.identity",
      value: {
        name: "SEMPATI",
        fullName: "Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi",
        organizationName: "Perusahaan (Placeholder - Sesuaikan di Pengaturan)",
      },
      description: "Identitas aplikasi dan nama instansi/perusahaan",
    },
    {
      key: "retention.warningDays",
      value: { activeWarningDays: 90, inactiveWarningDays: 90 },
      description: "Ambang hari peringatan sebelum masa aktif atau inaktif berakhir",
    },
    {
      key: "notifications.config",
      value: {
        notifyApproachingActiveEnd: true,
        notifyEnteringInactive: true,
        notifyApproachingInactiveEnd: true,
        notifyPendingVerification: true,
        notifyRetentionActionNeeded: true,
      },
      description: "Konfigurasi notifikasi retensi dan verifikasi",
    },
    {
      key: "security.session",
      value: {
        sessionDurationMinutes: 480,
        maxFailedLoginAttempts: 5,
        lockoutDurationMinutes: 5,
        requireVerificationBeforeApprove: true,
      },
      description: "Kebijakan keamanan sesi dan verifikasi",
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  console.log("[Seed] Selesai.");
  console.log("  Akun awal (password default: 12345):");
  console.log("  - ADM001 (Administrator)");
  console.log("  - ARS001 (Arsiparis Unit Keuangan - Unit Sendiri)");
  console.log("  - VER001 (Arsiparis Verifikator & Pengelola JRA - Lintas Unit)");
}

main()
  .catch((e) => {
    console.error("[Seed Error]", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
