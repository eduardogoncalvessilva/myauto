"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Flame,
  Fuel,
  HelpCircle,
  MessageCircle,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { WorkshopSummaryModal } from "@/components/modals/WorkshopSummaryModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGarage } from "@/context/GarageContext";
import { buildGoogleCalendarUrl } from "@/lib/calendar-link";
import {
  CATEGORY_LABELS,
  formatCurrency,
  formatDatePtBr,
  formatKm,
  HOTSPOT_LABELS,
  STATUS_LABELS,
} from "@/lib/maintenance-engine";
import type {
  HotspotRegion,
  MaintenanceCategory,
  MaintenanceStatus,
} from "@/types/maintenance";

const STATUS_BADGE_VARIANT: Record<
  MaintenanceStatus,
  "success" | "warning" | "danger" | "verify"
> = {
  ok: "success",
  warning: "warning",
  overdue: "danger",
  to_verify: "verify",
};

const PROGRESS_BAR_STYLES: Record<MaintenanceStatus, string> = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  overdue: "bg-rose-500",
  to_verify: "bg-indigo-500",
};

function MaintenanceContent() {
  const searchParams = useSearchParams();
  const initialStatus =
    (searchParams.get("status") as MaintenanceStatus | null) ?? "all";
  const initialRegion =
    (searchParams.get("region") as HotspotRegion | null) ?? null;

  const {
    garage,
    evaluatedItems,
    counts,
    savedContacts,
    openItemModal,
    openServiceModal,
    toggleItemVerification,
  } = useGarage();

  const [selectedHotspot, setSelectedHotspot] = useState<HotspotRegion | null>(
    initialRegion
  );
  const [selectedCategory, setSelectedCategory] = useState<
    MaintenanceCategory | "all"
  >("all");
  const [selectedStatus, setSelectedStatus] = useState<
    MaintenanceStatus | "all"
  >(initialStatus);
  const [searchQuery, setSearchQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(
    Boolean(initialRegion || initialStatus !== "all")
  );
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const activeFiltersCount =
    (selectedHotspot ? 1 : 0) +
    (selectedCategory !== "all" ? 1 : 0) +
    (selectedStatus !== "all" ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedItems.filter((item) => {
      if (selectedHotspot && item.region_hotspot !== selectedHotspot)
        return false;
      if (selectedCategory !== "all" && item.category !== selectedCategory)
        return false;
      if (selectedStatus !== "all" && item.status !== selectedStatus)
        return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !(item.part_code ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    evaluatedItems,
    selectedHotspot,
    selectedCategory,
    selectedStatus,
    searchQuery,
  ]);

  const budgetForecast = useMemo(() => {
    let overdueTotal = 0;
    let warningTotal = 0;
    let estimatedCount = 0;
    for (const item of evaluatedItems) {
      if (
        item.status === "ok" ||
        item.status === "to_verify" ||
        !item.estimated_cost
      )
        continue;
      estimatedCount++;
      if (item.status === "overdue") overdueTotal += item.estimated_cost;
      else if (item.status === "warning") warningTotal += item.estimated_cost;
    }
    return {
      overdueTotal,
      warningTotal,
      combinedTotal: overdueTotal + warningTotal,
      estimatedCount,
    };
  }, [evaluatedItems]);

  if (!garage) return null;

  const handleCopyPartCode = async (itemId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(itemId);
      toast.success("Código copiado", { description: code });
      setTimeout(() => setCopiedCodeId(null), 1800);
    } catch {
      toast.error("Não foi possível copiar o código.");
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Manutenções Preventivas
            </h1>
            {garage.vehicle.usage_profile === "severe" && (
              <Link href="/veiculo">
                <Badge variant="warning">
                  <Flame className="h-3.5 w-3.5" />
                  Uso severo (50%)
                </Badge>
              </Link>
            )}
          </div>
          <p className="text-base text-slate-500">
            Controle por quilometragem e tempo (vence o que chegar primeiro).
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className="flex-1 rounded-2xl sm:flex-none"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {filtersOpen ? "Ocultar filtros" : "Mostrar filtros"}
            {activeFiltersCount > 0 && (
              <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeFiltersCount}
              </span>
            )}
            {filtersOpen ? (
              <ChevronUp className="h-4 w-4 text-slate-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-500" />
            )}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setSummaryOpen(true)}
            className="flex-1 rounded-2xl text-emerald-700 hover:bg-emerald-50 sm:flex-none dark:text-emerald-400 dark:hover:bg-emerald-500/15"
          >
            <MessageCircle className="h-4 w-4" />
            Resumo p/ Oficina
          </Button>

          <Button
            type="button"
            onClick={() => openItemModal(null)}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Novo Item
          </Button>
        </div>
      </div>

      {/* Collapsible Filters Block — positioned directly below header for instant mobile visibility */}
      {filtersOpen && (
        <Card>
          <CardContent className="space-y-4 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Buscar item, especificação ou código..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-0 bg-white pl-11 dark:bg-[#1B202E]"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(
                    e.target.value as MaintenanceCategory | "all"
                  )
                }
                aria-label="Filtrar por categoria"
                className="h-11 w-full rounded-2xl border-0 bg-white px-4 text-sm font-medium text-slate-700 outline-none sm:w-auto dark:bg-[#1B202E] dark:text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={selectedHotspot ?? "all"}
                onChange={(e) =>
                  setSelectedHotspot(
                    e.target.value === "all"
                      ? null
                      : (e.target.value as HotspotRegion)
                  )
                }
                aria-label="Filtrar por região"
                className="h-11 w-full rounded-2xl border-0 bg-white px-4 text-sm font-medium text-slate-700 outline-none sm:w-auto dark:bg-[#1B202E] dark:text-slate-200"
              >
                <option value="all">Todas regiões 3D</option>
                {Object.entries(HOTSPOT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Single-line scrollable status chips on mobile */}
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(
                [
                  ["all", `Todos (${evaluatedItems.length})`],
                  ["overdue", `Vencidos (${counts.overdue})`],
                  ["warning", `Atenção (${counts.warning})`],
                  ["to_verify", `A verificar (${counts.toVerify})`],
                  ["ok", `Em dia (${counts.ok})`],
                ] as const
              ).map(([statusKey, label]) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setSelectedStatus(statusKey)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    selectedStatus === statusKey
                      ? "bg-slate-900 text-white dark:bg-blue-600"
                      : "bg-white text-slate-600 hover:bg-slate-200/60 dark:bg-[#1B202E] dark:text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Budget Forecast Strip (Upcoming Estimated Costs) */}
      {budgetForecast.combinedTotal > 0 && (
        <Card>
          <CardContent className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3 sm:p-6">
            <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-blue-600" />
                Previsão total (próximos prazos)
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {formatCurrency(budgetForecast.combinedTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Baseado em {budgetForecast.estimatedCount}{" "}
                {budgetForecast.estimatedCount === 1
                  ? "item com valor estimado"
                  : "itens com valor estimado"}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Imediato (Vencidos)
              </span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {formatCurrency(budgetForecast.overdueTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Itens já fora do prazo
              </p>
            </div>

            <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Em breve (Atenção)
              </span>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {formatCurrency(budgetForecast.warningTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Próximos do vencimento
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Items Grid */}
      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-slate-500">
            Nenhum item encontrado com os filtros atuais.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredItems.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex h-full flex-col justify-between gap-5 p-6 sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </h2>
                    <Badge variant={STATUS_BADGE_VARIANT[item.status]}>
                      {STATUS_LABELS[item.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {CATEGORY_LABELS[item.category]} •{" "}
                    {HOTSPOT_LABELS[item.region_hotspot]}
                  </p>
                  {item.description && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.description}
                    </p>
                  )}

                  {/* Part Code / Reference Pill with 1-click Copy */}
                  {item.part_code?.trim() && (
                    <div className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs text-slate-700 dark:bg-[#1B202E] dark:text-slate-200">
                      <Tag className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="truncate font-mono text-[11px] font-medium">
                        {item.part_code}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyPartCode(item.id, item.part_code ?? "")
                        }
                        title="Copiar código da peça"
                        className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-500/15 cursor-pointer"
                      >
                        {copiedCodeId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {item.status === "to_verify" ? (
                    <div className="rounded-2xl bg-indigo-50/70 p-4 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
                      <p className="font-semibold">
                        Histórico ainda não confirmado
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed opacity-85">
                        Peça para a oficina inspecionar na próxima revisão ou
                        clique em <strong>Registrar</strong> quando fizer o
                        serviço.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {item.effectiveIntervalKm !== null &&
                        item.kmRemaining !== null && (
                          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                            <div className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1.5 text-slate-500">
                                <Fuel className="h-3.5 w-3.5" />
                                {formatKm(item.effectiveIntervalKm)}
                                {item.isSevereAdjusted && (
                                  <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                    (sev.)
                                  </span>
                                )}
                              </span>
                              <span
                                className={`font-semibold tabular-nums ${
                                  item.kmRemaining <= 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : item.kmRemaining <=
                                        item.warning_km_threshold
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-slate-900 dark:text-slate-200"
                                }`}
                              >
                                {item.kmRemaining <= 0
                                  ? `-${formatKm(Math.abs(item.kmRemaining))}`
                                  : formatKm(item.kmRemaining)}
                              </span>
                            </div>
                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F8F9FA] dark:bg-[#131722]">
                              <div
                                className={`h-full rounded-full ${
                                  PROGRESS_BAR_STYLES[
                                    item.kmRemaining <= 0
                                      ? "overdue"
                                      : item.kmRemaining <=
                                          item.warning_km_threshold
                                        ? "warning"
                                        : "ok"
                                  ]
                                }`}
                                style={{
                                  width: `${Math.min(100, item.kmProgress ?? 0)}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}

                      {item.effectiveIntervalMonths !== null &&
                        item.daysRemaining !== null && (
                          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                            <div className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1.5 text-slate-500">
                                <Clock className="h-3.5 w-3.5" />
                                {item.effectiveIntervalMonths}{" "}
                                {item.effectiveIntervalMonths === 1
                                  ? "mês"
                                  : "meses"}
                                {item.isSevereAdjusted && (
                                  <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                    (sev.)
                                  </span>
                                )}
                              </span>
                              <span
                                className={`font-semibold tabular-nums ${
                                  item.daysRemaining <= 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : item.daysRemaining <=
                                        item.warning_days_threshold
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-slate-900 dark:text-slate-200"
                                }`}
                              >
                                {item.daysRemaining <= 0
                                  ? `-${Math.abs(item.daysRemaining)}d`
                                  : `${item.daysRemaining}d`}
                              </span>
                            </div>
                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F8F9FA] dark:bg-[#131722]">
                              <div
                                className={`h-full rounded-full ${
                                  PROGRESS_BAR_STYLES[
                                    item.daysRemaining <= 0
                                      ? "overdue"
                                      : item.daysRemaining <=
                                          item.warning_days_threshold
                                        ? "warning"
                                        : "ok"
                                  ]
                                }`}
                                style={{
                                  width: `${Math.min(100, item.dateProgress ?? 0)}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs tabular-nums text-slate-500">
                      {item.status === "to_verify"
                        ? "Sem histórico registrado"
                        : `Última: ${formatKm(item.last_service_km)} • ${formatDatePtBr(item.last_service_date)}`}
                      {item.estimated_cost
                        ? ` • Est. ${formatCurrency(item.estimated_cost)}`
                        : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleItemVerification(
                            item,
                            item.status !== "to_verify"
                          )
                        }
                        title={
                          item.status === "to_verify"
                            ? "Restaurar contagem por prazo"
                            : "Não sei quando foi feito (marcar como A verificar)"
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-xl transition cursor-pointer ${
                          item.status === "to_verify"
                            ? "bg-indigo-600 text-white hover:bg-indigo-700"
                            : "bg-white text-indigo-600 hover:bg-indigo-600 hover:text-white dark:bg-[#1B202E] dark:text-indigo-400 dark:hover:bg-indigo-600 dark:hover:text-white"
                        }`}
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>

                      {item.nextDueDate && (
                        <a
                          href={buildGoogleCalendarUrl({
                            title: `Manutenção: ${item.name} (${garage.vehicle.brand} ${garage.vehicle.model})`,
                            dateIso: item.nextDueDate,
                            details: `${item.description || item.name} — Agendado via MyAuto.`,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Adicionar prazo ao Google Agenda"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-blue-600 transition hover:bg-blue-600 hover:text-white dark:bg-[#1B202E] dark:text-blue-400 dark:hover:bg-blue-600 dark:hover:text-white"
                        >
                          <CalendarPlus className="h-4 w-4" />
                        </a>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-0 bg-white dark:bg-[#1B202E]"
                        onClick={() => openItemModal(item)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openServiceModal(item)}
                      >
                        Registrar
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {summaryOpen && (
        <WorkshopSummaryModal
          vehicle={garage.vehicle}
          items={evaluatedItems}
          contacts={savedContacts}
          onClose={() => setSummaryOpen(false)}
        />
      )}
    </div>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense fallback={null}>
      <MaintenanceContent />
    </Suspense>
  );
}
