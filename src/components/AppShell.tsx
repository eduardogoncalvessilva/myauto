"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bike,
  Car,
  CarFront,
  Fuel,
  History,
  LayoutGrid,
  Lock,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Wrench,
} from "lucide-react";
import { MyAutoLogo } from "@/components/MyAutoLogo";
import { NotificationsMenu } from "@/components/NotificationsMenu";
import { AuthModal } from "@/components/modals/AuthModal";
import { FuelModal } from "@/components/modals/FuelModal";
import { ItemModal } from "@/components/modals/ItemModal";
import { ServiceModal } from "@/components/modals/ServiceModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { useGarage } from "@/context/GarageContext";

const NAV_ITEMS = [
  { href: "/", label: "Visão Geral", shortLabel: "Início", icon: LayoutGrid },
  {
    href: "/garagem",
    label: "Minha Garagem",
    shortLabel: "Garagem",
    icon: CarFront,
  },
  {
    href: "/manutencoes",
    label: "Manutenções",
    shortLabel: "Manut.",
    icon: Wrench,
  },
  {
    href: "/historico",
    label: "Histórico",
    shortLabel: "Histórico",
    icon: History,
  },
  {
    href: "/veiculo",
    label: "Perfil do Veículo",
    shortLabel: "Veículo",
    icon: Settings,
  },
];

