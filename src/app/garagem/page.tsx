"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Bike,
  Car,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { NewVehicleModal } from "@/components/modals/NewVehicleModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useGarage } from "@/context/GarageContext";
import { VEHICLE_TYPE_LABELS } from "@/data/vehicle-templates";
import { formatCurrency, formatKm } from "@/lib/maintenance-engine";

export default function GaragePage() {
  const router = useRouter();
  const {
    vehiclesSummary,
    activeVehicleId,
    selectVehicle,
    createVehicle,
    deleteVehicle,
  } = useGarage();
  const [modalOpen, setModalOpen] = useState(false);

  const handleOpenVehicle = (id: string) => {
    selectVehicle(id);
    router.push("/");
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Minha Garagem
          </h1>
          <p className="text-base text-slate-500">
            Gerencie carros, motos e acompanhe a saúde de cada veículo em um só
            lugar.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Novo Veículo
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {vehiclesSummary.map(
          ({ vehicle, counts, itemsCount, logsCount, totalCost }) => {
            const isActive = vehicle.id === activeVehicleId;
            const isMoto = vehicle.vehicle_type === "motorcycle";

            return (
              <Card
                key={vehicle.id}
                className={
                  isActive
                    ? "ring-2 ring-blue-600/80 dark:ring-blue-500/80"
                    : ""
                }
              >
                <CardContent className="flex h-full flex-col justify-between gap-5 p-6 sm:p-7">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            isActive
                              ? "bg-blue-600 text-white"
                              : "bg-white text-slate-700 dark:bg-[#1B202E] dark:text-slate-200"
                          }`}
                        >
                          {isMoto ? (
                            <Bike className="h-6 w-6" />
                          ) : (
                            <Car className="h-6 w-6" />
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
                              {vehicle.brand} {vehicle.model} {vehicle.trim}
                            </h2>
                            {isActive && (
                              <Badge variant="primary">Selecionado</Badge>
                            )}
                          </div>
                          <p className="text-xs font-medium text-slate-500">
                            {VEHICLE_TYPE_LABELS[vehicle.vehicle_type]} •{" "}
                            {vehicle.year} • {vehicle.engine} • {vehicle.color}
                          </p>
                        </div>
                      </div>

                      {vehiclesSummary.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteVehicle(vehicle.id)}
                          title="Remover veículo"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:bg-[#1B202E] dark:hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                        <p className="text-[11px] font-medium text-slate-400">
                          Odômetro
                        </p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatKm(vehicle.current_km)}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                        <p className="text-[11px] font-medium text-slate-400">
                          Manutenções
                        </p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                          {itemsCount} itens
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
                        <p className="text-[11px] font-medium text-slate-400">
                          Investido
                        </p>
                        <p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatCurrency(totalCost)}
                        </p>
                      </div>
                    </div>

                    {/* Health Pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={counts.overdue > 0 ? "danger" : "default"}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {counts.overdue} Vencidos
                      </Badge>
                      <Badge
                        variant={counts.warning > 0 ? "warning" : "default"}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {counts.warning} Atenção
                      </Badge>
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {counts.ok} Em dia
                      </Badge>
                      <span className="ml-auto text-xs text-slate-400">
                        {logsCount} {logsCount === 1 ? "registro" : "registros"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <Button
                      type="button"
                      variant={isActive ? "default" : "secondary"}
                      onClick={() => handleOpenVehicle(vehicle.id)}
                      className="w-full"
                    >
                      {isActive ? "Abrir Painel Atual" : "Selecionar e Abrir"}
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          }
        )}
      </div>

      {modalOpen && (
        <NewVehicleModal
          onClose={() => setModalOpen(false)}
          onCreate={async (input) => {
            const createdId = await createVehicle(input);
            if (createdId) {
              router.push("/");
            }
          }}
        />
      )}
    </div>
  );
}
