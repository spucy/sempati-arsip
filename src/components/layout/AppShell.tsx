"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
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
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [hoveredMenuItem, setHoveredMenuItem] = useState<string | null>(null);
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
    <>
      <div className="min-h-screen flex bg-[#F4F7FB] text-slate-900 font-sans">
      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Kiri Navy (#0B4A8B) dengan wadah logo putih & tab aktif menyambung */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarHovered || sidebarOpen ? 256 : 76 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        onMouseEnter={() => setIsSidebarHovered(true)}
        onMouseLeave={() => setIsSidebarHovered(false)}
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col rounded-r-[24px] bg-[#0B4A8B] text-white shadow-xl transition-transform duration-300 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="relative flex-1 flex flex-col min-w-0 h-full">
          {/* Header Sidebar: Logo SEMPATI dalam wadah kotak putih + teks SEMPATI */}
          <div className="h-22 px-3 flex items-center justify-between border-b border-white/10">
            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-3.5 group"
              title="Beranda SEMPATI"
            >
              <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-300 p-1 shrink-0">
                <motion.div layoutId="app-logo" className="flex h-10 w-10 items-center justify-center">
                  <Image
                    src="/assets/logo-icon.png"
                    alt="Logo SEMPATI"
                    width={40}
                    height={40}
                    priority
                    className="h-10 w-10 object-contain"
                  />
                </motion.div>
              </div>
              <motion.div
                initial={false}
                animate={{ opacity: isSidebarHovered || sidebarOpen ? 1 : 0, x: isSidebarHovered || sidebarOpen ? 0 : -8 }}
                className="flex min-w-0 flex-col whitespace-nowrap"
              >
                <span className="text-xl font-extrabold tracking-wider text-white font-sans drop-shadow-xs">SEMPATI</span>
                <span className="text-[10px] font-medium text-sky-200 tracking-tight leading-tight">Manajemen Arsip</span>
              </motion.div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/10 transition-colors"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigasi Menu Utama dengan Tab Menyambung */}
          <nav className="flex-1 py-6 space-y-1.5 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  onMouseEnter={() => setHoveredMenuItem(item.href)}
                  onMouseLeave={() => setHoveredMenuItem(null)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative mx-2 flex min-h-11 items-center gap-3 rounded-2xl px-3 py-3 text-sm transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isActive
                      ? "bg-white text-[#0B4A8B] font-semibold shadow-sm"
                      : "text-white/85 font-medium"
                  }`}
                >
                  {!isActive && hoveredMenuItem === item.href && <motion.span layoutId="sidebar-hover-pill" className="absolute inset-0 z-0 rounded-2xl bg-white/15" transition={{ type: "spring", stiffness: 320, damping: 30 }} />}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 transition-colors duration-200 ${
                      isActive ? "text-[#0B4A8B]" : "text-white/85"
                    }`}
                  />
                  <motion.span
                    initial={false}
                    animate={{ opacity: isSidebarHovered || sidebarOpen ? 1 : 0, x: isSidebarHovered || sidebarOpen ? 4 : -8 }}
                    className="relative z-10 whitespace-nowrap"
                  >{item.label}</motion.span>
                </Link>
              );
            })}
          </nav>

          {/* Tombol Logout & Dekorasi Halus Bagian Bawah */}
          <div className="p-2 border-t border-white/10 relative z-10">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex min-h-11 items-center justify-center gap-3 rounded-2xl px-2 py-2.5 text-sm font-medium text-white/85 transition-all duration-200 hover:bg-white/15 hover:text-white active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <LogOut className="h-4 w-4 text-white/85" />
              <motion.span initial={false} animate={{ opacity: isSidebarHovered || sidebarOpen ? 1 : 0, x: isSidebarHovered || sidebarOpen ? 0 : -8 }} className="whitespace-nowrap">Keluar</motion.span>
            </button>
          </div>

          {/* Soft decorative ambient glow at sidebar bottom */}
          <div className="aria-hidden:true pointer-events-none absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/20 via-sky-900/10 to-transparent" />
        </div>
      </motion.aside>

      {/* Area Konten Utama & Topbar */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F4F7FB]">
        {/* Topbar Header */}
        <header className="h-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0369A1]">
                SEMPATI
              </p>
              <p className="text-base font-bold text-[#0B4A8B] hidden sm:block">
                Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {/* Periode & Realtime Status Badge */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/90 border border-slate-200 text-xs font-semibold text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Periode 2026</span>
            </div>

            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                realtimeConnected
                  ? "bg-sky-50 border-sky-200 text-[#0284C7]"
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

            {/* Notifikasi Drawer */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer transition-colors"
                aria-label="Notifikasi"
              >
                <Bell className="w-4 h-4 text-[#0B4A8B]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <span className="text-sm font-bold text-[#0B4A8B]">
                      Notifikasi Sistem
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-[#0369A1] hover:underline cursor-pointer"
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
                            n.isRead ? "bg-white" : "bg-sky-50/60"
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

            {/* Profil Pengguna Badge */}
            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="w-9 h-9 rounded-xl bg-[#0B4A8B] text-white text-xs font-bold flex items-center justify-center shadow-xs">
                {user.fullName
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="hidden max-w-none md:block text-left leading-tight">
                <p className="text-sm font-bold text-slate-900">
                  {user.fullName}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  {user.employeeId} • {user.unitCode} •{" "}
                  <span className="text-[#0369A1] font-semibold">
                    {user.roleCode === "ADMIN" ? "Admin" : "Arsiparis"}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Banner Pengingat Sandi Default */}
        {user.isDefaultPassword && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-2xl bg-amber-50 border border-amber-200/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 text-sm text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                Anda masih menggunakan kata sandi default (<strong>12345</strong>).
                Demi keamanan akun, disarankan memperbarui kata sandi Anda.
              </span>
            </div>
            <Link
              href="/pengaturan"
              className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#92400E] hover:bg-[#78350F] text-white transition shadow-xs"
            >
              Ubah di Pengaturan
            </Link>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-8">{children}</main>

        {/* Footer */}
        <footer className="px-4 sm:px-8 py-4 border-t border-slate-200/80 bg-white/70 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">
            SEMPATI — Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi
          </span>
          <span className="flex items-center gap-1.5 text-[#0284C7] font-semibold bg-sky-50 px-2.5 py-1 rounded-md border border-sky-100">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0EA5E9]" />
            Tanpa Kamera / Scan / OCR (Kerahasiaan Arsip Terjaga)
          </span>
        </footer>
      </div>
      </div>
    </>
  );
}
