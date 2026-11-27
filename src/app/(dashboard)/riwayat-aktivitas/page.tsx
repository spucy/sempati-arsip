import { RiwayatAktivitasClient } from "./RiwayatAktivitasClient";
import { getCurrentUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function RiwayatAktivitasPage() {
  if (!(await getCurrentUser())) redirect("/login");
  return <RiwayatAktivitasClient />;
}
