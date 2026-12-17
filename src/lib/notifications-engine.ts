import { buildGoogleCalendarUrl } from "@/lib/calendar-link";
import {
  formatCurrency,
  formatDatePtBr,
  formatKm,
} from "@/lib/maintenance-engine";
import type {
  AppNotification,
  CustomReminder,
  EvaluatedMaintenanceItem,
  InsuranceReminderConfig,
} from "@/types/maintenance";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function clampDayInMonth(year: number, monthIndex0: number, day: number): number {
  const lastDay = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  return Math.min(Math.max(1, day), lastDay);
}

function toIsoUtc(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / MS_PER_DAY
  );
}

export function getNextInsuranceDueDate(
  dueDay: number,
  todayIso: string
): { dueIso: string; daysUntil: number; cycleKey: string } {
  const [y, m] = todayIso.split("-").map(Number);
  const monthIdx = m - 1;

  const thisMonthDay = clampDayInMonth(y, monthIdx, dueDay);
  const thisMonthIso = toIsoUtc(y, monthIdx, thisMonthDay);
  const diffThisMonth = diffDaysIso(todayIso, thisMonthIso);

  if (diffThisMonth >= -3) {
    return {
      dueIso: thisMonthIso,
      daysUntil: diffThisMonth,
      cycleKey: `${y}-${String(m).padStart(2, "0")}`,
    };
  }

  const nextDate = new Date(Date.UTC(y, monthIdx + 1, 1));
  const ny = nextDate.getUTCFullYear();
  const nm = nextDate.getUTCMonth();
  const nextDay = clampDayInMonth(ny, nm, dueDay);
  const nextIso = toIsoUtc(ny, nm, nextDay);

  return {
    dueIso: nextIso,
    daysUntil: diffDaysIso(todayIso, nextIso),
    cycleKey: `${ny}-${String(nm + 1).padStart(2, "0")}`,
  };
}

function resolveCustomReminderOccurrence(
  reminder: CustomReminder,
  todayIso: string
): { dueIso: string; daysUntil: number; cycleKey: string } {
  const [, rm, rd] = reminder.due_date.split("-").map(Number);

  if (reminder.recurrence === "monthly") {
    return getNextInsuranceDueDate(rd || 1, todayIso);
  }

  if (reminder.recurrence === "yearly") {
    const [ty] = todayIso.split("-").map(Number);
    const thisYearDay = clampDayInMonth(ty, (rm || 1) - 1, rd || 1);
    const thisYearIso = toIsoUtc(ty, (rm || 1) - 1, thisYearDay);
    const diff = diffDaysIso(todayIso, thisYearIso);
    if (diff >= -7) {
      return { dueIso: thisYearIso, daysUntil: diff, cycleKey: `${ty}` };
    }
    const nextYear = ty + 1;
    const nextDay = clampDayInMonth(nextYear, (rm || 1) - 1, rd || 1);
    const nextIso = toIsoUtc(nextYear, (rm || 1) - 1, nextDay);
    return {
      dueIso: nextIso,
      daysUntil: diffDaysIso(todayIso, nextIso),
      cycleKey: `${nextYear}`,
    };
  }

  return {
    dueIso: reminder.due_date,
    daysUntil: diffDaysIso(todayIso, reminder.due_date),
    cycleKey: reminder.due_date,
  };
}

