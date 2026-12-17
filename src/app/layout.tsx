import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { GarageProvider } from "@/context/GarageContext";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#090B10" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "MyAuto — Garagem Pessoal (Chevrolet Onix 2021)",
  description:
    "MyAuto: painel interativo 3D para acompanhamento de manutenções preventivas, prazos e histórico do Chevrolet Onix 2021.",
  applicationName: "MyAuto",
  appleWebApp: {
    capable: true,
    title: "MyAuto",
    statusBarStyle: "default",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full bg-white text-slate-900 dark:bg-[#090B10] dark:text-slate-100">
        <GarageProvider>
          <AppShell>{children}</AppShell>
        </GarageProvider>
      </body>
    </html>
  );
}
