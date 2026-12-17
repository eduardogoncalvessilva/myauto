"use client";

import React, { useState } from "react";
import { HelpCircle, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  CATEGORY_LABELS,
  getTodayIso,
  HOTSPOT_LABELS,
} from "@/lib/maintenance-engine";
import type {
  HotspotRegion,
  MaintenanceCategory,
  MaintenanceItem,
} from "@/types/maintenance";

interface ItemModalProps {
  item: MaintenanceItem | null;
  vehicleId: string;
  currentKm: number;
  onClose: () => void;
  onSave: (item: MaintenanceItem, isNew: boolean) => void;
  onDelete?: (itemId: string) => void;
}

const DEFAULT_HOTSPOT_BY_CATEGORY: Record<MaintenanceCategory, HotspotRegion> = {
  motor: "engine",
  pneus_freios: "wheels",
  eletrica_cabine: "cabin",
  documentacao: "general",
};

const PART_CODE_PLACEHOLDER: Record<MaintenanceCategory, string> = {
  motor: "Ex: Filtro ACDelco 19347717 / Vela NGK",
  pneus_freios: "Ex: Pneu 185/65 R15 / Pastilha Cobreq",
  eletrica_cabine: "Ex: Bateria 60Ah / Palheta 24\" e 16\"",
  documentacao: "Ex: Nº da apólice ou código de referência",
};

