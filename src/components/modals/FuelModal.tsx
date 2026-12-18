"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Fuel,
  LocateFixed,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  findNearestStation,
  getStationBrandStyle,
  STATION_BRANDS,
} from "@/lib/fuel-analytics";
import { getTodayIso } from "@/lib/maintenance-engine";
import type { FuelKind, FuelLog, GasStation } from "@/types/maintenance";

interface FuelModalProps {
  currentKm: number;
  gasStations: GasStation[];
  initialStationId?: string | null;
  onCreateStation: (
    station: Omit<GasStation, "id" | "created_at">
  ) => Promise<GasStation | null>;
  onClose: () => void;
  onSubmit: (payload: Omit<FuelLog, "id" | "vehicle_id">) => Promise<void>;
}

const QUICK_AMOUNTS = [50, 100, 150, 200];
const NONE_STATION_VALUE = "__none__";

export function FuelModal({
  currentKm,
  gasStations,
  initialStationId = null,
  onCreateStation,
  onClose,
  onSubmit,
}: FuelModalProps) {
  const [fuelKind, setFuelKind] = useState<FuelKind>("flex_mix");
  const [totalAmount, setTotalAmount] = useState("100");
  const [gasolineAmount, setGasolineAmount] = useState("50");
  const [ethanolAmount, setEthanolAmount] = useState("50");
  const [odometerKm, setOdometerKm] = useState(String(currentKm));
  const [date, setDate] = useState(getTodayIso());
  const [selectedStationId, setSelectedStationId] = useState<string>(
    initialStationId ?? NONE_STATION_VALUE
  );
  const [gpsDetectedText, setGpsDetectedText] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  // Quick inline station creator
  const [creatingStation, setCreatingStation] = useState(false);
  const [newStationName, setNewStationName] = useState("");
  const [newStationBrand, setNewStationBrand] = useState<string>("Shell");
  const [newStationCity, setNewStationCity] = useState("");
  const [newStationCoords, setNewStationCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [savingStation, setSavingStation] = useState(false);

  const [showDetails, setShowDetails] = useState(false);
  const [pricePerLiter, setPricePerLiter] = useState("");
  const [liters, setLiters] = useState("");
  const [fullTank, setFullTank] = useState(false);
  const [customStationText, setCustomStationText] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasStationsWithGps = gasStations.some(
    (s) => typeof s.latitude === "number" && typeof s.longitude === "number"
  );

  // Passive GPS auto-detect if user already granted geolocation & stations have coordinates
  useEffect(() => {
    if (
      initialStationId ||
      !hasStationsWithGps ||
      typeof navigator === "undefined" ||
      !("geolocation" in navigator) ||
      !("permissions" in navigator)
    ) {
      return;
    }

    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled || status.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            const nearest = findNearestStation(
              gasStations,
              pos.coords.latitude,
              pos.coords.longitude,
              250
            );
            if (nearest) {
              setSelectedStationId(nearest.station.id);
              setGpsDetectedText(
                `Detectado por GPS (~${nearest.meters} m)`
              );
            }
          },
          () => {
            // Silently ignore passive GPS errors
          },
          { timeout: 4000, maximumAge: 60000 }
        );
      })
      .catch(() => {
        // Ignore permissions API unsupported
      });

    return () => {
      cancelled = true;
    };
  }, [gasStations, hasStationsWithGps, initialStationId]);

  const handleManualGpsDetect = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("GPS não disponível neste navegador.");
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        const nearest = findNearestStation(
          gasStations,
          pos.coords.latitude,
          pos.coords.longitude,
          400
        );
        if (nearest) {
          setSelectedStationId(nearest.station.id);
          setGpsDetectedText(`Detectado por GPS (~${nearest.meters} m)`);
          toast.success(`Posto detectado: ${nearest.station.name}`);
        } else {
          toast.info("Nenhum posto cadastrado encontrado perto de você.", {
            description: "Você pode cadastrar este posto com GPS agora.",
          });
        }
      },
      () => {
        setDetectingGps(false);
        toast.error("Não foi possível obter sua localização.");
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleCaptureNewStationGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("GPS não disponível neste navegador.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNewStationCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success("Localização capturada para este posto");
      },
      () => {
        toast.error("Não foi possível capturar o GPS.");
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleInlineCreateStation = async () => {
    if (!newStationName.trim()) {
      toast.error("Informe o nome do posto.");
      return;
    }
    setSavingStation(true);
    try {
      const created = await onCreateStation({
        name: newStationName.trim(),
        brand: newStationBrand,
        city: newStationCity.trim(),
        neighborhood: "",
        notes: "",
        latitude: newStationCoords?.lat ?? null,
        longitude: newStationCoords?.lng ?? null,
      });
      if (created) {
        setSelectedStationId(created.id);
        setCreatingStation(false);
        setNewStationName("");
        setNewStationCity("");
        setNewStationCoords(null);
      }
    } finally {
      setSavingStation(false);
    }
  };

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

    const matchedStation =
      selectedStationId !== NONE_STATION_VALUE
        ? gasStations.find((s) => s.id === selectedStationId) ?? null
        : null;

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
        station: matchedStation ? matchedStation.name : customStationText.trim(),
        station_id: matchedStation ? matchedStation.id : null,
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
                Sem precisar saber os litros — atualiza o odômetro e compara o
                rendimento por posto.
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

          {/* Gas Station Selector (shadcn Select + GPS + inline quick add) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Posto de combustível
              </label>
              <div className="flex items-center gap-2">
                {hasStationsWithGps && (
                  <button
                    type="button"
                    onClick={handleManualGpsDetect}
                    disabled={detectingGps}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
                  >
                    <LocateFixed className="h-3 w-3" />
                    {detectingGps ? "Buscando..." : "Usar GPS"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCreatingStation((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  {creatingStation ? "Fechar" : "Novo posto"}
                </button>
              </div>
            </div>

            <Select
              value={selectedStationId}
              onValueChange={(val) => {
                setSelectedStationId(val);
                setGpsDetectedText(null);
              }}
            >
              <SelectTrigger className="h-11 w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3.5 text-sm font-medium dark:border-slate-800 dark:bg-slate-950">
                <SelectValue placeholder="Selecione o posto..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_STATION_VALUE}>
                  Sem posto / Outro
                </SelectItem>
                {gasStations.map((st) => (
                  <SelectItem key={st.id} value={st.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${getStationBrandStyle(st.brand).dotClass}`}
                      />
                      <span>{st.name}</span>
                      {st.brand && (
                        <span className="text-[11px] text-slate-400">
                          • {st.brand}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {gpsDetectedText && (
              <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <LocateFixed className="h-3 w-3" />
                {gpsDetectedText}
              </p>
            )}

            {creatingStation && (
              <div className="space-y-2.5 rounded-2xl bg-[#F8F9FA] p-3.5 dark:bg-[#1B202E]">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  Cadastrar posto rápido
                </p>
                <Input
                  type="text"
                  placeholder="Nome do posto (ex: Posto Shell Centro)"
                  value={newStationName}
                  onChange={(e) => setNewStationName(e.target.value)}
                  className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newStationBrand}
                    onChange={(e) => setNewStationBrand(e.target.value)}
                    className="h-9 rounded-2xl border-0 bg-white px-3 text-xs font-medium text-slate-800 outline-none dark:bg-[#131722] dark:text-slate-100"
                  >
                    {STATION_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="text"
                    placeholder="Cidade / Bairro"
                    value={newStationCity}
                    onChange={(e) => setNewStationCity(e.target.value)}
                    className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCaptureNewStationGps}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-blue-600 dark:bg-[#131722] dark:text-slate-200 cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5 text-emerald-600" />
                    {newStationCoords
                      ? "GPS salvo!"
                      : "Salvar GPS atual (opcional)"}
                  </button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingStation}
                    onClick={handleInlineCreateStation}
                    className="h-8 rounded-full px-3.5 text-xs"
                  >
                    {savingStation ? "Salvando..." : "Salvar posto"}
                  </Button>
                </div>
              </div>
            )}
          </div>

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
            <span>Detalhes opcionais (preço/L, litros, tanque cheio)</span>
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

              {selectedStationId === NONE_STATION_VALUE && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Nome do posto avulso (opcional)
                  </label>
                  <Input
                    type="text"
                    placeholder="Ex: Posto da estrada"
                    value={customStationText}
                    onChange={(e) => setCustomStationText(e.target.value)}
                    className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fullTank}
                  onChange={(e) => setFullTank(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                Tanque cheio (para calcular km/L exato)
              </label>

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

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/postos"
              onClick={onClose}
              className="text-center text-xs font-semibold text-blue-600 hover:underline sm:text-left dark:text-blue-400"
            >
              Gerenciar postos & ranking →
            </Link>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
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
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