export function buildNotifications(
  evaluatedItems: EvaluatedMaintenanceItem[],
  insurance: InsuranceReminderConfig | undefined,
  customReminders: CustomReminder[] | undefined,
  todayIso: string,
  vehicleLabel: string = "MyAuto"
): AppNotification[] {
  const list: AppNotification[] = [];

  // 1. Parcela do Seguro (aviso antecipado configurável)
  if (insurance && insurance.enabled) {
    const { dueIso, daysUntil, cycleKey } = getNextInsuranceDueDate(
      insurance.due_day,
      todayIso
    );

    if (daysUntil <= insurance.warning_days_before) {
      const valueText =
        insurance.installment_value !== null
          ? ` (${formatCurrency(insurance.installment_value)})`
          : "";
      const insurerPrefix = insurance.insurer_name
        ? `${insurance.insurer_name} • `
        : "";

      let title = "Parcela do seguro próxima";
      let severity: AppNotification["severity"] = "warning";
      let timingText = `Vence em ${daysUntil} ${daysUntil === 1 ? "dia" : "dias"} (${formatDatePtBr(dueIso)})`;

      if (daysUntil < 0) {
        title = "Parcela do seguro vencida";
        severity = "critical";
        timingText = `Venceu há ${Math.abs(daysUntil)} ${Math.abs(daysUntil) === 1 ? "dia" : "dias"} (${formatDatePtBr(dueIso)})`;
      } else if (daysUntil === 0) {
        title = "Parcela do seguro vence hoje";
        severity = "critical";
        timingText = `Vencimento hoje (${formatDatePtBr(dueIso)})`;
      }

      list.push({
        id: `insurance-${cycleKey}-${severity}`,
        kind: "insurance",
        severity,
        title: `${title}${valueText}`,
        message: `${insurerPrefix}${timingText}.`,
        meta: `Todo dia ${insurance.due_day}`,
        calendarUrl: buildGoogleCalendarUrl({
          title: `Parcela Seguro (${vehicleLabel})${valueText}`,
          dateIso: dueIso,
          details: `${insurerPrefix}Lembrete gerado pelo MyAuto.`,
          recurrence: "monthly",
        }),
      });
    }
  }

  // 2. Lembretes Personalizados
  for (const reminder of customReminders ?? []) {
    if (!reminder.enabled) continue;
    const { dueIso, daysUntil, cycleKey } = resolveCustomReminderOccurrence(
      reminder,
      todayIso
    );

    if (daysUntil <= reminder.warning_days_before) {
      const valueText =
        reminder.amount !== null ? ` (${formatCurrency(reminder.amount)})` : "";
      const severity: AppNotification["severity"] =
        daysUntil <= 0 ? "critical" : "warning";
      const timingText =
        daysUntil < 0
          ? `Venceu há ${Math.abs(daysUntil)}d (${formatDatePtBr(dueIso)})`
          : daysUntil === 0
            ? `Vence hoje (${formatDatePtBr(dueIso)})`
            : `Em ${daysUntil} ${daysUntil === 1 ? "dia" : "dias"} (${formatDatePtBr(dueIso)})`;

      list.push({
        id: `custom-${reminder.id}-${cycleKey}-${severity}`,
        kind: "alert",
        severity,
        title: `${reminder.title}${valueText}`,
        message: reminder.notes
          ? `${timingText} • ${reminder.notes}`
          : `${timingText}.`,
        meta:
          reminder.recurrence === "monthly"
            ? "Mensal"
            : reminder.recurrence === "yearly"
              ? "Anual"
              : "Lembrete único",
        customReminderId: reminder.id,
        calendarUrl: buildGoogleCalendarUrl({
          title: `${reminder.title} — ${vehicleLabel}${valueText}`,
          dateIso: dueIso,
          details: reminder.notes || "Lembrete personalizado MyAuto.",
          recurrence: reminder.recurrence,
        }),
      });
    }
  }

  // 3. Manutenções vencidas ou em atenção (itens "A verificar" não geram alerta falso de vencimento)
  for (const item of evaluatedItems) {
    if (item.status === "ok" || item.status === "to_verify") continue;

    const parts: string[] = [];
    if (item.kmRemaining !== null) {
      parts.push(
        item.kmRemaining <= 0
          ? `passou ${formatKm(Math.abs(item.kmRemaining))}`
          : `faltam ${formatKm(item.kmRemaining)}`
      );
    }
    if (item.daysRemaining !== null) {
      parts.push(
        item.daysRemaining <= 0
          ? `venceu há ${Math.abs(item.daysRemaining)}d`
          : `faltam ${item.daysRemaining}d`
      );
    }

    const isOverdue = item.status === "overdue";
    const targetDateIso = item.nextDueDate ?? todayIso;

    list.push({
      id: `maint-${item.id}-${item.status}`,
      kind: item.category === "documentacao" ? "alert" : "maintenance",
      severity: isOverdue ? "critical" : "warning",
      title: isOverdue ? `Vencido: ${item.name}` : `Atenção: ${item.name}`,
      message:
        parts.length > 0
          ? `Prazo ${parts.join(" • ")}.`
          : "Verifique o prazo desta manutenção.",
      href: `/manutencoes?status=${item.status}`,
      meta: isOverdue ? "Ação imediata" : "Aviso antecipado",
      calendarUrl: buildGoogleCalendarUrl({
        title: `Manutenção: ${item.name} (${vehicleLabel})`,
        dateIso: targetDateIso >= todayIso ? targetDateIso : todayIso,
        details: `${item.description || item.name} — Agendado via MyAuto.`,
      }),
    });
  }

  const severityOrder: Record<AppNotification["severity"], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  return list.sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );
}
