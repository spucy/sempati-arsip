import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { MasterJraClient } from "./MasterJraClient";

export const metadata = {
  title: "Master JRA — SEMPATI",
};

export default async function MasterJraPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const versions = await prisma.jraVersion.findMany({
    orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
    include: {
      sourceDocument: {
        select: {
          id: true,
          title: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          createdAt: true,
        },
      },
      items: {
        orderBy: [{ classificationCode: "asc" }, { archiveType: "asc" }],
      },
      _count: { select: { items: true, matches: true } },
    },
  });

  const activeVersion = versions.find((version) => version.status === "ACTIVE") ?? null;
  const initialVersionId = activeVersion?.id ?? versions[0]?.id ?? null;

  return (
    <MasterJraClient
      user={{
        id: user.id,
        fullName: user.fullName,
        employeeId: user.employeeId,
        roleCode: user.roleCode ?? "ARSIPARIS",
        canManageJra: Boolean(user.canManageJra),
      }}
      initialVersions={versions.map((version) => ({
        ...version,
        effectiveDate: version.effectiveDate.toISOString(),
        createdAt: version.createdAt.toISOString(),
        updatedAt: version.updatedAt.toISOString(),
        sourceDocument: version.sourceDocument
          ? {
              ...version.sourceDocument,
              createdAt: version.sourceDocument.createdAt.toISOString(),
            }
          : null,
        items: version.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
          updatedAt: item.updatedAt.toISOString(),
        })),
      }))}
      initialVersionId={initialVersionId}
    />
  );
}
