"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Fuel } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getTodayIso } from "@/lib/maintenance-engine";
import type { FuelKind, FuelLog } from "@/types/maintenance";

interface FuelModalProps {
  currentKm: number;
  onClose: () => void;
  onSubmit: (payload: Omit<FuelLog, "id" | "vehicle_id">) => Promise<void>;
}

const QUICK_AMOUNTS = [50, 100, 150, 200];

export function FuelModal({ currentKm, onClose, onSubmit }: FuelModalProps) {
  const [fuelKind, setFuelKind] = useState<FuelKind>("flex_mix");
  const [totalAmount, setTotalAmount] = useState("100");
  const [gasolineAmount, setGasolineAmount] = useState("50");
  const [ethanolAmount, setEthanolAmount] = useState("50");
  const [odometerKm, setOdometerKm] = useState(String(currentKm));
  const [date, setDate] = useState(getTodayIso());
  const [showDetails, setShowDetails] = useState(false);
  const [pricePerLiter, setPricePerLiter] = useState("");
  const [liters, setLiters] = useState("");
  const [fullTank, setFullTank] = useState(false);
  const [station, setStation] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleQuickAmount = (val: number) => {
    setTotalAmount(String(val));
    if (fuelKind === "flex_mix") {
      const half = String(val / 2);
      setGasolineAmount(half);
      setEthanolAmount(half);
    }
  };

  const handleTotalChange = (raw: string) => {
    setTotalAmount(raw);
    const num = Number(raw.replace(",", "."));
    if (fuelKind === "flex_mix" && Number.isFinite(num) && num >= 0) {
      const half = Number((num / 2).toFixed(2));
      setGasolineAmount(String(half));
      setEthanolAmount(String(Number((num - half).toFixed(2))));
    }
  };

  const handleSplitChange = (which: "gas" | "eth", raw: string) => {
    const nextGas = which === "gas" ? raw : gasolineAmount;
    const nextEth = which === "eth" ? raw : ethanolAmount;
    if (which === "gas") setGasolineAmount(raw);
    else setEthanolAmount(raw);

    const g = Number(nextGas.replace(",", ".")) || 0;
    const e = Number(nextEth.replace(",", ".")) || 0;
    setTotalAmount(String(Number((g + e).toFixed(2))));
  };

  const parsedTotal = Number(totalAmount.replace(",", ".")) || 0;
  const parsedPrice = Number(pricePerLiter.replace(",", ".")) || 0;
  const computedLiters =
    liters.trim() !== ""
      ? Number(liters.replace(",", "."))
      : parsedPrice > 0 && parsedTotal > 0
        ? Number((parsedTotal / parsedPrice).toFixed(2))
        : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedKm = Number(odometerKm);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setError("Informe o valor abastecido.");
      return;
    }
    if (!Number.isFinite(parsedKm) || parsedKm < 0) {
      setError("Informe uma quilometragem válida.");
      return;
    }

    setSaving(true);
    try {
      const gasVal =
        fuelKind === "flex_mix"
          ? Number(gasolineAmount.replace(",", ".")) || 0
          : fuelKind === "gasoline"
            ? parsedTotal
            : null;
      const ethVal =
        fuelKind === "flex_mix"
          ? Number(ethanolAmount.replace(",", ".")) || 0
          : fuelKind === "ethanol"
            ? parsedTotal
            : null;

      await onSubmit({
        date,
        odometer_km: Math.round(parsedKm),
        fuel_kind: fuelKind,
        total_amount: Number(parsedTotal.toFixed(2)),
        gasoline_amount: gasVal,
        ethanol_amount: ethVal,
        price_per_liter: parsedPrice > 0 ? parsedPrice : null,
        liters:
          computedLiters !== null && Number.isFinite(computedLiters)
            ? computedLiters
            : null,
        full_tank: fullTank,
        station: station.trim(),
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Fuel className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Abastecimento Rápido</DialogTitle>
              <DialogDescription>
                Sem precisar saber os litros — atualiza o odômetro
                automaticamente.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1-tap Fuel Type Selector */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["flex_mix", "Mistura Flex"],
                ["gasoline", "Gasolina"],
                ["ethanol", "Etanol"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFuelKind(key)}
                className={`rounded-2xl py-2.5 text-xs font-semibold transition cursor-pointer ${
                  fuelKind === key
                    ? "bg-blue-600 text-white"
                    : "bg-[#F8F9FA] text-slate-600 hover:bg-slate-200/70 dark:bg-[#1B202E] dark:text-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 1-tap Quick Value Chips */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Valor total (R$)
              </label>
              <div className="flex items-center gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickAmount(amt)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                      Number(totalAmount) === amt
                        ? "bg-slate-900 text-white dark:bg-blue-600"
                        : "bg-[#F8F9FA] text-slate-600 hover:bg-slate-200/70 dark:bg-[#1B202E] dark:text-slate-300"
                    }`}
                  >
                    R$ {amt}
                  </button>
                ))}
              </div>
            </div>

            <Input
              type="text"
              inputMode="decimal"
              required
              value={totalAmount}
              onChange={(e) => handleTotalChange(e.target.value)}
              className="text-lg font-semibold tabular-nums"
            />
          </div>

          {/* Flex Mix Split (default 50/50) */}
          {fuelKind === "flex_mix" && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#F8F9FA] p-3 dark:bg-[#1B202E]">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Gasolina (R$)
                </label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={gasolineAmount}
                  onChange={(e) => handleSplitChange("gas", e.target.value)}
                  className="h-9 border-0 bg-white text-sm font-semibold tabular-nums dark:bg-[#131722]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Etanol (R$)
                </label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={ethanolAmount}
                  onChange={(e) => handleSplitChange("eth", e.target.value)}
                  className="h-9 border-0 bg-white text-sm font-semibold tabular-nums dark:bg-[#131722]"
                />
              </div>
            </div>
          )}

          {/* Odometer & Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Odômetro atual (km)
              </label>
              <Input
                type="number"
                required
                min={0}
                value={odometerKm}
                onChange={(e) => setOdometerKm(e.target.value)}
                className="font-semibold tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Data
              </label>
              <Input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          {/* Optional Details Toggle */}
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#F8F9FA] px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200/60 dark:bg-[#1B202E] dark:text-slate-300 cursor-pointer"
          >
            <span>Detalhes opcionais (preço/L, litros, posto)</span>
            {showDetails ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showDetails && (
            <div className="space-y-3 rounded-2xl bg-[#F8F9FA] p-3.5 dark:bg-[#1B202E]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Preço por litro (R$)
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="Ex: 5,89"
                    value={pricePerLiter}
                    onChange={(e) => setPricePerLiter(e.target.value)}
                    className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Litros{" "}
                    {computedLiters !== null && liters === ""
                      ? `(calc: ${computedLiters}L)`
                      : "(opcional)"}
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder={
                      computedLiters !== null
                        ? String(computedLiters)
                        : "Opcional"
                    }
                    value={liters}
                    onChange={(e) => setLiters(e.target.value)}
                    className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Posto (opcional)
                  </label>
                  <Input
                    type="text"
                    placeholder="Ex: Posto Shell"
                    value={station}
                    onChange={(e) => setStation(e.target.value)}
                    className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                  />
                </div>

                <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fullTank}
                    onChange={(e) => setFullTank(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Tanque cheio (para km/L exato)
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">
                  Observação
                </label>
                <Input
                  type="text"
                  placeholder="Opcional"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? "Salvando..." : "Salvar Abastecimento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
