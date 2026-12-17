"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, MessageCircle, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildWhatsAppSummaryUrl,
  buildWorkshopSummaryText,
} from "@/lib/workshop-summary";
import type {
  EvaluatedMaintenanceItem,
  SavedContact,
  Vehicle,
} from "@/types/maintenance";

interface WorkshopSummaryModalProps {
  vehicle: Vehicle;
  items: EvaluatedMaintenanceItem[];
  contacts: SavedContact[];
  onClose: () => void;
}

export function WorkshopSummaryModal({
  vehicle,
  items,
  contacts,
  onClose,
}: WorkshopSummaryModalProps) {
  const [includeOverdue, setIncludeOverdue] = useState(true);
  const [includeWarning, setIncludeWarning] = useState(true);
  const [includeToVerify, setIncludeToVerify] = useState(true);
  const [selectedPhone, setSelectedPhone] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const summaryText = useMemo(
    () =>
      buildWorkshopSummaryText(vehicle, items, {
        includeOverdue,
        includeWarning,
        includeToVerify,
      }),
    [vehicle, items, includeOverdue, includeWarning, includeToVerify]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppSummaryUrl(summaryText, selectedPhone || undefined),
    [summaryText, selectedPhone]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      toast.success("Resumo copiado", {
        description: "Pronto para colar no WhatsApp da oficina.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Resumo para a Oficina</DialogTitle>
              <DialogDescription>
                Envie os itens pendentes e especificações técnicas no WhatsApp
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Section toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIncludeOverdue((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                includeOverdue
                  ? "bg-rose-500 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              Vencidos
            </button>
            <button
              type="button"
              onClick={() => setIncludeWarning((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                includeWarning
                  ? "bg-amber-500 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              Atenção
            </button>
            <button
              type="button"
              onClick={() => setIncludeToVerify((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                includeToVerify
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              A verificar
            </button>
          </div>

          {/* Optional direct contact selector */}
          {contacts.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Enviar direto para um contato salvo (opcional)
              </label>
              <select
                value={selectedPhone}
                onChange={(e) => setSelectedPhone(e.target.value)}
                className="flex h-10 w-full rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3.5 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
              >
                <option value="">Escolher contato no WhatsApp</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.phone}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Live text preview */}
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[#F8F9FA] p-4 font-sans text-xs leading-relaxed text-slate-700 dark:bg-[#131722] dark:text-slate-200">
            {summaryText}
          </pre>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              className="w-full sm:w-auto"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? "Copiado!" : "Copiar texto"}
            </Button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
            >
              <MessageCircle className="h-4 w-4" />
              Abrir no WhatsApp
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
