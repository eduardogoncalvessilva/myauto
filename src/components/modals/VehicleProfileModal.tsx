"use client";

import React, { useState } from "react";
import { Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Vehicle } from "@/types/maintenance";

interface VehicleProfileModalProps {
  vehicle: Vehicle;
  onClose: () => void;
  onSave: (updated: Vehicle) => void;
}

export function VehicleProfileModal({
  vehicle,
  onClose,
  onSave,
}: VehicleProfileModalProps) {
  const [name, setName] = useState(vehicle.name);
  const [plate, setPlate] = useState(vehicle.plate);
  const [color, setColor] = useState(vehicle.color);
  const [oilSpec, setOilSpec] = useState(vehicle.oil_spec);
  const [tireFront, setTireFront] = useState(vehicle.tire_pressure_front);
  const [tireRear, setTireRear] = useState(vehicle.tire_pressure_rear);
  const [notes, setNotes] = useState(vehicle.notes);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...vehicle,
      name: name.trim() || vehicle.name,
      plate: plate.trim().toUpperCase(),
      color: color.trim() || vehicle.color,
      oil_spec: oilSpec.trim(),
      tire_pressure_front: tireFront.trim(),
      tire_pressure_rear: tireRear.trim(),
      notes: notes.trim(),
      updated_at: new Date().toISOString(),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Perfil do Veículo</DialogTitle>
              <DialogDescription>
                {vehicle.brand} {vehicle.model} {vehicle.trim} {vehicle.year} •{" "}
                {vehicle.engine}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Apelido do carro
              </label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Cor
              </label>
              <Input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Óleo especificado
              </label>
              <Input
                type="text"
                value={oilSpec}
                onChange={(e) => setOilSpec(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Calibragem dianteira
              </label>
              <Input
                type="text"
                value={tireFront}
                onChange={(e) => setTireFront(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Calibragem traseira
              </label>
              <Input
                type="text"
                value={tireRear}
                onChange={(e) => setTireRear(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Observações gerais
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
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
            <Button type="submit" className="w-full sm:w-auto">
              Salvar Perfil
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
