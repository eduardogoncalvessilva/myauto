"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileDown,
  Fuel,
  MapPin,
  Plus,
  Receipt,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { HistoryCharts } from "@/components/HistoryCharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGarage } from "@/context/GarageContext";
import {
  formatCurrency,
  formatDatePtBr,
  formatKm,
} from "@/lib/maintenance-engine";
import { exportMaintenanceDossierPdf } from "@/lib/pdf-export";
import type { FuelKind } from "@/types/maintenance";

type HistoryPeriod = "all" | "year" | "12m";

const FUEL_KIND_LABELS: Record<FuelKind, string> = {
  gasoline: "Gasolina",
  ethanol: "Etanol",
  flex_mix: "Mistura Flex",
};

export default function HistoryPage() {
  const { garage, fuelLogs, deleteFuelLog, setFuelModalOpen, todayIso } =
    useGarage();
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [activeTab, setActiveTab] = useState<string>("services");
  const [chartsOpen, setChartsOpen] = useState(true);

  const cutoffIso = useMemo(() => {
    const [y, m, d] = todayIso.split("-").map(Number);
    const twelveMonthsAgo = new Date(Date.UTC(y - 1, m - 1, d));
    return twelveMonthsAgo.toISOString().slice(0, 10);
  }, [todayIso]);

  const currentYear = todayIso.slice(0, 4);

  const filteredLogs = useMemo(() => {
    if (!garage) return [];
    return [...garage.logs]
      .filter((log) => {
        if (period === "year") return log.service_date.startsWith(currentYear);
        if (period === "12m") return log.service_date >= cutoffIso;
        return true;
      })
      .sort((a, b) => b.service_date.localeCompare(a.service_date));
  }, [garage, period, currentYear, cutoffIso]);

  const filteredFuelLogs = useMemo(() => {
    return [...fuelLogs]
      .filter((log) => {
        if (period === "year") return log.date.startsWith(currentYear);
        if (period === "12m") return log.date >= cutoffIso;
        return true;
      })
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        return d !== 0 ? d : b.odometer_km - a.odometer_km;
      });
  }, [fuelLogs, period, currentYear, cutoffIso]);

  const totalCost = useMemo(
    () => filteredLogs.reduce((acc, log) => acc + (log.cost ?? 0), 0),
    [filteredLogs]
  );

  const avgCost = useMemo(() => {
    const withCost = filteredLogs.filter((l) => l.cost !== null);
    if (withCost.length === 0) return 0;
    return totalCost / withCost.length;
  }, [filteredLogs, totalCost]);

  // Fuel metrics (works cleanly even when user doesn't enter liters!)
  const fuelStats = useMemo(() => {
    const totalFuelSpent = filteredFuelLogs.reduce(
      (acc, l) => acc + l.total_amount,
      0
    );

    // Estimate R$/km from odometer delta across logged fuel-ups
    let costPerKm: number | null = null;
    if (filteredFuelLogs.length >= 2) {
      const sortedAsc = [...filteredFuelLogs].sort(
        (a, b) => a.odometer_km - b.odometer_km
      );
      const kmSpan =
        sortedAsc[sortedAsc.length - 1].odometer_km - sortedAsc[0].odometer_km;
      if (kmSpan > 0) {
        // Sum all fuel after the baseline reading
        const spendAfterFirst = sortedAsc
          .slice(1)
          .reduce((acc, l) => acc + l.total_amount, 0);
        costPerKm = spendAfterFirst / kmSpan;
      }
    }

    // Average km/L when liters + consecutive full tanks exist
    let avgKmPerLiter: number | null = null;
    const fullWithLiters = [...filteredFuelLogs]
      .filter((l) => l.full_tank && l.liters && l.liters > 0)
      .sort((a, b) => a.odometer_km - b.odometer_km);
    if (fullWithLiters.length >= 2) {
      const kmSpan =
        fullWithLiters[fullWithLiters.length - 1].odometer_km -
        fullWithLiters[0].odometer_km;
      const totalLiters = fullWithLiters
        .slice(1)
        .reduce((acc, l) => acc + (l.liters ?? 0), 0);
      if (kmSpan > 0 && totalLiters > 0) {
        avgKmPerLiter = kmSpan / totalLiters;
      }
    }

    return { totalFuelSpent, costPerKm, avgKmPerLiter };
  }, [filteredFuelLogs]);

  if (!garage) return null;

  const periodLabel =
    period === "all"
      ? "Todo o histórico"
      : period === "12m"
        ? "Últimos 12 meses"
        : `Ano ${currentYear}`;

  const handleExportPdf = () => {
    exportMaintenanceDossierPdf({
      vehicle: garage.vehicle,
      logs: filteredLogs,
      periodLabel,
    });
    toast.success("Dossiê PDF gerado", {
      description: `${filteredLogs.length} ${
        filteredLogs.length === 1 ? "serviço exportado" : "serviços exportados"
      }.`,
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Histórico & Custos
          </h1>
          <p className="text-base text-slate-500">
            Serviços realizados, abastecimentos e total investido no veículo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FA] p-1.5 dark:bg-[#131722]">
            {(
              [
                ["all", "Tudo"],
                ["12m", "12 meses"],
                ["year", "Este ano"],
              ] as const
            ).map(([periodKey, label]) => (
              <button
                key={periodKey}
                type="button"
                onClick={() => setPeriod(periodKey)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  period === periodKey
                    ? "bg-slate-900 text-white dark:bg-blue-600"
                    : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-[#1B202E]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setFuelModalOpen(true)}
            className="h-10 rounded-full px-4"
          >
            <Plus className="h-3.5 w-3.5" />
            Abastecer
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleExportPdf}
            className="h-10 rounded-full px-4"
          >
            <FileDown className="h-3.5 w-3.5" />
            Exportar PDF
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="services">
              <Wrench className="h-4 w-4" />
              Serviços ({filteredLogs.length})
            </TabsTrigger>
            <TabsTrigger value="fuel">
              <Fuel className="h-4 w-4" />
              Abastecimentos ({filteredFuelLogs.length})
            </TabsTrigger>
          </TabsList>

          {activeTab === "services" && totalCost > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setChartsOpen((prev) => !prev)}
              className="h-9 rounded-full px-3.5"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {chartsOpen ? "Ocultar gráficos" : "Mostrar gráficos"}
              {chartsOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              )}
            </Button>
          )}
        </div>

        {/* Tab 1: Maintenance Services */}
        <TabsContent value="services" className="space-y-6">
          <Card>
            <CardContent className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3 sm:p-7">
              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Receipt className="h-4 w-4 text-emerald-600" />
                  Total em manutenção
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(totalCost)}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Wrench className="h-4 w-4 text-blue-600" />
                  Serviços registrados
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {filteredLogs.length}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Calendar className="h-4 w-4 text-slate-500" />
                  Ticket médio
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(avgCost)}
                </p>
              </div>
            </CardContent>
          </Card>

          {chartsOpen && (
            <HistoryCharts logs={filteredLogs} items={garage.items} />
          )}

          <Card>
            <CardContent className="space-y-3 p-6 sm:p-7">
              {filteredLogs.length === 0 ? (
                <div className="rounded-2xl bg-white py-14 text-center text-sm text-slate-500 dark:bg-[#1B202E]">
                  Nenhum serviço registrado neste período.
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white p-5 dark:bg-[#1B202E]"
                  >
                    <div className="space-y-1.5">
                      <p className="text-base font-semibold text-slate-900 dark:text-white">
                        {log.item_name}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-4 w-4 text-blue-600" />
                          {formatDatePtBr(log.service_date)}
                        </span>
                        <span className="tabular-nums">
                          {formatKm(log.service_km)}
                        </span>
                        {log.location && (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {log.location}
                          </span>
                        )}
                      </div>
                      {log.notes && (
                        <p className="text-sm text-slate-500">{log.notes}</p>
                      )}
                    </div>

                    {log.cost !== null && (
                      <Badge variant="success" className="tabular-nums">
                        {formatCurrency(log.cost)}
                      </Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Fuel Logs */}
        <TabsContent value="fuel" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#F8F9FA] px-5 py-4 dark:bg-[#131722]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-blue-600 dark:bg-[#1B202E]">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Postos & Rendimento
                </p>
                <p className="text-xs text-slate-500">
                  Compare quantos km cada R$ 100 rendem em cada posto da sua cidade.
                </p>
              </div>
            </div>
            <Link
              href="/postos"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Ver ranking de postos
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <Card>
            <CardContent className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3 sm:p-7">
              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Fuel className="h-4 w-4 text-blue-600" />
                  Total em combustível
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(fuelStats.totalFuelSpent)}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Receipt className="h-4 w-4 text-emerald-600" />
                  Custo estimado / km
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {fuelStats.costPerKm !== null
                    ? `${formatCurrency(fuelStats.costPerKm)}/km`
                    : "—"}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-5 dark:bg-[#1B202E]">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <BarChart3 className="h-4 w-4 text-slate-500" />
                  Média (tanque cheio)
                </div>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                  {fuelStats.avgKmPerLiter !== null
                    ? `${fuelStats.avgKmPerLiter.toFixed(1)} km/L`
                    : "—"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-6 sm:p-7">
              {filteredFuelLogs.length === 0 ? (
                <div className="space-y-3 rounded-2xl bg-white py-14 text-center dark:bg-[#1B202E]">
                  <p className="text-sm text-slate-500">
                    Nenhum abastecimento registrado neste período.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setFuelModalOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                    Registrar primeiro abastecimento
                  </Button>
                </div>
              ) : (
                filteredFuelLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white p-5 dark:bg-[#1B202E]"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-slate-900 dark:text-white">
                          {FUEL_KIND_LABELS[log.fuel_kind]}
                        </p>
                        {log.fuel_kind === "flex_mix" && (
                          <Badge variant="primary" className="tabular-nums">
                            {formatCurrency(log.gasoline_amount ?? 0)} Gas +{" "}
                            {formatCurrency(log.ethanol_amount ?? 0)} Etanol
                          </Badge>
                        )}
                        {log.liters !== null && log.liters !== undefined && (
                          <Badge className="tabular-nums">
                            {log.liters} L
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-4 w-4 text-blue-600" />
                          {formatDatePtBr(log.date)}
                        </span>
                        <span className="tabular-nums">
                          {formatKm(log.odometer_km)}
                        </span>
                        {log.station && (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {log.station}
                          </span>
                        )}
                      </div>
                      {log.notes && (
                        <p className="text-sm text-slate-500">{log.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant="success" className="tabular-nums">
                        {formatCurrency(log.total_amount)}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => deleteFuelLog(log.id)}
                        title="Remover abastecimento"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
