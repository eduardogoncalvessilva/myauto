"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Check,
  Compass,
  ExternalLink,
  Fuel,
  Link2,
  Loader2,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useGarage } from "@/context/GarageContext";
import {
  buildMapsDirectionsUrl,
  computeStationAnalytics,
  getStationBrandStyle,
  normalizeOsmBrand,
  type OsmGasStationResult,
  resolveGoogleMapsInput,
  searchStationsViaApi,
  STATION_BRANDS,
} from "@/lib/fuel-analytics";
import {
  formatCurrency,
  formatDatePtBr,
  formatKm,
} from "@/lib/maintenance-engine";
import type { FuelKind, GasStation } from "@/types/maintenance";

const FUEL_FILTER_OPTIONS: { key: FuelKind | "all"; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "flex_mix", label: "Mistura Flex" },
  { key: "gasoline", label: "Gasolina" },
  { key: "ethanol", label: "Etanol" },
];

export default function GasStationsPage() {
  const {
    garage,
    fuelLogs,
    gasStations,
    addGasStation,
    updateGasStation,
    deleteGasStation,
    openFuelModalWithStation,
  } = useGarage();

  const [fuelFilter, setFuelFilter] = useState<FuelKind | "all">("all");
  const [inspectedStationKey, setInspectedStationKey] = useState<string>("");

  // Add / Edit Station form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState<string>("Shell");
  const [city, setCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [notes, setNotes] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [mapsLinkInput, setMapsLinkInput] = useState("");
  const [resolvingLink, setResolvingLink] = useState(false);
  const [capturingGps, setCapturingGps] = useState(false);
  const [saving, setSaving] = useState(false);

  // OpenStreetMap discovery panel state
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [discoverCityQuery, setDiscoverCityQuery] = useState("");
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverResults, setDiscoverResults] = useState<OsmGasStationResult[]>(
    []
  );
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [addedOsmIds, setAddedOsmIds] = useState<string[]>([]);

  const analytics = useMemo(
    () =>
      computeStationAnalytics(fuelLogs, gasStations, {
        fuelKindFilter: fuelFilter,
        vehicleType: garage?.vehicle.vehicle_type ?? "car",
      }),
    [fuelLogs, gasStations, fuelFilter, garage?.vehicle.vehicle_type]
  );

  const chartData = useMemo(
    () =>
      analytics.summaries
        .filter((s) => s.avgKmPer100 !== null)
        .map((s) => ({
          key: s.stationKey,
          name:
            s.stationName.length > 14
              ? `${s.stationName.slice(0, 13)}…`
              : s.stationName,
          fullName: s.stationName,
          brand: s.brand || "Bandeira Branca",
          colorHex: getStationBrandStyle(s.brand).chartHex,
          kmPer100: s.avgKmPer100 ?? 0,
          costPerKm: s.avgCostPerKm ?? 0,
          cycles: s.validCycleCount,
          isBest: analytics.bestStation?.stationKey === s.stationKey,
        })),
    [analytics]
  );

  const effectiveInspectedKey =
    inspectedStationKey &&
    analytics.summaries.some((s) => s.stationKey === inspectedStationKey)
      ? inspectedStationKey
      : analytics.bestStation?.stationKey ??
        analytics.summaries[0]?.stationKey ??
        "";

  const inspectedSummary = useMemo(
    () =>
      analytics.summaries.find((s) => s.stationKey === effectiveInspectedKey) ??
      null,
    [analytics.summaries, effectiveInspectedKey]
  );

  const summaryByStationId = useMemo(() => {
    const map = new Map<string, (typeof analytics.summaries)[number]>();
    for (const s of analytics.summaries) {
      if (s.stationId) map.set(s.stationId, s);
    }
    return map;
  }, [analytics]);

  if (!garage) return null;

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setBrand("Shell");
    setCity("");
    setNeighborhood("");
    setNotes("");
    setLatitude(null);
    setLongitude(null);
    setMapsLinkInput("");
    setFormOpen(false);
  };

  const openEditForm = (station: GasStation) => {
    setEditingId(station.id);
    setName(station.name);
    setBrand(station.brand || "Shell");
    setCity(station.city);
    setNeighborhood(station.neighborhood);
    setNotes(station.notes);
    setLatitude(station.latitude ?? null);
    setLongitude(station.longitude ?? null);
    setMapsLinkInput("");
    setFormOpen(true);
  };

  const handleMapsLinkChange = async (raw: string) => {
    setMapsLinkInput(raw);
    const trimmed = raw.trim();
    if (!trimmed) return;

    const looksLikeShortLink = /https?:\/\/[^\s]*(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(
      trimmed
    );
    if (looksLikeShortLink) {
      setResolvingLink(true);
    }

    try {
      const resolved = await resolveGoogleMapsInput(trimmed);
      if (resolved) {
        setLatitude(resolved.lat);
        setLongitude(resolved.lng);
        if (resolved.placeName && !name.trim()) {
          setName(resolved.placeName);
          const detectedBrand = normalizeOsmBrand(
            resolved.placeName,
            resolved.placeName
          );
          if (detectedBrand !== "Bandeira Branca") {
            setBrand(detectedBrand);
          }
        }
        toast.success("Coordenadas extraídas do Google Maps!", {
          description: resolved.placeName
            ? `${resolved.placeName} (${resolved.lat}, ${resolved.lng})`
            : `${resolved.lat}, ${resolved.lng}`,
        });
      } else if (looksLikeShortLink) {
        toast.error("Não foi possível ler esse link curto.", {
          description:
            "Tente copiar as coordenadas tocando e segurando no pino do Google Maps.",
        });
      }
    } catch {
      if (looksLikeShortLink) {
        toast.error("Tempo esgotado ao resolver o link do Google Maps.");
      }
    } finally {
      setResolvingLink(false);
    }
  };

  const handleDiscoverByGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("GPS não disponível neste dispositivo.");
      return;
    }
    setDiscoverLoading(true);
    setDiscoverError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { stations: found, error } = await searchStationsViaApi({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setDiscoverResults(found);
          if (error) {
            setDiscoverError(error);
          } else if (found.length === 0) {
            setDiscoverError(
              "Nenhum posto encontrado no OpenStreetMap em um raio de 5 km. Tente buscar pelo nome da cidade ou colar o link do Google Maps."
            );
          }
        } catch {
          setDiscoverError(
            "Serviço do OpenStreetMap indisponível no momento. Você pode cadastrar colando o link do Google Maps."
          );
        } finally {
          setDiscoverLoading(false);
        }
      },
      () => {
        setDiscoverLoading(false);
        setDiscoverError(
          "Permissão de GPS negada. Digite o nome da sua cidade abaixo para buscar."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleDiscoverByCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discoverCityQuery.trim()) return;
    setDiscoverLoading(true);
    setDiscoverError(null);
    try {
      const { stations: found, error } = await searchStationsViaApi({
        city: discoverCityQuery.trim(),
      });
      setDiscoverResults(found);
      if (error) {
        setDiscoverError(error);
      } else if (found.length === 0) {
        setDiscoverError(
          "Nenhum posto mapeado no OpenStreetMap nessa região. Você pode cadastrar colando o link do Google Maps."
        );
      }
    } catch {
      setDiscoverError(
        "Erro ao consultar o OpenStreetMap agora. Tente novamente ou cole o link do Google Maps."
      );
    } finally {
      setDiscoverLoading(false);
    }
  };

  const handleAddFromOsm = async (osm: OsmGasStationResult) => {
    await addGasStation({
      name: osm.name,
      brand: osm.brand,
      city: osm.city,
      neighborhood: osm.neighborhood,
      notes: osm.street ? `Endereço: ${osm.street}` : "",
      latitude: osm.latitude,
      longitude: osm.longitude,
    });
    setAddedOsmIds((prev) => [...prev, osm.osmId]);
  };

  const handleCaptureGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("GPS não disponível neste dispositivo.");
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCapturingGps(false);
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        toast.success("Coordenadas GPS capturadas!");
      },
      () => {
        setCapturingGps(false);
        toast.error("Não foi possível obter a localização atual.");
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleSubmitStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Informe o nome do posto.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateGasStation({
          id: editingId,
          name: name.trim(),
          brand,
          city: city.trim(),
          neighborhood: neighborhood.trim(),
          notes: notes.trim(),
          latitude,
          longitude,
        });
      } else {
        await addGasStation({
          name: name.trim(),
          brand,
          city: city.trim(),
          neighborhood: neighborhood.trim(),
          notes: notes.trim(),
          latitude,
          longitude,
        });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Postos & Rendimento
          </h1>
          <p className="text-base text-slate-500">
            Compare quantos km cada R$ 100 rendem em cada posto para o seu{" "}
            {garage.vehicle.brand} {garage.vehicle.model}.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDiscoverOpen((prev) => !prev)}
            className="flex-1 rounded-2xl sm:flex-none"
          >
            <Compass className="h-4 w-4 text-blue-600" />
            Buscar na cidade
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => openFuelModalWithStation(null)}
            className="flex-1 rounded-2xl sm:flex-none"
          >
            <Fuel className="h-4 w-4" />
            Abastecer
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (formOpen && !editingId) {
                resetForm();
              } else {
                resetForm();
                setFormOpen(true);
              }
            }}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Novo Posto
          </Button>
        </div>
      </div>

      {/* OpenStreetMap Nearby / City Discovery Card */}
      {discoverOpen && (
        <Card>
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-blue-600" />
                <CardTitle>Descobrir Postos na Cidade (OpenStreetMap)</CardTitle>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Busca gratuita com coordenadas GPS já preenchidas. Se faltar
                algum posto, cadastre manualmente colando o link do Google Maps.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiscoverOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 hover:text-slate-900 dark:bg-[#1B202E] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="secondary"
                disabled={discoverLoading}
                onClick={handleDiscoverByGps}
                className="rounded-2xl bg-white hover:bg-blue-50 dark:bg-[#1B202E]"
              >
                {discoverLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LocateFixed className="h-4 w-4 text-emerald-600" />
                )}
                Perto de mim (GPS)
              </Button>

              <form
                onSubmit={handleDiscoverByCity}
                className="flex flex-1 items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="text"
                    placeholder="Ou digite sua cidade (ex: Sorocaba, SP)..."
                    value={discoverCityQuery}
                    onChange={(e) => setDiscoverCityQuery(e.target.value)}
                    className="border-0 bg-white pl-10 dark:bg-[#1B202E]"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={discoverLoading}
                  className="h-11 rounded-2xl px-4"
                >
                  Buscar
                </Button>
              </form>
            </div>

            {discoverError && (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                {discoverError}
              </p>
            )}

            {discoverResults.length > 0 && (
              <div className="grid max-h-72 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {discoverResults.map((osm) => {
                  const alreadyAdded =
                    addedOsmIds.includes(osm.osmId) ||
                    gasStations.some(
                      (s) =>
                        s.name.toLowerCase() === osm.name.toLowerCase() ||
                        (typeof s.latitude === "number" &&
                          typeof s.longitude === "number" &&
                          Math.abs(s.latitude - osm.latitude) < 0.0005 &&
                          Math.abs(s.longitude - osm.longitude) < 0.0005)
                    );
                  const distLabel =
                    osm.distanceMeters < 1000
                      ? `${osm.distanceMeters} m`
                      : `${(osm.distanceMeters / 1000).toFixed(1)} km`;

                  return (
                    <div
                      key={osm.osmId}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {osm.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {[osm.brand, osm.neighborhood, distLabel]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={alreadyAdded ? "secondary" : "default"}
                        disabled={alreadyAdded}
                        onClick={() => void handleAddFromOsm(osm)}
                        className="h-8 shrink-0 rounded-xl px-3 text-xs"
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Salvo
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Adicionar
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Station Dialog */}
      <Dialog open={formOpen} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle>
                  {editingId ? "Editar Posto" : "Novo Posto de Combustível"}
                </DialogTitle>
                <DialogDescription>
                  Cadastre os dados do posto e cole o link do Google Maps ou
                  salve o GPS atual.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmitStation} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nome do posto
                </label>
                <Input
                  type="text"
                  required
                  placeholder="Ex: Posto Décio Rodovia"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Bandeira
                </label>
                <div className="relative flex items-center">
                  <span
                    className={`pointer-events-none absolute left-3.5 h-2.5 w-2.5 rounded-full ${getStationBrandStyle(brand).dotClass}`}
                  />
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="flex h-11 w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 pl-8 pr-4 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
                  >
                    {STATION_BRANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Cidade
                </label>
                <Input
                  type="text"
                  placeholder="Ex: Ituiutaba"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Bairro / Referência
                </label>
                <Input
                  type="text"
                  placeholder="Ex: Centro, Av. 17"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Link do Google Maps ou coordenadas{" "}
                <span className="text-slate-400">
                  (opcional — extrai GPS exato)
                </span>
              </label>
              <div className="relative">
                {resolvingLink ? (
                  <Loader2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-blue-600" />
                ) : (
                  <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                )}
                <Input
                  type="text"
                  placeholder="Cole maps.app.goo.gl, URL do Maps ou -18.969, -49.463"
                  value={mapsLinkInput}
                  onChange={(e) => void handleMapsLinkChange(e.target.value)}
                  className="pl-10 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Observações (opcional)
              </label>
              <Input
                type="text"
                placeholder="Ex: Desconto no app, etanol bom, aberto 24h"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#F8F9FA] p-3 dark:bg-[#131722]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={capturingGps}
                onClick={handleCaptureGps}
                className="border-0 bg-white dark:bg-[#1B202E]"
              >
                <LocateFixed className="h-4 w-4 text-emerald-600" />
                {capturingGps
                  ? "Obtendo GPS..."
                  : latitude !== null
                    ? "Atualizar GPS atual"
                    : "Salvar GPS atual"}
              </Button>
              {latitude !== null && longitude !== null ? (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  GPS salvo ({latitude.toFixed(4)}, {longitude.toFixed(4)})
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Usado para selecionar o posto automaticamente ao abastecer.
                </span>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto"
              >
                {saving
                  ? "Salvando..."
                  : editingId
                    ? "Salvar Alterações"
                    : "Cadastrar Posto"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Fuel Type Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FA] p-1.5 dark:bg-[#131722]">
          {FUEL_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFuelFilter(opt.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                fuelFilter === opt.key
                  ? "bg-slate-900 text-white dark:bg-blue-600"
                  : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-[#1B202E]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500">
          O rendimento de cada abastecimento é medido pela distância rodada até
          o próximo registro.
        </p>
      </div>

      {/* KPI Strip */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3 sm:p-6">
          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Award className="h-4 w-4" />
              Melhor rendimento
            </div>
            <p className="mt-1.5 truncate text-lg font-semibold text-slate-950 dark:text-white">
              {analytics.bestStation?.stationName ?? "Aguardando ciclos"}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-slate-500">
              {analytics.bestStation?.avgKmPer100
                ? `${analytics.bestStation.avgKmPer100} km / R$ 100 • ${formatCurrency(analytics.bestStation.avgCostPerKm ?? 0)}/km`
                : "Registre 2+ abastecimentos para comparar"}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              <TrendingUp className="h-4 w-4" />
              Ganho vs. pior posto
            </div>
            <p className="mt-1.5 text-lg font-semibold tabular-nums text-slate-950 dark:text-white">
              {analytics.savingsPer100KmDiff !== null &&
              analytics.savingsPer100KmDiff > 0
                ? `+${analytics.savingsPer100KmDiff} km / R$ 100`
                : "—"}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {analytics.worstStation
                ? `Comparado a ${analytics.worstStation.stationName}`
                : "Compare ao menos 2 postos"}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Fuel className="h-4 w-4 text-slate-500" />
              Posto mais usado
            </div>
            <p className="mt-1.5 truncate text-lg font-semibold text-slate-950 dark:text-white">
              {analytics.mostUsedStation?.stationName ?? "—"}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-slate-500">
              {analytics.mostUsedStation
                ? `${analytics.mostUsedStation.fillCount} ${
                    analytics.mostUsedStation.fillCount === 1
                      ? "abastecimento"
                      : "abastecimentos"
                  } • ${formatCurrency(analytics.mostUsedStation.totalSpent)}`
                : "Nenhum abastecimento vinculado"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Comparative Chart + Individual Station Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bar Chart: km per R$ 100 */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Rendimento por Posto (km a cada R$ 100)</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                Quanto maior a barra, mais quilômetros você roda gastando R$
                100.
              </p>
            </div>
            <BarChart3 className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-2xl bg-white p-6 text-center dark:bg-[#1B202E]">
                <BarChart3 className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Ainda sem ciclos completos para comparar
                </p>
                <p className="max-w-xs text-xs text-slate-400">
                  Cadastre seus postos e registre ao menos 2 abastecimentos com
                  odômetro crescente para ver o ranking automático.
                </p>
              </div>
            ) : (
              <div className="h-64 w-full rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(148, 163, 184, 0.2)"
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      unit=" km"
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                      contentStyle={{
                        borderRadius: "16px",
                        border: "1px solid rgba(148, 163, 184, 0.25)",
                        backgroundColor: "rgba(15, 23, 42, 0.94)",
                        color: "#f8fafc",
                        fontSize: "12px",
                      }}
                      itemStyle={{ color: "#f8fafc" }}
                      labelStyle={{ color: "#cbd5e1", fontWeight: 600 }}
                      formatter={(value) => [
                        `${value} km por R$ 100`,
                        "Rendimento",
                      ]}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload;
                        return row ? `${row.fullName} (${row.brand})` : "";
                      }}
                    />
                    <Bar dataKey="kmPer100" radius={[10, 10, 4, 4]} maxBarSize={54}>
                      {chartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.colorHex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {chartData.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {Array.from(new Set(chartData.map((d) => d.brand))).map(
                  (brandName) => {
                    const st = getStationBrandStyle(brandName);
                    return (
                      <span
                        key={brandName}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.badgeClass}`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${st.dotClass}`}
                        />
                        {brandName}
                      </span>
                    );
                  }
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Individual Station Inspector */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Analisar Posto Individual</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {analytics.summaries.length === 0 ? (
              <div className="rounded-2xl bg-white p-6 text-center text-xs text-slate-500 dark:bg-[#1B202E]">
                Cadastre um posto para acompanhar as métricas individuais aqui.
              </div>
            ) : (
              <>
                <Select
                  value={effectiveInspectedKey}
                  onValueChange={setInspectedStationKey}
                >
                  <SelectTrigger className="h-11 w-full rounded-2xl bg-white px-4 text-sm dark:bg-[#1B202E]">
                    <SelectValue placeholder="Escolha um posto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {analytics.summaries.map((s) => (
                      <SelectItem key={s.stationKey} value={s.stationKey}>
                        {s.stationName}
                        {s.avgKmPer100 ? ` (${s.avgKmPer100} km/R$100)` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {inspectedSummary && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                        <p className="text-[11px] font-medium text-slate-400">
                          Média / R$ 100
                        </p>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-slate-950 dark:text-white">
                          {inspectedSummary.avgKmPer100 !== null
                            ? `${inspectedSummary.avgKmPer100} km`
                            : "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                        <p className="text-[11px] font-medium text-slate-400">
                          Custo médio / km
                        </p>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-slate-950 dark:text-white">
                          {inspectedSummary.avgCostPerKm !== null
                            ? formatCurrency(inspectedSummary.avgCostPerKm)
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          inspectedSummary.validCycleCount >= 3
                            ? "success"
                            : inspectedSummary.validCycleCount >= 1
                              ? "primary"
                              : "default"
                        }
                      >
                        {inspectedSummary.validCycleCount >= 3
                          ? `${inspectedSummary.validCycleCount} ciclos válidos (confiável)`
                          : inspectedSummary.validCycleCount > 0
                            ? `${inspectedSummary.validCycleCount} ciclo válido (registre mais)`
                            : "Sem ciclo completo ainda"}
                      </Badge>
                      {inspectedSummary.avgKmPerLiter !== null && (
                        <Badge variant="success">
                          {inspectedSummary.avgKmPerLiter} km/L
                        </Badge>
                      )}
                    </div>

                    {/* Recent cycles list for this station */}
                    <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                      {inspectedSummary.cycles.length === 0 ? (
                        <p className="rounded-2xl bg-white p-3.5 text-xs text-slate-500 dark:bg-[#1B202E]">
                          Abasteça novamente após rodar com o combustível deste
                          posto para fechar o primeiro ciclo de rendimento.
                        </p>
                      ) : (
                        [...inspectedSummary.cycles]
                          .reverse()
                          .map((cycle) => (
                            <div
                              key={cycle.logId}
                              className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-xs dark:bg-[#1B202E]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold tabular-nums text-slate-900 dark:text-white">
                                  {formatKm(cycle.kmDriven)} com{" "}
                                  {formatCurrency(cycle.amountSpent)}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {formatDatePtBr(cycle.date)} •{" "}
                                  {formatKm(cycle.odometerStart)} →{" "}
                                  {formatKm(cycle.odometerEnd)}
                                </p>
                              </div>
                              <Badge
                                variant={cycle.isValid ? "primary" : "warning"}
                                className="shrink-0 tabular-nums"
                              >
                                {cycle.isValid
                                  ? `${cycle.kmPer100} km/100`
                                  : "Fora da faixa"}
                              </Badge>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Saved Gas Stations Directory */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
            Postos Cadastrados ({gasStations.length})
          </h2>
        </div>

        {gasStations.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 py-12 text-center">
              <p className="text-sm text-slate-500">
                Nenhum posto cadastrado ainda. Cadastre os postos da sua cidade
                para selecioná-los em 1 toque ao abastecer.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setFormOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Cadastrar primeiro posto
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {gasStations.map((station) => {
              const stats = summaryByStationId.get(station.id);
              const brandStyle = getStationBrandStyle(station.brand);
              const isBest =
                analytics.bestStation?.stationId === station.id &&
                (stats?.avgKmPer100 ?? 0) > 0;
              const mapsUrl = buildMapsDirectionsUrl(station);

              return (
                <Card key={station.id}>
                  <CardContent className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${brandStyle.dotClass}`}
                            />
                            <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                              {station.name}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {station.brand && (
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${brandStyle.badgeClass}`}
                              >
                                {station.brand}
                              </span>
                            )}
                            <span className="truncate text-xs text-slate-500">
                              {[station.neighborhood, station.city]
                                .filter(Boolean)
                                .join(" • ") || "Sem localização"}
                            </span>
                          </div>
                        </div>
                        {isBest && (
                          <Badge variant="success" className="shrink-0">
                            <Award className="h-3 w-3" />
                            Campeão
                          </Badge>
                        )}
                      </div>

                      {station.notes && (
                        <p className="text-xs text-slate-500">
                          {station.notes}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="rounded-2xl bg-white p-3 dark:bg-[#1B202E]">
                          <p className="text-[10px] font-medium text-slate-400">
                            Rendimento / R$ 100
                          </p>
                          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">
                            {stats?.avgKmPer100
                              ? `${stats.avgKmPer100} km`
                              : "—"}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white p-3 dark:bg-[#1B202E]">
                          <p className="text-[10px] font-medium text-slate-400">
                            Abastecimentos
                          </p>
                          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">
                            {stats?.fillCount ?? 0}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {mapsUrl && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir no Google Maps"
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 transition hover:bg-blue-600 hover:text-white dark:bg-[#1B202E] dark:text-slate-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(station)}
                          title="Editar posto"
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 transition hover:bg-slate-200/70 dark:bg-[#1B202E] dark:text-slate-300 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteGasStation(station.id)}
                          title="Remover posto"
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:bg-[#1B202E] dark:hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openFuelModalWithStation(station.id)}
                        className="rounded-xl"
                      >
                        <Fuel className="h-3.5 w-3.5" />
                        Abastecer aqui
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
