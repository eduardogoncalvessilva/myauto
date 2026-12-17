"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  Check,
  CheckCheck,
  CreditCard,
  Plus,
  SlidersHorizontal,
  Trash2,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGarage } from "@/context/GarageContext";
import { getTodayIso } from "@/lib/maintenance-engine";
import type {
  AppNotification,
  CustomReminder,
  InsuranceReminderConfig,
  ReminderRecurrence,
} from "@/types/maintenance";

function InsuranceConfigForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: InsuranceReminderConfig;
  onSave: (cfg: InsuranceReminderConfig) => void;
  onCancel: () => void;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [dueDay, setDueDay] = useState(String(initial.due_day));
  const [warningDays, setWarningDays] = useState(
    String(initial.warning_days_before)
  );
  const [value, setValue] = useState(
    initial.installment_value !== null ? String(initial.installment_value) : ""
  );
  const [insurerName, setInsurerName] = useState(initial.insurer_name);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDay = Math.min(31, Math.max(1, Math.round(Number(dueDay) || 15)));
    const parsedWarn = Math.min(
      30,
      Math.max(0, Math.round(Number(warningDays) || 5))
    );
    const parsedVal =
      value.trim() === "" ? null : Number(value.replace(",", "."));

    onSave({
      enabled,
      due_day: parsedDay,
      warning_days_before: parsedWarn,
      installment_value:
        parsedVal !== null && Number.isFinite(parsedVal) && parsedVal >= 0
          ? parsedVal
          : null,
      insurer_name: insurerName.trim() || "Seguro Auto",
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl bg-[#F8F9FA] p-4 dark:bg-[#1B202E]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-900 dark:text-white">
          Parcela do Seguro
        </span>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-3.5 w-3.5 accent-blue-600"
          />
          Ativo
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Dia do vencimento
          </label>
          <Input
            type="number"
            min={1}
            max={31}
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Avisar antes (dias)
          </label>
          <Input
            type="number"
            min={0}
            max={30}
            value={warningDays}
            onChange={(e) => setWarningDays(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Valor parcela (R$)
          </label>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="245,00"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Seguradora
          </label>
          <Input
            type="text"
            placeholder="Ex: Porto Seguro"
            value={insurerName}
            onChange={(e) => setInsurerName(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="sm">
          Salvar
        </Button>
      </div>
    </form>
  );
}

function CustomReminderForm({
  onSave,
  onCancel,
}: {
  onSave: (payload: Omit<CustomReminder, "id">) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>("once");
  const [warningDays, setWarningDays] = useState("7");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedAmount =
      amount.trim() === "" ? null : Number(amount.replace(",", "."));

    onSave({
      title: title.trim(),
      due_date: dueDate,
      recurrence,
      warning_days_before: Math.min(
        60,
        Math.max(0, Math.round(Number(warningDays) || 7))
      ),
      amount:
        parsedAmount !== null &&
        Number.isFinite(parsedAmount) &&
        parsedAmount >= 0
          ? parsedAmount
          : null,
      notes: notes.trim(),
      enabled: true,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-2xl bg-[#F8F9FA] p-4 dark:bg-[#1B202E]"
    >
      <span className="block text-xs font-semibold text-slate-900 dark:text-white">
        Novo Lembrete Personalizado
      </span>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-500">
          Título
        </label>
        <Input
          type="text"
          required
          placeholder="Ex: Pagar IPVA, Lavar carro, Renovar CNH"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Data
          </label>
          <Input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Recorrência
          </label>
          <select
            value={recurrence}
            onChange={(e) =>
              setRecurrence(e.target.value as ReminderRecurrence)
            }
            className="h-9 w-full rounded-2xl border-0 bg-white px-3 text-xs font-medium text-slate-800 outline-none dark:bg-[#131722] dark:text-slate-100"
          >
            <option value="once">Uma vez</option>
            <option value="monthly">Mensal</option>
            <option value="yearly">Anual</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Avisar antes (dias)
          </label>
          <Input
            type="number"
            min={0}
            max={60}
            value={warningDays}
            onChange={(e) => setWarningDays(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Valor (R$, opcional)
          </label>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-slate-500">
          Observação (opcional)
        </label>
        <Input
          type="text"
          placeholder="Ex: Cota única com desconto"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="h-9 border-0 bg-white text-xs dark:bg-[#131722]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="sm">
          Adicionar
        </Button>
      </div>
    </form>
  );
}

function NotificationIcon({ item }: { item: AppNotification }) {
  const tone =
    item.severity === "critical"
      ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
      : "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400";

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}
    >
      {item.kind === "insurance" ? (
        <CreditCard className="h-4 w-4" />
      ) : item.kind === "maintenance" ? (
        <Wrench className="h-4 w-4" />
      ) : (
        <AlertTriangle className="h-4 w-4" />
      )}
    </div>
  );
}

export function NotificationsMenu() {
  const {
    notifications,
    readNotificationIds,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    insuranceReminder,
    updateInsuranceReminder,
    addCustomReminder,
    deleteCustomReminder,
  } = useGarage();

  const [open, setOpen] = useState(false);
  const [panelMode, setPanelMode] = useState<"list" | "insurance" | "new">(
    "list"
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPanelMode("list");
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setPanelMode("list");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Notificações e alertas"
        aria-label={`Notificações (${unreadCount} não lidas)`}
        className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#F8F9FA] text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold tabular-nums text-white ring-2 ring-white dark:ring-[#090B10]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[68px] z-50 w-auto overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.14)] dark:border-slate-800 dark:bg-[#131722] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[415px]">
          {/* Panel Header */}
          <div className="flex items-center justify-between gap-2 px-5 py-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Notificações
              </h2>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                  {unreadCount} novas
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  title="Marcar todas como lidas"
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-blue-600 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Lidas
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setPanelMode((prev) => (prev === "new" ? "list" : "new"))
                }
                title="Criar lembrete personalizado"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
                  panelMode === "new"
                    ? "bg-blue-600 text-white"
                    : "text-slate-500 hover:bg-[#F8F9FA] hover:text-slate-900 dark:hover:bg-[#1B202E] dark:hover:text-white"
                }`}
              >
                <Plus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setPanelMode((prev) =>
                    prev === "insurance" ? "list" : "insurance"
                  )
                }
                title="Configurar parcela do seguro"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition cursor-pointer ${
                  panelMode === "insurance"
                    ? "bg-slate-900 text-white dark:bg-blue-600"
                    : "text-slate-500 hover:bg-[#F8F9FA] hover:text-slate-900 dark:hover:bg-[#1B202E] dark:hover:text-white"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-[440px] space-y-2.5 overflow-y-auto px-4 pb-4">
            {panelMode === "insurance" && (
              <InsuranceConfigForm
                initial={insuranceReminder}
                onSave={(cfg) => {
                  updateInsuranceReminder(cfg);
                  setPanelMode("list");
                }}
                onCancel={() => setPanelMode("list")}
              />
            )}

            {panelMode === "new" && (
              <CustomReminderForm
                onSave={(payload) => {
                  addCustomReminder(payload);
                  setPanelMode("list");
                }}
                onCancel={() => setPanelMode("list")}
              />
            )}

            {notifications.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F9FA] py-10 text-center dark:bg-[#1B202E]">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Tudo em dia por aqui!
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Use o botão + acima para criar um lembrete personalizado.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = readNotificationIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 rounded-2xl p-3.5 transition ${
                      isRead
                        ? "bg-transparent opacity-65 hover:bg-[#F8F9FA]/70 dark:hover:bg-[#1B202E]/40"
                        : "bg-[#F8F9FA] dark:bg-[#1B202E]"
                    }`}
                  >
                    <NotificationIcon item={item} />

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        {item.href ? (
                          <Link
                            href={item.href}
                            onClick={() => {
                              markNotificationRead(item.id);
                              setOpen(false);
                            }}
                            className="text-xs font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                        )}

                        {!isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.message}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          {item.calendarUrl && (
                            <a
                              href={item.calendarUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Adicionar ao Google Agenda (1 clique)"
                              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 transition hover:bg-blue-600 hover:text-white dark:bg-[#131722] dark:text-blue-400 dark:hover:bg-blue-600 dark:hover:text-white"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              Agenda
                            </a>
                          )}

                          {item.customReminderId && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteCustomReminder(item.customReminderId!)
                              }
                              title="Remover lembrete"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>

                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(item.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:bg-blue-600 hover:text-white dark:bg-[#131722] dark:text-slate-200 dark:hover:bg-blue-600 cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            Lida
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