const DESKTOP_EXTRA_NAV = [
  { href: "/postos", label: "Postos", shortLabel: "Postos", icon: Fuel },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const {
    garage,
    garages,
    activeVehicleId,
    selectVehicle,
    mode,
    userEmail,
    loadingPersonal,
    counts,
    registerService,
    saveItem,
    deleteItem,
    authenticate,
    signOut,
    resetDemo,
    serviceTarget,
    openServiceModal,
    itemModalTarget,
    closeItemModal,
    authModalOpen,
    setAuthModalOpen,
    fuelModalOpen,
    setFuelModalOpen,
    addFuelLog,
    gasStations,
    addGasStation,
    preselectedStationId,
  } = useGarage();

  const toggleTheme = (dark: boolean) => {
    setIsDark(dark);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", dark);
    }
  };

  const urgentCount = counts.overdue + counts.warning;

  return (
    <div className="flex min-h-screen bg-white text-slate-900 dark:bg-[#090B10] dark:text-slate-100">
      {/* Flush-Left Collapsible Sidebar (Desktop — toggle button lives in Header) */}
      <aside
        className={`hidden md:flex sticky top-0 h-screen shrink-0 flex-col justify-between bg-[#0B0D12] py-6 text-slate-400 transition-all duration-300 ${
          sidebarCollapsed ? "w-[82px] px-3" : "w-[252px] px-5"
        }`}
      >
        <div className="space-y-8">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? "justify-center" : "justify-start"
            }`}
          >
            <Link href="/" className="outline-none">
              <MyAutoLogo collapsed={sidebarCollapsed} tone="dark" />
            </Link>
          </div>

          <nav className="flex flex-col gap-2">
            {[...NAV_ITEMS, ...DESKTOP_EXTRA_NAV].map(({ href, label, icon: Icon }) => {
              const isActive =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  title={label}
                  className={`flex items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-medium transition ${
                    sidebarCollapsed ? "justify-center px-0" : ""
                  } ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0" />
                    {!sidebarCollapsed && <span>{label}</span>}
                  </span>
                  {!sidebarCollapsed &&
                    href === "/manutencoes" &&
                    urgentCount > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {urgentCount}
                      </span>
                    )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-800/80 pt-4">
          {mode === "demo" && (
            <button
              type="button"
              onClick={resetDemo}
              title="Resetar Demo"
              className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition hover:bg-white/10 hover:text-white cursor-pointer ${
                sidebarCollapsed ? "justify-center px-0" : ""
              }`}
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Resetar Demo</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Dedicated Sticky Header (compact & breathable on mobile) */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md dark:bg-[#090B10]/90">
          <div className="mx-auto flex h-16 sm:h-[72px] w-full max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-4 sm:px-8 lg:px-12">
            {/* Left: Sidebar Toggle (desktop) + Mobile Logo + Mode Badge */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                title={
                  sidebarCollapsed
                    ? "Expandir barra lateral"
                    : "Recolher barra lateral"
                }
                className="hidden md:flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F8F9FA] text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <Link href="/" className="md:hidden shrink-0">
                <MyAutoLogo
                  collapsed={false}
                  tone="auto"
                  className="[&>svg:first-child]:h-9 [&>svg:first-child]:w-9 [&>svg:last-child]:h-5"
                />
              </Link>

              <Badge
                variant={mode === "demo" ? "primary" : "success"}
                className="hidden lg:inline-flex"
              >
                {mode === "demo" ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Modo Demo
                  </>
                ) : (
                  <>Modo Pessoal {userEmail ? `• ${userEmail}` : ""}</>
                )}
              </Badge>

              {/* Quick Vehicle Switcher (shadcn Select) */}
              {garages.length > 1 && garage && (
                <div className="hidden sm:block">
                  <Select
                    value={activeVehicleId ?? ""}
                    onValueChange={selectVehicle}
                  >
                    <SelectTrigger
                      aria-label="Alternar veículo ativo"
                      className="h-9 max-w-[240px]"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {garages.map((g) => (
                        <SelectItem key={g.vehicle.id} value={g.vehicle.id}>
                          <span className="flex items-center gap-2">
                            {g.vehicle.vehicle_type === "motorcycle" ? (
                              <Bike className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            ) : (
                              <Car className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            )}
                            <span className="truncate">
                              {g.vehicle.brand} {g.vehicle.model} ({g.vehicle.year})
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Right: Notifications Bell + Light/Dark Toggle + Demo/Personal Switch */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <NotificationsMenu />

              {/* Compact single-button theme toggle on mobile, segmented pill on sm+ */}
              <button
                type="button"
                onClick={() => toggleTheme(!isDark)}
                title={isDark ? "Ativar Tema Claro" : "Ativar Tema Escuro"}
                className="flex sm:hidden h-10 w-10 items-center justify-center rounded-full bg-[#F8F9FA] text-slate-700 dark:bg-[#131722] dark:text-slate-200 cursor-pointer"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <div className="hidden sm:inline-flex items-center rounded-full bg-[#F8F9FA] p-1 dark:bg-[#131722]">
                <button
                  type="button"
                  onClick={() => toggleTheme(false)}
                  title="Tema Claro"
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
                    !isDark
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Sun className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleTheme(true)}
                  title="Tema Escuro"
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
                    isDark
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <Moon className="h-4 w-4" />
                </button>
              </div>

              {mode === "demo" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setAuthModalOpen(true)}
                  className="h-10 rounded-full px-3.5 sm:h-9"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Modo Pessoal</span>
                  <span className="sm:hidden">Entrar</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={signOut}
                  className="h-10 rounded-full px-3.5 sm:h-9"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sair</span>
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body (extra bottom padding on mobile for fixed Bottom Tab Bar) */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-24 pt-2 sm:px-8 sm:pt-4 md:pb-8 lg:px-12">
          {loadingPersonal && (
            <div className="mb-4 rounded-2xl bg-blue-50 px-4 py-3 text-xs sm:text-sm font-medium text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              Carregando dados da sua garagem pessoal...
            </div>
          )}

          {!garage && (
            <div className="flex min-h-[60vh] items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
                <p className="text-sm font-medium text-slate-500">
                  Carregando MyAuto...
                </p>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Native Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegação principal mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/92 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#0B0D12]/92 md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 px-1.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {NAV_ITEMS.map(({ href, shortLabel, icon: Icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition ${
                  isActive
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                <span
                  className={`relative flex h-8 w-12 items-center justify-center rounded-full transition ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-500/15"
                      : "bg-transparent"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {href === "/manutencoes" && urgentCount > 0 && (
                    <span className="absolute right-2 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold tabular-nums text-white">
                      {urgentCount > 9 ? "9+" : urgentCount}
                    </span>
                  )}
                </span>
                <span>{shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Modals */}
      {garage && serviceTarget && (
        <ServiceModal
          item={serviceTarget}
          currentKm={garage.vehicle.current_km}
          onClose={() => openServiceModal(null)}
          onSubmit={(payload) => registerService(serviceTarget, payload)}
        />
      )}

      {garage && itemModalTarget.open && (
        <ItemModal
          item={itemModalTarget.item}
          vehicleId={garage.vehicle.id}
          currentKm={garage.vehicle.current_km}
          onClose={closeItemModal}
          onSave={saveItem}
          onDelete={deleteItem}
        />
      )}

      {garage && fuelModalOpen && (
        <FuelModal
          currentKm={garage.vehicle.current_km}
          gasStations={gasStations}
          initialStationId={preselectedStationId}
          onCreateStation={addGasStation}
          onClose={() => setFuelModalOpen(false)}
          onSubmit={addFuelLog}
        />
      )}

      {authModalOpen && (
        <AuthModal
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={authenticate}
        />
      )}

      <Toaster theme={isDark ? "dark" : "light"} />
    </div>
  );
}
