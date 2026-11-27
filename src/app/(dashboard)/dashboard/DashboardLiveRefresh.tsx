"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Wifi } from "lucide-react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";

export function DashboardLiveRefresh() {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    const socket = io({ path: "/socket.io", autoConnect: true });
    const refresh = () => { setRefreshing(true); router.refresh(); window.setTimeout(() => setRefreshing(false), 700); };
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("archive:changed", refresh);
    socket.on("verification:changed", refresh);
    return () => { socket.off("archive:changed", refresh); socket.off("verification:changed", refresh); socket.disconnect(); };
  }, [router]);
  return <div className="flex items-center gap-2"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}><Wifi className="h-3 w-3" />{connected ? "Realtime aktif" : "Mode refresh"}</span><button onClick={() => { setRefreshing(true); router.refresh(); window.setTimeout(() => setRefreshing(false), 700); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"><RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />Perbarui</button></div>;
}
