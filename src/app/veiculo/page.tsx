"use client";

import React, { useRef, useState } from "react";
import {
  Bike,
  Box,
  Car,
  Check,
  CheckCircle2,
  Flame,
  Gauge,
  Palette,
  Phone,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  Wrench,
} from "lucide-react";
import { ContactsCard, PartsGuideCard } from "@/components/PartsAndContactsSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGarage } from "@/context/GarageContext";
import {
  analyzeGlbFile,
  AUTOMOTIVE_PAINT_SWATCHES,
  type GlbAnalysisResult,
} from "@/lib/glb-analyzer";
import {
  deleteCustomModelBlob,
  saveCustomModelBlob,
} from "@/lib/model-storage";
import type { UsageProfile, Vehicle } from "@/types/maintenance";

function SpecsAndUsageForm({
  vehicle,
  onSave,
}: {
  vehicle: Vehicle;
  onSave: (updated: Vehicle) => Promise<void>;
}) {
  const [name, setName] = useState(vehicle.name);
  const [plate, setPlate] = useState(vehicle.plate);
  const [color, setColor] = useState(vehicle.color);
  const [oilSpec, setOilSpec] = useState(vehicle.oil_spec);
  const [tireFront, setTireFront] = useState(vehicle.tire_pressure_front);
  const [tireRear, setTireRear] = useState(vehicle.tire_pressure_rear);
  const [usageProfile, setUsageProfile] = useState<UsageProfile>(
    vehicle.usage_profile ?? "normal"
  );
  const [notes, setNotes] = useState(vehicle.notes);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...vehicle,
        name: name.trim() || vehicle.name,
        plate: plate.trim().toUpperCase(),
        color: color.trim() || vehicle.color,
        oil_spec: oilSpec.trim(),
        tire_pressure_front: tireFront.trim(),
        tire_pressure_rear: tireRear.trim(),
        usage_profile: usageProfile,
        notes: notes.trim(),
        updated_at: new Date().toISOString(),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Technical Specifications Card */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Especificações Técnicas</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                Dados rápidos usados na Visão Geral e no Resumo para a Oficina.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Apelido do veículo
                </label>
                <Input
                  id="vehicle-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>

              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-plate"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Placa
                </label>
                <Input
                  id="vehicle-plate"
                  type="text"
                  placeholder="ABC-1D23"
                  value={plate}
                  onChange={(e) => setPlate(e.target.value)}
                  className="border-0 bg-[#F8F9FA] uppercase dark:bg-[#131722]"
                />
              </div>

              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-color"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Cor
                </label>
                <Input
                  id="vehicle-color"
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>

              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-oil"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Óleo especificado
                </label>
                <Input
                  id="vehicle-oil"
                  type="text"
                  value={oilSpec}
                  onChange={(e) => setOilSpec(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>

              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-tire-front"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Calibragem dianteira
                </label>
                <Input
                  id="vehicle-tire-front"
                  type="text"
                  value={tireFront}
                  onChange={(e) => setTireFront(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>

              <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
                <label
                  htmlFor="vehicle-tire-rear"
                  className="mb-1.5 block text-xs font-semibold text-slate-500"
                >
                  Calibragem traseira
                </label>
                <Input
                  id="vehicle-tire-rear"
                  type="text"
                  value={tireRear}
                  onChange={(e) => setTireRear(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Usage Profile + Notes */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-500" />
                <CardTitle>Perfil de Uso</CardTitle>
              </div>
              <Badge
                variant={usageProfile === "severe" ? "warning" : "success"}
              >
                {usageProfile === "severe" ? "Severo (50%)" : "Padrão"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <button
                type="button"
                onClick={() => setUsageProfile("normal")}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  usageProfile === "normal"
                    ? "border-blue-600 bg-white dark:border-blue-500 dark:bg-[#1B202E]"
                    : "border-transparent bg-white/70 hover:bg-white dark:bg-[#1B202E]/60 dark:hover:bg-[#1B202E]"
                }`}
              >
                <Gauge
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    usageProfile === "normal"
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-slate-400"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Uso Normal
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    Trajetos mistos ou rodovia. Mantém os intervalos padrão do
                    manual.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setUsageProfile("severe")}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  usageProfile === "severe"
                    ? "border-amber-500 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-500/15"
                    : "border-transparent bg-white/70 hover:bg-white dark:bg-[#1B202E]/60 dark:hover:bg-[#1B202E]"
                }`}
              >
                <Flame
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    usageProfile === "severe"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-slate-400"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Uso Severo
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    Trânsito pesado, trajetos curtos (&lt;10 km) ou poeira.
                    Reduz pela metade óleo, filtros e revisões (documentação
                    permanece anual).
                  </p>
                </div>
              </button>
            </CardContent>
          </Card>

          <Card className="flex-1">
            <CardHeader>
              <CardTitle>Observações Gerais</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                id="vehicle-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Notas do manual, histórico de compra, cuidados especiais..."
                className="w-full rounded-2xl border-0 bg-white p-4 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 dark:bg-[#1B202E] dark:text-slate-100"
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Save Action Bar */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {savedToast ? (
          <span className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-600 sm:justify-start dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Dados salvos com sucesso!
          </span>
        ) : (
          <div className="hidden sm:block" />
        )}

        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          <Save className="h-4 w-4" />
          {saving ? "Salvando..." : "Salvar Especificações"}
        </Button>
      </div>
    </form>
  );
}

function Model3DForm({
  vehicle,
  onSave,
}: {
  vehicle: Vehicle;
  onSave: (updated: Vehicle) => Promise<void>;
}) {
  const [color, setColor] = useState(vehicle.color);
  const [paintHex, setPaintHex] = useState<string | null>(
    vehicle.paint_hex ?? null
  );
  const [glbAnalysis, setGlbAnalysis] = useState<GlbAnalysisResult | null>(
    null
  );
  const [pendingModelFile, setPendingModelFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleModelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const analysis = await analyzeGlbFile(file);
    setGlbAnalysis(analysis);
    if (analysis.valid) {
      setPendingModelFile(file);
    } else {
      setPendingModelFile(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let nextModelUrl = vehicle.model_url ?? null;

      if (pendingModelFile && glbAnalysis?.valid) {
        if (vehicle.model_url) {
          await deleteCustomModelBlob(vehicle.model_url);
        }
        nextModelUrl = await saveCustomModelBlob(
          `model-${vehicle.id}-${Date.now()}`,
          pendingModelFile
        );
        setPendingModelFile(null);
      }

      await onSave({
        ...vehicle,
        color: color.trim() || vehicle.color,
        paint_hex: paintHex,
        model_url: nextModelUrl,
        updated_at: new Date().toISOString(),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-blue-600 dark:bg-[#1B202E]">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Modelo 3D (.glb) & Pintura</CardTitle>
              <p className="text-xs text-slate-500">
                Personalize o arquivo 3D e a cor exibida no showroom interativo.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".glb"
            onChange={handleModelUpload}
            className="hidden"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full bg-white dark:bg-[#1B202E]"
          >
            <Upload className="h-3.5 w-3.5" />
            Trocar .glb
          </Button>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Current Model Info */}
          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <p className="text-xs font-medium text-slate-400">
              Modelo vinculado atualmente
            </p>
            <p className="mt-1 truncate font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
              {vehicle.model_url
                ? vehicle.model_url.startsWith("idb://")
                  ? "Modelo personalizado salvo neste navegador"
                  : vehicle.model_url
                : "Nenhum arquivo 3D vinculado"}
            </p>
          </div>

          {/* Newly selected .glb analysis */}
          {glbAnalysis && (
            <div className="rounded-2xl bg-white p-4 text-xs dark:bg-[#1B202E]">
              {!glbAnalysis.valid ? (
                <p className="font-medium text-rose-600">{glbAnalysis.error}</p>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Pronto para salvar: {glbAnalysis.fileName} (
                    {glbAnalysis.sizeMb} MB)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant={
                        glbAnalysis.performanceLevel === "light"
                          ? "success"
                          : glbAnalysis.performanceLevel === "moderate"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {glbAnalysis.performanceLevel === "light"
                        ? "Leve"
                        : glbAnalysis.performanceLevel === "moderate"
                          ? "Moderado"
                          : "Pesado"}
                    </Badge>
                    <Badge variant="primary">
                      {new Intl.NumberFormat("pt-BR").format(
                        glbAnalysis.vertexCount
                      )}{" "}
                      vértices
                    </Badge>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Paint Swatches */}
          <div className="space-y-3 rounded-2xl bg-white p-4 sm:p-5 dark:bg-[#1B202E]">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Palette className="h-4 w-4 text-blue-600" />
              Cor no visualizador 3D (modelos compatíveis)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {AUTOMOTIVE_PAINT_SWATCHES.map((swatch) => {
                const selected = paintHex === swatch.hex;
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => {
                      setPaintHex(swatch.hex);
                      if (swatch.hex) setColor(swatch.name.split(" ")[0]);
                    }}
                    className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
                        : "border-transparent bg-[#F8F9FA] text-slate-600 hover:border-slate-200 dark:bg-[#131722] dark:text-slate-300"
                    }`}
                  >
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-300/80"
                      style={{
                        background:
                          swatch.hex ??
                          "conic-gradient(#e5e7eb, #9ca3af, #5c6470, #e5e7eb)",
                      }}
                    >
                      {selected && (
                        <Check className="h-2.5 w-2.5 text-white drop-shadow" />
                      )}
                    </span>
                    {swatch.name.split(" ")[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {savedToast ? (
          <span className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-600 sm:justify-start dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Visual 3D salvo com sucesso!
          </span>
        ) : (
          <div className="hidden sm:block" />
        )}

        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          <Save className="h-4 w-4" />
          {saving ? "Salvando..." : "Salvar Visual 3D"}
        </Button>
      </div>
    </form>
  );
}

export default function VehicleProfilePage() {
  const { garage, savedParts, savedContacts, mode, saveVehicle, resetDemo } =
    useGarage();

  if (!garage) return null;

  const { vehicle } = garage;
  const VehicleIcon = vehicle.vehicle_type === "motorcycle" ? Bike : Car;

  return (
    <div className="max-w-5xl space-y-6 sm:space-y-8">
      {/* Compact Vehicle Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F8F9FA] text-blue-600 dark:bg-[#131722] dark:text-blue-400">
            <VehicleIcon className="h-6 w-6" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
              {vehicle.brand} {vehicle.model} {vehicle.trim}
            </h1>
            <p className="text-sm text-slate-500">
              {vehicle.year} • {vehicle.engine} • Câmbio {vehicle.transmission}
              {vehicle.plate ? ` • ${vehicle.plate}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={vehicle.usage_profile === "severe" ? "warning" : "success"}
          >
            {vehicle.usage_profile === "severe" ? (
              <>
                <Flame className="h-3.5 w-3.5" />
                Uso severo
              </>
            ) : (
              <>
                <Gauge className="h-3.5 w-3.5" />
                Uso normal
              </>
            )}
          </Badge>
          {vehicle.color && <Badge>{vehicle.color}</Badge>}
        </div>
      </div>

      {/* Organized Tabbed Sections */}
      <Tabs defaultValue="specs" className="space-y-6">
        <div className="overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList className="flex w-max flex-nowrap bg-[#F8F9FA] dark:bg-[#131722]">
            <TabsTrigger value="specs">
              <Car className="h-4 w-4" />
              Dados & Uso
            </TabsTrigger>
            <TabsTrigger value="model3d">
              <Box className="h-4 w-4" />
              Modelo 3D
            </TabsTrigger>
            <TabsTrigger value="parts">
              <Wrench className="h-4 w-4" />
              Peças ({savedParts.length})
            </TabsTrigger>
            <TabsTrigger value="contacts">
              <Phone className="h-4 w-4" />
              Contatos ({savedContacts.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="specs">
          <SpecsAndUsageForm
            key={`specs-${vehicle.id}-${vehicle.updated_at}`}
            vehicle={vehicle}
            onSave={saveVehicle}
          />
        </TabsContent>

        <TabsContent value="model3d">
          <Model3DForm
            key={`model-${vehicle.id}-${vehicle.updated_at}`}
            vehicle={vehicle}
            onSave={saveVehicle}
          />
        </TabsContent>

        <TabsContent value="parts">
          <PartsGuideCard />
        </TabsContent>

        <TabsContent value="contacts">
          <ContactsCard />
        </TabsContent>
      </Tabs>

      {/* Demo Mode Reset Card */}
      {mode === "demo" && (
        <Card>
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Ambiente de Demonstração
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                Suas alterações no Modo Demo ficam salvas apenas neste navegador.
                Você pode restaurar os dados iniciais a qualquer momento.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={resetDemo}
              className="w-full shrink-0 border-0 bg-white sm:w-auto dark:bg-[#1B202E]"
            >
              <RotateCcw className="h-4 w-4" />
              Resetar Demo
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
