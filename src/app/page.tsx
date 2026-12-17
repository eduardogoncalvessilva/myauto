"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Flame,
  Fuel,
  Gauge,
  HelpCircle,
  History,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { CarViewer3D } from "@/components/CarViewer3D";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGarage } from "@/context/GarageContext";
import {
  formatCurrency,
  formatKm,
  HOTSPOT_LABELS,
  STATUS_LABELS,
} from "@/lib/maintenance-engine";
import type { HotspotRegion, MaintenanceStatus } from "@/types/maintenance";

const STATUS_BADGE_VARIANT: Record<
  MaintenanceStatus,
  "success" | "warning" | "danger" | "verify"
> = {
  ok: "success",
  warning: "warning",
  overdue: "danger",
  to_verify: "verify",
};

const HEALTH_TONE_STYLES = {
  excellent: {
    stroke: "#10b981",
    text: "text-emerald-600 dark:text-emerald-400",
    pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  good: {
    stroke: "#2563eb",
    text: "text-blue-600 dark:text-blue-400",
    pill: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  attention: {
    stroke: "#f59e0b",
    text: "text-amber-600 dark:text-amber-400",
    pill: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  critical: {
    stroke: "#f43f5e",
    text: "text-rose-600 dark:text-rose-400",
    pill: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
};

export default function OverviewPage() {
  const {
    garage,
    evaluatedItems,
    counts,
    healthScore,
    updateKm,
    saveVehicle,
    openServiceModal,
    setFuelModalOpen,
  } = useGarage();
  const [selectedHotspot, setSelectedHotspot] = useState<HotspotRegion | null>(
    null
  );
  const [kmInput, setKmInput] = useState<string | null>(null);
  const [quickKmOpen, setQuickKmOpen] = useState(false);
  const [kmError, setKmError] = useState<string | null>(null);
  const [kmSuccess, setKmSuccess] = useState(false);

  const totalCost = useMemo(
    () =>
      garage
        ? garage.logs.reduce((acc, log) => acc + (log.cost ?? 0), 0)
        : 0,
    [garage]
  );

  const focusedItems = useMemo(() => {
    if (!selectedHotspot) return evaluatedItems;
    return evaluatedItems.filter(
      (item) => item.region_hotspot === selectedHotspot
    );
  }, [evaluatedItems, selectedHotspot]);

  const topActionItem = useMemo(
    () =>
      evaluatedItems.find((i) => i.status !== "ok") ?? evaluatedItems[0] ?? null,
    [evaluatedItems]
  );

  if (!garage) return null;

  const currentKmInput = kmInput ?? String(garage.vehicle.current_km);

  const handleKmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setKmError(null);
    setKmSuccess(false);
    const parsed = Number(currentKmInput.replace(/\D/g, ""));
    const res = await updateKm(parsed);
    if (!res.ok) {
      setKmError(res.error ?? "Erro ao atualizar.");
      return;
    }
    setKmInput(null);
    setQuickKmOpen(false);
    setKmSuccess(true);
    setTimeout(() => setKmSuccess(false), 2500);
  };

  const regionSpecSummary = (() => {
    if (!selectedHotspot) return null;
    if (selectedHotspot === "engine") {
      return {
        label: "Óleo especificado",
        value: garage.vehicle.oil_spec,
        extra: `${garage.vehicle.engine} • ${garage.vehicle.transmission}`,
      };
    }
    if (selectedHotspot === "wheels") {
      return {
        label: "Calibragem recomendada",
        value: `${garage.vehicle.tire_pressure_front} Diant / ${garage.vehicle.tire_pressure_rear} Tras`,
        extra: "Conferir com pneus frios",
      };
    }
    if (selectedHotspot === "cabin") {
      return {
        label: "Cabine & Elétrica",
        value: "Climatização, visibilidade e bateria 12V",
        extra: "Itens de conforto e segurança",
      };
    }
    return {
      label: "Documentação & Seguro",
      value: garage.vehicle.plate
        ? `Placa ${garage.vehicle.plate}`
        : `${garage.vehicle.brand} ${garage.vehicle.model} ${garage.vehicle.year}`,
      extra: "CRLV-e, IPVA e apólice anual",
    };
  })();

  return (
    <div className="space-y-4">
      {/* Compact Vehicle Title, Odometer & Status Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-medium tracking-tight text-slate-600 sm:text-2xl dark:text-slate-300">
            {garage.vehicle.brand} {garage.vehicle.model} {garage.vehicle.trim}{" "}
            {garage.vehicle.year} — {garage.vehicle.engine}
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-tight tabular-nums text-slate-950 dark:text-white">
                {new Intl.NumberFormat("pt-BR").format(
                  garage.vehicle.current_km
                )}
              </span>
              <span className="text-sm font-medium text-slate-400">km</span>
            </div>

            {quickKmOpen ? (
              <form
                onSubmit={handleKmSubmit}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FA] p-1 pl-3 dark:bg-[#131722]"
              >
                <Input
                  type="number"
                  autoFocus
                  min={garage.vehicle.current_km}
                  value={currentKmInput}
                  onChange={(e) => {
                    setKmInput(e.target.value);
                    if (kmError) setKmError(null);
                  }}
                  aria-label="Novo odômetro"
                  className="h-8 w-28 border-0 bg-transparent px-1 text-sm font-semibold tabular-nums shadow-none focus:bg-transparent focus:ring-0"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 rounded-full px-3 text-xs"
                >
                  Salvar
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickKmOpen(false);
                    setKmInput(null);
                    setKmError(null);
                  }}
                  title="Cancelar"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-[#1B202E] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickKmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FA] px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-blue-600 hover:text-white dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-blue-600 cursor-pointer"
                >
                  <Gauge className="h-3.5 w-3.5" />
                  Atualizar km
                </button>
                <button
                  type="button"
                  onClick={() => setFuelModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white cursor-pointer"
                >
                  <Fuel className="h-3.5 w-3.5" />
                  Abastecer
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/manutencoes">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold tabular-nums transition hover:opacity-90 ${HEALTH_TONE_STYLES[healthScore.tone].pill}`}
            >
              Saúde {healthScore.score}/100
            </span>
          </Link>
          <Link href="/manutencoes?status=overdue">
            <Badge variant={counts.overdue > 0 ? "danger" : "default"}>
              <ShieldAlert className="h-3.5 w-3.5" />
              {counts.overdue} Vencidos
            </Badge>
          </Link>
          <Link href="/manutencoes?status=warning">
            <Badge variant={counts.warning > 0 ? "warning" : "default"}>
              <AlertTriangle className="h-3.5 w-3.5" />
              {counts.warning} Atenção
            </Badge>
          </Link>
          {counts.toVerify > 0 && (
            <Link href="/manutencoes?status=to_verify">
              <Badge variant="verify">
                <HelpCircle className="h-3.5 w-3.5" />
                {counts.toVerify} A verificar
              </Badge>
            </Link>
          )}
          <Link href="/manutencoes?status=ok">
            <Badge variant="success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {counts.ok} Em dia
            </Badge>
          </Link>
          {garage.vehicle.usage_profile === "severe" && (
            <Link href="/veiculo">
              <Badge variant="warning">
                <Flame className="h-3.5 w-3.5" />
                Uso severo
              </Badge>
            </Link>
          )}
        </div>
      </section>

      {/* Main Focal Point: Full-Width 3D Showroom + Contextual Floating Panel */}
      <section className="relative w-full">
        <CarViewer3D
          items={evaluatedItems}
          selectedHotspot={selectedHotspot}
          onSelectHotspot={setSelectedHotspot}
          modelUrl={garage.vehicle.model_url}
          paintHex={garage.vehicle.paint_hex}
          modelRotation={garage.vehicle.model_rotation}
          customHotspots={garage.vehicle.custom_hotspots}
          onSaveCalibration={({ model_rotation, custom_hotspots }) => {
            void saveVehicle({
              ...garage.vehicle,
              model_rotation,
              custom_hotspots,
              updated_at: new Date().toISOString(),
            });
          }}
          vehicleType={garage.vehicle.vehicle_type}
          vehicleTitle={`${garage.vehicle.brand} ${garage.vehicle.model} ${garage.vehicle.year}`}
        />

        {/* Contextual Inspector: Bottom Sheet on mobile (< lg), Floating Right Drawer on desktop (lg+) */}
        {selectedHotspot && regionSpecSummary && (
          <>
            {/* Mobile backdrop to close Bottom Sheet */}
            <div
              onClick={() => setSelectedHotspot(null)}
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs lg:hidden"
            />

            <aside className="fixed inset-x-0 bottom-0 z-50 flex max-h-[78dvh] flex-col overflow-hidden rounded-t-[28px] bg-[#F8F9FA]/98 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_rgba(15,23,42,0.18)] backdrop-blur-xl dark:bg-[#131722]/98 lg:absolute lg:inset-x-auto lg:bottom-14 lg:right-2 lg:top-13 lg:z-20 lg:max-h-none lg:w-[360px] lg:rounded-3xl lg:pb-0 lg:shadow-[0_18px_50px_rgba(15,23,42,0.10)]">
              {/* Mobile drag-handle indicator */}
              <div className="flex justify-center pt-2.5 lg:hidden">
                <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              {/* Panel Header */}
              <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3 lg:pt-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Inspeção 3D
                  </p>
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    {HOTSPOT_LABELS[selectedHotspot]}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedHotspot(null)}
                  title="Fechar painel e voltar à Visão Geral"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 transition hover:text-slate-900 dark:bg-[#1B202E] dark:text-slate-300 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Region Spec Highlight */}
              <div className="px-5 pb-3">
                <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                  <p className="text-[11px] font-medium text-slate-400">
                    {regionSpecSummary.label}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {regionSpecSummary.value}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {regionSpecSummary.extra}
                  </p>
                </div>
              </div>

              {/* Region Items List */}
              <div className="flex-1 space-y-2.5 overflow-y-auto px-5 pb-4">
                {focusedItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <Badge
                        variant={STATUS_BADGE_VARIANT[item.status]}
                        className="shrink-0 px-2 py-0.5 text-[10px]"
                      >
                        {STATUS_LABELS[item.status]}
                      </Badge>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] tabular-nums text-slate-500">
                        {item.status === "to_verify"
                          ? "Histórico não confirmado"
                          : item.kmRemaining !== null
                            ? item.kmRemaining <= 0
                              ? `Passou ${formatKm(Math.abs(item.kmRemaining))}`
                              : `Faltam ${formatKm(item.kmRemaining)}`
                            : item.daysRemaining !== null
                              ? item.daysRemaining <= 0
                                ? `Venceu há ${Math.abs(item.daysRemaining)}d`
                                : `Faltam ${item.daysRemaining}d`
                              : ""}
                      </span>

                      <button
                        type="button"
                        onClick={() => openServiceModal(item)}
                        className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-blue-700 cursor-pointer"
                      >
                        <Wrench className="h-3 w-3" />
                        Registrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Panel Footer Link */}
              <div className="px-5 pb-4 pt-2">
                <Link
                  href={`/manutencoes?region=${selectedHotspot}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Abrir em Manutenções
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </aside>
          </>
        )}
      </section>

      {/* Secondary Summary Cards Below the 3D Model */}
      <section className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-2">
        {/* Card 1: Odômetro & Saúde */}
        <Card>
          <CardHeader>
            <CardTitle>Odômetro & Saúde</CardTitle>
            <Link
              href="/manutencoes"
              title="Abrir página de manutenções"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#1B202E] dark:text-slate-200"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleKmSubmit}
              className="flex items-center gap-3 rounded-2xl bg-white p-2.5 dark:bg-[#1B202E]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8F9FA] text-blue-600 dark:bg-[#131722]">
                <Gauge className="h-5 w-5" />
              </div>
              <Input
                type="number"
                min={garage.vehicle.current_km}
                value={currentKmInput}
                onChange={(e) => {
                  setKmInput(e.target.value);
                  if (kmError) setKmError(null);
                }}
                aria-label="Atualizar quilometragem"
                className="h-10 border-0 bg-transparent text-base font-semibold tabular-nums shadow-none focus:bg-transparent focus:ring-0"
              />
              <Button type="submit" size="sm" className="rounded-xl">
                Atualizar
              </Button>
            </form>

            {kmError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {kmError}
              </p>
            )}
            {kmSuccess && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Odômetro atualizado e prazos recalculados!
              </p>
            )}

            {/* Weighted Vehicle Health Score (0-100) */}
            <div className="flex items-center gap-4 rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 64 64"
                  className="h-16 w-16 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke={HEALTH_TONE_STYLES[healthScore.tone].stroke}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 26}
                    strokeDashoffset={
                      2 * Math.PI * 26 * (1 - healthScore.score / 100)
                    }
                  />
                </svg>
                <span className="absolute text-base font-bold tabular-nums text-slate-950 dark:text-white">
                  {healthScore.score}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Score de Saúde
                  </p>
                  <span
                    className={`text-xs font-semibold ${HEALTH_TONE_STYLES[healthScore.tone].text}`}
                  >
                    {healthScore.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Ponderado por criticidade (motor e freios têm maior peso).
                  {counts.toVerify > 0
                    ? ` ${counts.toVerify} ${counts.toVerify === 1 ? "item" : "itens"} a verificar.`
                    : ""}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/manutencoes?status=overdue"
                className="flex items-center gap-3 rounded-2xl bg-white p-4 transition hover:opacity-90 dark:bg-[#1B202E]"
              >
                <ShieldAlert className="h-5 w-5 shrink-0 text-rose-500" />
                <div>
                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {counts.overdue} Vencidos
                  </p>
                  <p className="text-xs text-slate-500">Ação imediata</p>
                </div>
              </Link>

              <Link
                href="/manutencoes?status=warning"
                className="flex items-center gap-3 rounded-2xl bg-white p-4 transition hover:opacity-90 dark:bg-[#1B202E]"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                <div>
                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {counts.warning} Atenção
                  </p>
                  <p className="text-xs text-slate-500">Próx. prazo</p>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Especificações & Ação */}
        <Card>
          <CardHeader>
            <CardTitle>Especificações & Ação</CardTitle>
            <Link
              href="/veiculo"
              title="Ver perfil do veículo"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#1B202E] dark:text-slate-200"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-start gap-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Óleo Motor
                  </p>
                  <p className="line-clamp-2 text-xs leading-snug text-slate-500">
                    {garage.vehicle.oil_spec}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <Gauge className="h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Calibragem
                  </p>
                  <p className="truncate text-xs tabular-nums text-slate-500">
                    {garage.vehicle.tire_pressure_front} /{" "}
                    {garage.vehicle.tire_pressure_rear}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <Car className="h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Placa
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {garage.vehicle.plate || "Não informada"}
                  </p>
                </div>
              </div>

              <Link
                href="/historico"
                className="flex items-center gap-3 rounded-2xl bg-white p-4 transition hover:opacity-90 dark:bg-[#1B202E]"
              >
                <History className="h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Total Gasto
                  </p>
                  <p className="truncate text-xs tabular-nums text-slate-500">
                    {formatCurrency(totalCost)}
                  </p>
                </div>
              </Link>
            </div>

            {topActionItem && (
              <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:bg-[#1B202E]">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-400">
                    Próxima ação recomendada
                  </p>
                  <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                    {topActionItem.name}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                    {topActionItem.status === "to_verify"
                      ? "Histórico não confirmado — inspecionar na oficina"
                      : topActionItem.kmRemaining !== null
                        ? topActionItem.kmRemaining <= 0
                          ? `Passou ${formatKm(Math.abs(topActionItem.kmRemaining))}`
                          : `Faltam ${formatKm(topActionItem.kmRemaining)}`
                        : topActionItem.daysRemaining !== null
                          ? topActionItem.daysRemaining <= 0
                            ? `Venceu há ${Math.abs(topActionItem.daysRemaining)} dias`
                            : `Faltam ${topActionItem.daysRemaining} dias`
                          : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="w-full sm:w-auto shrink-0"
                  onClick={() => openServiceModal(topActionItem)}
                >
                  Registrar
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
