import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SEMPATI — Sistem Elektronik Manajemen Pengelolaan Arsip Terintegrasi",
  description:
    "Sistem manajemen arsip internal perusahaan dengan identifikasi otomatis JRA dan monitoring retensi terintegrasi.",
  icons: {
    icon: "/assets/logo-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900">
        {children}
      </body>
    </html>
  );
}
