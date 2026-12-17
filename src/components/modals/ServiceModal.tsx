"use client";

import React, { useState } from "react";
import { Wrench } from "lucide-react";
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
import type { EvaluatedMaintenanceItem } from "@/types/maintenance";

interface ServiceModalProps {
  item: EvaluatedMaintenanceItem;
  currentKm: number;
  onClose: () => void;
  onSubmit: (payload: {
    service_date: string;
    service_km: number;
    cost: number | null;
    location: string;
    notes: string;
  }) => void;
}

export function ServiceModal({
  item,
  currentKm,
  onClose,
  onSubmit,
}: ServiceModalProps) {
  const [serviceDate, setServiceDate] = useState(getTodayIso());
  const [serviceKm, setServiceKm] = useState(String(currentKm));
  const [cost, setCost] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKm = Number(serviceKm);
    if (!Number.isFinite(parsedKm) || parsedKm < 0) {
      setError("Informe uma quilometragem válida.");
      return;
    }
    const parsedCost =
      cost.trim() === "" ? null : Number(cost.replace(",", "."));
    if (
      parsedCost !== null &&
      (!Number.isFinite(parsedCost) || parsedCost < 0)
    ) {
      setError("Informe um valor válido.");
      return;
    }

    onSubmit({
      service_date: serviceDate,
      service_km: Math.round(parsedKm),
      cost: parsedCost,
      location: location.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Registrar Troca / Serviço</DialogTitle>
              <DialogDescription>{item.name}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Data do serviço
              </label>
              <Input
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Km no serviço
              </label>
              <Input
                type="number"
                required
                min={0}
                value={serviceKm}
                onChange={(e) => setServiceKm(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Valor (R$) <span className="text-slate-400">(opcional)</span>
              </label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 320,00"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Oficina / Local
              </label>
              <Input
                type="text"
                placeholder="Ex: Auto Center"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Observações
            </label>
            <textarea
              rows={2}
              placeholder="Marca da peça/óleo, garantia, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}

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
              Confirmar e Renovar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
