import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SwRegister from "@/components/SwRegister";
import PasscodeGate from "@/components/PasscodeGate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Coffee Shipment Docs",
  description: "Organize shipment photos into a report by contract and cert number.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Coffee Shipment Docs",
  },
};

export const viewport: Viewport = {
  themeColor: "#6f4e37",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f5f0e8]">
        <SwRegister />
        <PasscodeGate>{children}</PasscodeGate>
      </body>
    </html>
  );
}
