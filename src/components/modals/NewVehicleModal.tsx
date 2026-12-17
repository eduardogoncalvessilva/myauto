"use client";

import React, { useRef, useState } from "react";
import { Bike, Box, Car, Check, Palette, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PRESET_3D_MODELS } from "@/data/vehicle-templates";
import {
  analyzeGlbFile,
  AUTOMOTIVE_PAINT_SWATCHES,
  type GlbAnalysisResult,
} from "@/lib/glb-analyzer";
import { saveCustomModelBlob } from "@/lib/model-storage";
import type { NewVehicleInput } from "@/context/GarageContext";
import type { VehicleType } from "@/types/maintenance";

interface NewVehicleModalProps {
  onClose: () => void;
  onCreate: (input: NewVehicleInput) => Promise<void>;
}

export function NewVehicleModal({ onClose, onCreate }: NewVehicleModalProps) {
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [trim, setTrim] = useState("");
  const [year, setYear] = useState("2024");
  const [engine, setEngine] = useState("1.0");
  const [transmission, setTransmission] = useState("Manual");
  const [color, setColor] = useState("Cinza");
  const [paintHex, setPaintHex] = useState<string | null>("#5c6470");
  const [plate, setPlate] = useState("");
  const [currentKm, setCurrentKm] = useState("0");
  const [modelUrl, setModelUrl] = useState<string>("/models/onix-2024.glb");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [glbAnalysis, setGlbAnalysis] = useState<GlbAnalysisResult | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canRecolor =
    (uploadedFile && glbAnalysis?.valid && glbAnalysis.supportsRecolor) ||
    (!uploadedFile && modelUrl === "/models/onix-2024.glb");

  const handleTypeSwitch = (nextType: VehicleType) => {
    setVehicleType(nextType);
    if (nextType === "motorcycle") {
      setEngine("160cc");
      setTransmission("5 marchas");
      if (!uploadedFile) setModelUrl("");
    } else {
      setEngine("1.0");
      setTransmission("Manual");
      if (!uploadedFile) setModelUrl("/models/onix-2024.glb");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const analysis = await analyzeGlbFile(file);
    setGlbAnalysis(analysis);
    if (analysis.valid) {
      setUploadedFile(file);
      if (!analysis.supportsRecolor) {
        setPaintHex(null);
      }
    } else {
      setUploadedFile(null);
    }
  };

  const handleClearUpload = () => {
    setUploadedFile(null);
    setGlbAnalysis(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !model.trim()) return;
    setSaving(true);
    try {
      let finalModelUrl: string | null = modelUrl || null;
      if (uploadedFile && glbAnalysis?.valid) {
        finalModelUrl = await saveCustomModelBlob(
          `model-${Date.now()}`,
          uploadedFile
        );
      }

      await onCreate({
        vehicle_type: vehicleType,
        name: `${brand.trim()} ${model.trim()}`,
        brand: brand.trim(),
        model: model.trim(),
        trim: trim.trim(),
        year: Math.max(1950, Math.min(2030, Number(year) || 2024)),
        engine:
          engine.trim() || (vehicleType === "motorcycle" ? "160cc" : "1.0"),
        transmission: transmission.trim() || "Manual",
        color: color.trim() || "Prata",
        paint_hex: canRecolor ? paintHex : null,
        plate: plate.trim().toUpperCase(),
        current_km: Math.max(0, Math.round(Number(currentKm) || 0)),
        oil_spec:
          vehicleType === "motorcycle"
            ? "10W30 Semissintético JASO MA2 (1,0L)"
            : "5W30 / 0W20 Sintético",
        tire_pressure_front: vehicleType === "motorcycle" ? "29 PSI" : "33 PSI",
        tire_pressure_rear: vehicleType === "motorcycle" ? "33 PSI" : "33 PSI",
        model_url: finalModelUrl,
        notes: "",
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const selectClass =
    "flex h-11 w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Adicionar Veículo à Garagem</DialogTitle>
          <DialogDescription>
            O MyAuto já pré-configura as manutenções e analisa seu arquivo 3D
            (.glb) na hora.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Vehicle Type Selector */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleTypeSwitch("car")}
              className={`flex items-center justify-center gap-2.5 rounded-2xl border p-3.5 text-sm font-semibold transition cursor-pointer ${
                vehicleType === "car"
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
              }`}
            >
              <Car className="h-5 w-5" />
              Carro
            </button>

            <button
              type="button"
              onClick={() => handleTypeSwitch("motorcycle")}
              className={`flex items-center justify-center gap-2.5 rounded-2xl border p-3.5 text-sm font-semibold transition cursor-pointer ${
                vehicleType === "motorcycle"
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
              }`}
            >
              <Bike className="h-5 w-5" />
              Moto
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Marca
              </label>
              <Input
                type="text"
                required
                placeholder={
                  vehicleType === "motorcycle" ? "Ex: Honda" : "Ex: Volkswagen"
                }
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Modelo
              </label>
              <Input
                type="text"
                required
                placeholder={
                  vehicleType === "motorcycle" ? "Ex: CB 300F" : "Ex: Polo"
                }
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Versão
              </label>
              <Input
                type="text"
                placeholder="Ex: LTZ / ABS"
                value={trim}
                onChange={(e) => setTrim(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ano
              </label>
              <Input
                type="number"
                min={1950}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Km atual
              </label>
              <Input
                type="number"
                min={0}
                value={currentKm}
                onChange={(e) => setCurrentKm(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Motorização
              </label>
              <Input
                type="text"
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Câmbio
              </label>
              <Input
                type="text"
                value={transmission}
                onChange={(e) => setTransmission(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Placa
              </label>
              <Input
                type="text"
                placeholder="ABC-1D23"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                className="uppercase"
              />
            </div>
          </div>

          {/* 3D Model Upload + Preset Section */}
          <div className="space-y-3 rounded-2xl bg-[#F8F9FA] p-4 dark:bg-[#1B202E]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Box className="h-4 w-4 text-blue-600" />
                Modelo 3D (.glb)
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept=".glb"
                onChange={handleFileChange}
                className="hidden"
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 rounded-full border-0 bg-white px-3 text-xs dark:bg-[#131722]"
              >
                <Upload className="h-3.5 w-3.5" />
                Enviar .glb
              </Button>
            </div>

            {!uploadedFile && (
              <select
                value={modelUrl}
                onChange={(e) => setModelUrl(e.target.value)}
                aria-label="Modelo 3D pronto"
                className={selectClass}
              >
                <option value="">Sem modelo 3D (Painel Estúdio)</option>
                {PRESET_3D_MODELS.filter((m) => m.url !== null).map((m) => (
                  <option key={m.id} value={m.url!}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}

            {/* Instant GLB Analysis Card */}
            {glbAnalysis && (
              <div className="rounded-2xl bg-white p-3.5 text-xs dark:bg-[#131722]">
                {!glbAnalysis.valid ? (
                  <p className="font-medium text-rose-600 dark:text-rose-400">
                    {glbAnalysis.error}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {glbAnalysis.fileName}
                        </p>
                        <p className="text-[11px] tabular-nums text-slate-500">
                          {glbAnalysis.sizeMb} MB •{" "}
                          {new Intl.NumberFormat("pt-BR").format(
                            glbAnalysis.vertexCount
                          )}{" "}
                          vértices • {glbAnalysis.meshCount} malhas
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearUpload}
                        title="Remover arquivo"
                        className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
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
                          ? "Leve (Ideal)"
                          : glbAnalysis.performanceLevel === "moderate"
                            ? "Moderado"
                            : "Pesado"}
                      </Badge>
                      <Badge
                        variant={
                          glbAnalysis.supportsRecolor ? "primary" : "default"
                        }
                      >
                        {glbAnalysis.supportsRecolor
                          ? "Aceita troca de cor"
                          : "Cor original fixa"}
                      </Badge>
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-500">
                      {glbAnalysis.recommendation}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Conditional Smart Paint Color Picker */}
            {canRecolor && (
              <div className="space-y-2 pt-1">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Palette className="h-3.5 w-3.5 text-blue-600" />
                  Cor da pintura no 3D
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
                        title={swatch.name}
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          selected
                            ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
                            : "border-transparent bg-white text-slate-600 hover:border-slate-200 dark:bg-[#131722] dark:text-slate-300"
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
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? "Salvando..." : "Criar Veículo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