export function ItemModal({
  item,
  vehicleId,
  currentKm,
  onClose,
  onSave,
  onDelete,
}: ItemModalProps) {
  const isNew = item === null;

  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState<MaintenanceCategory>(
    item?.category ?? "motor"
  );
  const [regionHotspot, setRegionHotspot] = useState<HotspotRegion>(
    item?.region_hotspot ?? "engine"
  );
  const [description, setDescription] = useState(item?.description ?? "");
  const [intervalKm, setIntervalKm] = useState(
    item?.interval_km !== null && item?.interval_km !== undefined
      ? String(item.interval_km)
      : ""
  );
  const [intervalMonths, setIntervalMonths] = useState(
    item?.interval_months !== null && item?.interval_months !== undefined
      ? String(item.interval_months)
      : ""
  );
  const [lastServiceKm, setLastServiceKm] = useState(
    String(item?.last_service_km ?? currentKm)
  );
  const [lastServiceDate, setLastServiceDate] = useState(
    item?.last_service_date ?? getTodayIso()
  );
  const [warningKm, setWarningKm] = useState(
    String(item?.warning_km_threshold ?? 1000)
  );
  const [warningDays, setWarningDays] = useState(
    String(item?.warning_days_threshold ?? 30)
  );
  const [estimatedCost, setEstimatedCost] = useState(
    item?.estimated_cost !== null && item?.estimated_cost !== undefined
      ? String(item.estimated_cost)
      : ""
  );
  const [needsVerification, setNeedsVerification] = useState(
    Boolean(item?.needs_verification)
  );
  const [partCode, setPartCode] = useState(item?.part_code ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: MaintenanceCategory) => {
    setCategory(nextCategory);
    if (isNew) {
      setRegionHotspot(DEFAULT_HOTSPOT_BY_CATEGORY[nextCategory]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Informe o nome do item.");
      return;
    }

    const parsedIntervalKm =
      intervalKm.trim() === "" ? null : Number(intervalKm);
    const parsedIntervalMonths =
      intervalMonths.trim() === "" ? null : Number(intervalMonths);

    if (parsedIntervalKm === null && parsedIntervalMonths === null) {
      setError("Defina ao menos um intervalo (por Km ou por Meses).");
      return;
    }
    if (
      (parsedIntervalKm !== null &&
        (!Number.isFinite(parsedIntervalKm) || parsedIntervalKm <= 0)) ||
      (parsedIntervalMonths !== null &&
        (!Number.isFinite(parsedIntervalMonths) || parsedIntervalMonths <= 0))
    ) {
      setError("Os intervalos devem ser números maiores que zero.");
      return;
    }

    const parsedEstimated =
      estimatedCost.trim() === ""
        ? null
        : Number(estimatedCost.replace(",", "."));

    const payload: MaintenanceItem = {
      id: item?.id ?? `item-${Date.now()}`,
      vehicle_id: vehicleId,
      name: name.trim(),
      category,
      region_hotspot: regionHotspot,
      description: description.trim(),
      interval_km:
        parsedIntervalKm !== null ? Math.round(parsedIntervalKm) : null,
      interval_months:
        parsedIntervalMonths !== null ? Math.round(parsedIntervalMonths) : null,
      last_service_km: Math.max(0, Math.round(Number(lastServiceKm) || 0)),
      last_service_date: lastServiceDate,
      warning_km_threshold: Math.max(0, Math.round(Number(warningKm) || 0)),
      warning_days_threshold: Math.max(0, Math.round(Number(warningDays) || 0)),
      estimated_cost:
        parsedEstimated !== null &&
        Number.isFinite(parsedEstimated) &&
        parsedEstimated >= 0
          ? Number(parsedEstimated.toFixed(2))
          : null,
      needs_verification: needsVerification,
      part_code: partCode.trim(),
    };

    onSave(payload, isNew);
  };

  const selectClass =
    "flex h-11 w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <DialogTitle>
              {isNew ? "Novo Item de Manutenção" : "Editar Item"}
            </DialogTitle>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nome do item
            </label>
            <Input
              type="text"
              required
              placeholder="Ex: Óleo do Motor"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as MaintenanceCategory)
                }
                className={selectClass}
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Região no 3D
              </label>
              <select
                value={regionHotspot}
                onChange={(e) =>
                  setRegionHotspot(e.target.value as HotspotRegion)
                }
                className={selectClass}
              >
                {Object.entries(HOTSPOT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Descrição / Especificação
            </label>
            <Input
              type="text"
              placeholder="Ex: 0W20 Dexos 1 (3,75L)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Código / Referência da peça{" "}
              <span className="text-slate-400">(opcional)</span>
            </label>
            <Input
              type="text"
              placeholder={PART_CODE_PLACEHOLDER[category]}
              value={partCode}
              onChange={(e) => setPartCode(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Intervalo (Km)
              </label>
              <Input
                type="number"
                min={1}
                placeholder="Ex: 10000"
                value={intervalKm}
                onChange={(e) => setIntervalKm(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Intervalo (Meses)
              </label>
              <Input
                type="number"
                min={1}
                placeholder="Ex: 12"
                value={intervalMonths}
                onChange={(e) => setIntervalMonths(e.target.value)}
              />
            </div>
          </div>

          {/* Quick toggle: "Não sei quando foi feito" (Used-car onboarding) */}
          <div className="rounded-2xl bg-[#F8F9FA] p-3.5 dark:bg-[#131722]">
            <button
              type="button"
              onClick={() => setNeedsVerification((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <HelpCircle
                  className={`h-4 w-4 shrink-0 ${
                    needsVerification ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"
                  }`}
                />
                Não sei quando foi feito (marcar como A verificar)
              </span>
              <span
                className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
                  needsVerification ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    needsVerification ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
            {needsVerification && (
              <p className="mt-2 text-[11px] leading-relaxed text-indigo-700 dark:text-indigo-300">
                Ideal para carro usado sem histórico. O item fica com status{" "}
                <strong>A verificar</strong> sem gerar atrasos falsos até você
                registrar o serviço.
              </p>
            )}
          </div>

          {!needsVerification && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Último serviço (Km)
                </label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={lastServiceKm}
                  onChange={(e) => setLastServiceKm(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Último serviço (Data)
                </label>
                <Input
                  type="date"
                  required
                  value={lastServiceDate}
                  onChange={(e) => setLastServiceDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Alerta antecipado (Km)
              </label>
              <Input
                type="number"
                min={0}
                value={warningKm}
                onChange={(e) => setWarningKm(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Alerta antecipado (Dias)
              </label>
              <Input
                type="number"
                min={0}
                value={warningDays}
                onChange={(e) => setWarningDays(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Custo estimado (R$){" "}
              <span className="text-slate-400">(opcional — usado na previsão)</span>
            </label>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="Ex: 350,00"
              value={estimatedCost}
              onChange={(e) => setEstimatedCost(e.target.value)}
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            {!isNew && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => onDelete(item.id)}
                className="w-full sm:w-auto"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button type="submit" className="w-full sm:w-auto">
                {isNew ? "Adicionar Item" : "Salvar Alterações"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
