import { LaporanClient } from "./LaporanClient";
import { getCurrentUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function LaporanPage() {
  if (!(await getCurrentUser())) redirect("/login");
  return <LaporanClient />;
}
