import type {
  EvaluatedMaintenanceItem,
  HotspotRegion,
  MaintenanceCategory,
  MaintenanceItem,
  MaintenanceStatus,
} from "@/types/maintenance";

export const CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  motor: "Motor e Fluidos",
  pneus_freios: "Pneus e Freios",
  eletrica_cabine: "Elétrica e Cabine",
  documentacao: "Documentação",
};

export const HOTSPOT_LABELS: Record<HotspotRegion, string> = {
  engine: "Motor / Capô",
  wheels: "Rodas e Freios",
  cabin: "Cabine e Elétrica",
  general: "Geral e Docs",
};

export const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  ok: "Em dia",
  warning: "Atenção",
  overdue: "Vencido",
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function addMonthsIso(dateIso: string, months: number): string {
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const targetMonth = date.getUTCMonth() + months;
  date.setUTCMonth(targetMonth);
  // Handle end-of-month rollover (e.g., Jan 31 + 1 month -> Feb 28/29)
  if (date.getUTCDate() !== day && day > 28) {
    date.setUTCDate(0);
  }
  return date.toISOString().slice(0, 10);
}

function diffDays(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / MS_PER_DAY);
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function evaluateMaintenanceItem(
  item: MaintenanceItem,
  currentKm: number,
  referenceDateIso: string = getTodayIso()
): EvaluatedMaintenanceItem {
  const nextDueKm =
    item.interval_km !== null ? item.last_service_km + item.interval_km : null;
  const kmRemaining = nextDueKm !== null ? nextDueKm - currentKm : null;

  const nextDueDate =
    item.interval_months !== null
      ? addMonthsIso(item.last_service_date, item.interval_months)
      : null;
  const daysRemaining =
    nextDueDate !== null ? diffDays(referenceDateIso, nextDueDate) : null;

  const kmProgress =
    item.interval_km !== null && item.interval_km > 0
      ? Math.max(0, Math.round(((currentKm - item.last_service_km) / item.interval_km) * 100))
      : null;

  let dateProgress: number | null = null;
  if (nextDueDate !== null) {
    const totalDays = Math.max(1, diffDays(item.last_service_date, nextDueDate));
    const elapsedDays = diffDays(item.last_service_date, referenceDateIso);
    dateProgress = Math.max(0, Math.round((elapsedDays / totalDays) * 100));
  }

  const kmStatus: MaintenanceStatus =
    kmRemaining === null
      ? "ok"
      : kmRemaining <= 0
        ? "overdue"
        : kmRemaining <= item.warning_km_threshold
          ? "warning"
          : "ok";

  const dateStatus: MaintenanceStatus =
    daysRemaining === null
      ? "ok"
      : daysRemaining <= 0
        ? "overdue"
        : daysRemaining <= item.warning_days_threshold
          ? "warning"
          : "ok";

  const rank: Record<MaintenanceStatus, number> = {
    ok: 0,
    warning: 1,
    overdue: 2,
  };

  const status: MaintenanceStatus =
    rank[kmStatus] >= rank[dateStatus] ? kmStatus : dateStatus;

  let dueReason: "km" | "date" | "both" | null = null;
  if (kmRemaining !== null && daysRemaining !== null) {
    if (rank[kmStatus] > rank[dateStatus]) {
      dueReason = "km";
    } else if (rank[dateStatus] > rank[kmStatus]) {
      dueReason = "date";
    } else {
      const kmPct = kmProgress ?? 0;
      const datePct = dateProgress ?? 0;
      dueReason = Math.abs(kmPct - datePct) <= 5 ? "both" : kmPct > datePct ? "km" : "date";
    }
  } else if (kmRemaining !== null) {
    dueReason = "km";
  } else if (daysRemaining !== null) {
    dueReason = "date";
  }

  // Higher urgencyScore = needs attention sooner
  const maxProgress = Math.max(kmProgress ?? 0, dateProgress ?? 0);
  const statusWeight = status === "overdue" ? 10000 : status === "warning" ? 5000 : 0;
  const urgencyScore = statusWeight + maxProgress;

  return {
    ...item,
    status,
    kmRemaining,
    daysRemaining,
    nextDueKm,
    nextDueDate,
    dueReason,
    kmProgress,
    dateProgress,
    urgencyScore,
  };
}

export function evaluateAllItems(
  items: MaintenanceItem[],
  currentKm: number,
  referenceDateIso: string = getTodayIso()
): EvaluatedMaintenanceItem[] {
  return items
    .map((item) => evaluateMaintenanceItem(item, currentKm, referenceDateIso))
    .sort((a, b) => b.urgencyScore - a.urgencyScore);
}

export function getHotspotWorstStatus(
  items: EvaluatedMaintenanceItem[],
  region: HotspotRegion
): MaintenanceStatus {
  const regionItems = items.filter((item) => item.region_hotspot === region);
  if (regionItems.some((item) => item.status === "overdue")) return "overdue";
  if (regionItems.some((item) => item.status === "warning")) return "warning";
  return "ok";
}

export function formatKm(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value) + " km";
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatDatePtBr(dateIso: string): string {
  const [year, month, day] = dateIso.split("-");
  if (!year || !month || !day) return dateIso;
  return `${day}/${month}/${year}`;
}
