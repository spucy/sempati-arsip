import { VerifikasiArsipClient } from "./VerifikasiArsipClient";
import { getCurrentUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function VerifikasiArsipPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.roleCode !== "ADMIN" && !user.canVerifyArchive) return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Anda tidak memiliki wewenang untuk memverifikasi arsip.</div>;
  return <VerifikasiArsipClient />;
}
