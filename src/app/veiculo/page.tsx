"use client";

import React, { useRef, useState } from "react";
import {
  Box,
  Car,
  Check,
  CheckCircle2,
  Flame,
  Gauge,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from "lucide-react";
import { PartsAndContactsSection } from "@/components/PartsAndContactsSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

function VehicleProfileForm({
  vehicle,
  onSave,
}: {
  vehicle: Vehicle;
  onSave: (updated: Vehicle) => Promise<void>;
}) {
  const [name, setName] = useState(vehicle.name);
  const [plate, setPlate] = useState(vehicle.plate);
  const [color, setColor] = useState(vehicle.color);
  const [paintHex, setPaintHex] = useState<string | null>(
    vehicle.paint_hex ?? null
  );
  const [oilSpec, setOilSpec] = useState(vehicle.oil_spec);
  const [tireFront, setTireFront] = useState(vehicle.tire_pressure_front);
  const [tireRear, setTireRear] = useState(vehicle.tire_pressure_rear);
  const [usageProfile, setUsageProfile] = useState<UsageProfile>(
    vehicle.usage_profile ?? "normal"
  );
  const [notes, setNotes] = useState(vehicle.notes);
  const [glbAnalysis, setGlbAnalysis] = useState<GlbAnalysisResult | null>(
    null
  );
  const [pendingModelFile, setPendingModelFile] = useState<File | null>(null);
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
      name: name.trim() || vehicle.name,
      plate: plate.trim().toUpperCase(),
      color: color.trim() || vehicle.color,
      paint_hex: paintHex,
      model_url: nextModelUrl,
      oil_spec: oilSpec.trim(),
      tire_pressure_front: tireFront.trim(),
      tire_pressure_rear: tireRear.trim(),
      usage_profile: usageProfile,
      notes: notes.trim(),
      updated_at: new Date().toISOString(),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-blue-600 dark:bg-[#1B202E]">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <CardTitle>
              {vehicle.brand} {vehicle.model} {vehicle.trim}
            </CardTitle>
            <p className="text-sm text-slate-500">
              {vehicle.year} • {vehicle.engine} • Câmbio {vehicle.transmission}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

          {/* Usage Profile Toggle: Normal vs Severe */}
          <div className="space-y-3 rounded-2xl bg-white p-4 sm:p-5 dark:bg-[#1B202E]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Flame className="h-4 w-4 text-amber-500" />
                Perfil de Uso do Veículo
              </div>
              <Badge
                variant={usageProfile === "severe" ? "warning" : "success"}
              >
                {usageProfile === "severe"
                  ? "Intervalos mecânicos 50%"
                  : "Intervalos padrão do manual"}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setUsageProfile("normal")}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  usageProfile === "normal"
                    ? "border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-500/15"
                    : "border-transparent bg-[#F8F9FA] hover:border-slate-200 dark:bg-[#131722]"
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
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  usageProfile === "severe"
                    ? "border-amber-500 bg-amber-50/80 dark:border-amber-500 dark:bg-amber-500/15"
                    : "border-transparent bg-[#F8F9FA] hover:border-slate-200 dark:bg-[#131722]"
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
                    Reduz pela metade os ciclos de óleo, filtros e revisões
                    (documentação permanece anual).
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* 3D Model Upload & Live Paint Color */}
          <div className="space-y-4 rounded-2xl bg-white p-4 sm:p-5 dark:bg-[#1B202E]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Box className="h-4 w-4 text-blue-600" />
                Modelo 3D (.glb) & Pintura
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
                className="rounded-full"
              >
                <Upload className="h-3.5 w-3.5" />
                Trocar .glb
              </Button>
            </div>

            {glbAnalysis && (
              <div className="rounded-2xl bg-[#F8F9FA] p-3.5 text-xs dark:bg-[#131722]">
                {!glbAnalysis.valid ? (
                  <p className="font-medium text-rose-600">
                    {glbAnalysis.error}
                  </p>
                ) : (
                  <div className="space-y-1.5">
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

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Palette className="h-3.5 w-3.5 text-blue-600" />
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
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
                          : "border-transparent bg-[#F8F9FA] text-slate-600 hover:border-slate-200 dark:bg-[#131722] dark:text-slate-300"
                      }`}
                    >
                      <span
                        className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-300/80"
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
          </div>

          <div className="rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <label
              htmlFor="vehicle-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-500"
            >
              Observações gerais
            </label>
            <textarea
              id="vehicle-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-2xl border-0 bg-[#F8F9FA] p-4 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 dark:bg-[#131722] dark:text-slate-100"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            {savedToast ? (
              <span className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-600 sm:justify-start dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Perfil salvo com sucesso!
              </span>
            ) : (
              <div className="hidden sm:block" />
            )}

            <Button type="submit" className="w-full sm:w-auto">
              <Save className="h-4 w-4" />
              Salvar Especificações
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function VehicleProfilePage() {
  const { garage, mode, saveVehicle, resetDemo } = useGarage();

  if (!garage) return null;

  return (
    <div className="max-w-3xl space-y-6 sm:space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
          Perfil do Veículo
        </h1>
        <p className="text-base text-slate-500">
          Mantenha as especificações técnicas e observações do seu{" "}
          {garage.vehicle.brand} {garage.vehicle.model} sempre à mão.
        </p>
      </div>

      <VehicleProfileForm
        key={`${garage.vehicle.id}-${garage.vehicle.updated_at}`}
        vehicle={garage.vehicle}
        onSave={saveVehicle}
      />

      {/* Parts Guide & Emergency Contacts */}
      <PartsAndContactsSection />

      {/* Demo Mode Reset Card (especially handy on mobile where sidebar is hidden) */}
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
