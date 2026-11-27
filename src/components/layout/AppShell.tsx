"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  Bell,
  BookOpenCheck,
  CheckCircle2,
  ClockAlert,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { io, type Socket } from "socket.io-client";
import type { AuthenticatedUser } from "@/lib/auth/session";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface AppShellProps {
  user: AuthenticatedUser;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const menuItems = useMemo(() => {
    const items = [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Data Arsip", href: "/data-arsip", icon: Archive },
      { label: "Master JRA", href: "/master-jra", icon: BookOpenCheck },
      { label: "Monitoring Retensi", href: "/monitoring-retensi", icon: ClockAlert },
      { label: "Verifikasi Arsip", href: "/verifikasi-arsip", icon: FileCheck2 },
      { label: "Laporan", href: "/laporan", icon: BarChart3 },
      { label: "Riwayat Aktivitas", href: "/riwayat-aktivitas", icon: Activity },
    ];

    if (user.roleCode === "ADMIN") {
      items.push({
        label: "Manajemen Pengguna",
        href: "/manajemen-pengguna",
        icon: Users,
      });
    }

    items.push({ label: "Pengaturan", href: "/pengaturan", icon: Settings });
    return items;
  }, [user.roleCode]);

  async function fetchNotifications() {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Abaikan gangguan sementara
    }
  }

  useEffect(() => {
    fetchNotifications();

    const socket: Socket = io({
      path: "/socket.io",
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => setRealtimeConnected(true));
    socket.on("disconnect", () => setRealtimeConnected(false));
    socket.on("notification:new", () => {
      fetchNotifications();
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  async function markAllRead() {
    await fetch("/api/notifications/all/read", { method: "PATCH" });
    fetchNotifications();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
        />
      )}

      {/* Sidebar Kiri Navy dengan strip biru di tepi kiri (sesuai referensi desain) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-68 flex bg-[#0F2952] text-white transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Strip tepi biru cerah */}
        <div className="w-2.5 bg-[#2563EB] shrink-0" />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Pojok kiri atas: hanya logo kecil tanpa tulisan SEMPATI */}
          <div className="h-20 px-5 flex items-center justify-between border-b border-white/10">
            <Link
              href="/dashboard"
              className="flex items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-xs"
              title="Beranda SEMPATI"
            >
              <Image
                src="/assets/logo-icon.png"
                alt="Logo"
                width={36}
                height={36}
                priority
                className="h-9 w-9 object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/10"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Daftar 9 Menu Utama */}
          <nav className="flex-1 py-5 pl-4 pr-0 space-y-1.5 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm rounded-l-2xl transition ${
                    isActive
                      ? "bg-[#F8FAFC] text-[#0F2952] font-semibold shadow-xs"
                      : "text-blue-100/85 hover:bg-white/10 hover:text-white mr-3 rounded-xl"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#2563EB]" : "text-blue-200"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-white/10">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-teal-300" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-18 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                SEMPATI
              </p>
              <p className="text-sm font-semibold text-[#0F2952] hidden sm:block">
                Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Status Real-Time */}
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                realtimeConnected
                  ? "bg-teal-50 border-teal-200 text-teal-700"
                  : "bg-slate-100 border-slate-200 text-slate-500"
              }`}
              title={
                realtimeConnected
                  ? "Koneksi sinkronisasi real-time aktif"
                  : "Mode standar (sinkronisasi berkala)"
              }
            >
              {realtimeConnected ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span>{realtimeConnected ? "Real-time Aktif" : "Standar"}</span>
            </div>

            {/* Notifikasi */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                aria-label="Notifikasi"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F2952]">
                      Notifikasi
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Belum ada notifikasi.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs ${
                            n.isRead ? "bg-white" : "bg-blue-50/50"
                          }`}
                        >
                          <p className="font-semibold text-slate-800">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profil Pengguna */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-9 h-9 rounded-full bg-[#0F2952] text-white text-xs font-bold flex items-center justify-center">
                {user.fullName
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-sm font-semibold text-slate-800">
                  {user.fullName}
                </p>
                <p className="text-xs text-slate-500">
                  {user.employeeId} • {user.unitCode} •{" "}
                  {user.roleCode === "ADMIN" ? "Administrator" : "Arsiparis"}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Banner Pengingat Halus apabila masih memakai password default 12345 */}
        {user.isDefaultPassword && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Anda masih menggunakan kata sandi default (<strong>12345</strong>).
                Demi keamanan akun, disarankan memperbarui kata sandi Anda secara mandiri.
              </span>
            </div>
            <Link
              href="/pengaturan"
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition"
            >
              Ubah di Pengaturan
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8">{children}</main>

        <footer className="px-4 sm:px-8 py-4 border-t border-slate-200 bg-white/70 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            SEMPATI — Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
          </span>
          <span className="flex items-center gap-1 text-teal-700 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Tanpa Kamera / Scan / OCR (Kerahasiaan Arsip Terjaga)
          </span>
        </footer>
      </div>
    </div>
  );
}
