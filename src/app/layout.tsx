import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SplashScreen } from "@/components/SplashScreen";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
});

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
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900">
        <SplashScreen />
        {children}
      </body>
    </html>
  );
}
