"use client";

import React, { useState } from "react";
import {
  Copy,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGarage } from "@/context/GarageContext";
import type { SavedContact } from "@/types/maintenance";

const CONTACT_ROLE_LABELS: Record<SavedContact["role"], string> = {
  guincho: "Guincho 24h",
  mecanico: "Mecânico",
  borracheiro: "Borracheiro",
  seguradora: "Seguradora",
  outro: "Outro",
};

function sanitizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function PartsAndContactsSection() {
  const {
    savedParts,
    addSavedPart,
    deleteSavedPart,
    savedContacts,
    addSavedContact,
    deleteSavedContact,
  } = useGarage();

  const [addingPart, setAddingPart] = useState(false);
  const [partName, setPartName] = useState("");
  const [partCode, setPartCode] = useState("");
  const [partNotes, setPartNotes] = useState("");

  const [addingContact, setAddingContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] =
    useState<SavedContact["role"]>("mecanico");
  const [contactPhone, setContactPhone] = useState("");
  const [contactNotes, setContactNotes] = useState("");

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partName.trim() || !partCode.trim()) return;
    addSavedPart({
      name: partName.trim(),
      code: partCode.trim(),
      notes: partNotes.trim(),
    });
    setPartName("");
    setPartCode("");
    setPartNotes("");
    setAddingPart(false);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    addSavedContact({
      name: contactName.trim(),
      role: contactRole,
      phone: contactPhone.trim(),
      notes: contactNotes.trim(),
    });
    setContactName("");
    setContactPhone("");
    setContactNotes("");
    setAddingContact(false);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código copiado", { description: code });
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Parts Guide */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-blue-600 dark:bg-[#1B202E]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Guia de Peças de Confiança</CardTitle>
              <p className="text-xs text-slate-500">
                Códigos exatos que servem no seu veículo para comprar sem erro.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAddingPart((prev) => !prev)}
            className="rounded-full bg-white dark:bg-[#1B202E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Peça
          </Button>
        </CardHeader>

        <CardContent className="space-y-3">
          {addingPart && (
            <form
              onSubmit={handleAddPart}
              className="space-y-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  type="text"
                  required
                  placeholder="Peça (Ex: Filtro de Óleo)"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
                <Input
                  type="text"
                  required
                  placeholder="Código / Spec (Ex: Tecfil PSL55)"
                  value={partCode}
                  onChange={(e) => setPartCode(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>
              <Input
                type="text"
                placeholder="Observação (opcional)"
                value={partNotes}
                onChange={(e) => setPartNotes(e.target.value)}
                className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddingPart(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm">
                  Salvar Peça
                </Button>
              </div>
            </form>
          )}

          {savedParts.length === 0 ? (
            <div className="rounded-2xl bg-white py-8 text-center text-xs text-slate-500 dark:bg-[#1B202E]">
              Nenhuma peça salva ainda. Adicione filtros, óleo, palhetas ou
              bateria.
            </div>
          ) : (
            <div className="space-y-2.5">
              {savedParts.map((part) => (
                <div
                  key={part.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {part.name}
                    </p>
                    <p className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400">
                      {part.code}
                    </p>
                    {part.notes && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {part.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(part.code)}
                      title="Copiar código"
                      className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FA] px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-blue-600 hover:text-white dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-blue-600 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedPart(part.id)}
                      title="Remover peça"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Emergency & Workshop Contacts */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-emerald-600 dark:bg-[#1B202E]">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Contatos de Emergência & Oficina</CardTitle>
              <p className="text-xs text-slate-500">
                Guincho 24h, mecânico e borracheiro a 1 toque no celular.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAddingContact((prev) => !prev)}
            className="rounded-full bg-white dark:bg-[#1B202E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Contato
          </Button>
        </CardHeader>

        <CardContent className="space-y-3">
          {addingContact && (
            <form
              onSubmit={handleAddContact}
              className="space-y-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  type="text"
                  required
                  placeholder="Nome (Ex: Guincho 24h)"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
                <select
                  value={contactRole}
                  onChange={(e) =>
                    setContactRole(e.target.value as SavedContact["role"])
                  }
                  className="h-11 rounded-2xl border-0 bg-[#F8F9FA] px-3.5 text-sm font-medium text-slate-800 outline-none dark:bg-[#131722] dark:text-slate-100"
                >
                  {Object.entries(CONTACT_ROLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <Input
                  type="tel"
                  required
                  placeholder="Telefone (Ex: 11 99999-0000)"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
                />
              </div>
              <Input
                type="text"
                placeholder="Observação (opcional)"
                value={contactNotes}
                onChange={(e) => setContactNotes(e.target.value)}
                className="border-0 bg-[#F8F9FA] dark:bg-[#131722]"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddingContact(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm">
                  Salvar Contato
                </Button>
              </div>
            </form>
          )}

          {savedContacts.length === 0 ? (
            <div className="rounded-2xl bg-white py-8 text-center text-xs text-slate-500 dark:bg-[#1B202E]">
              Nenhum contato salvo ainda. Adicione guincho 24h e seu mecânico.
            </div>
          ) : (
            <div className="space-y-2.5">
              {savedContacts.map((contact) => {
                const digits = sanitizePhoneDigits(contact.phone);
                const canWhatsApp =
                  digits.length >= 10 && !digits.startsWith("0800");
                const waNumber = digits.startsWith("55")
                  ? digits
                  : `55${digits}`;

                return (
                  <div
                    key={contact.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-[#1B202E]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {contact.name}
                        </p>
                        <Badge
                          variant={
                            contact.role === "guincho" ? "danger" : "default"
                          }
                        >
                          {CONTACT_ROLE_LABELS[contact.role]}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                        {contact.phone}
                      </p>
                      {contact.notes && (
                        <p className="text-xs text-slate-500">
                          {contact.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${digits}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FA] px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-blue-600 hover:text-white dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-blue-600"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Ligar
                      </a>
                      {canWhatsApp && (
                        <a
                          href={`https://wa.me/${waNumber}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-600"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteSavedContact(contact.id)}
                        title="Remover contato"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
