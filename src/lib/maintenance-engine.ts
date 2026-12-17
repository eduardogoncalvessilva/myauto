import type {
  EvaluatedMaintenanceItem,
  HotspotRegion,
  MaintenanceCategory,
  MaintenanceItem,
  MaintenanceStatus,
  UsageProfile,
  VehicleHealthScore,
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
  to_verify: "A verificar",
};

const CATEGORY_HEALTH_WEIGHTS: Record<MaintenanceCategory, number> = {
  motor: 3.0,
  pneus_freios: 2.8,
  eletrica_cabine: 1.5,
  documentacao: 1.2,
};

const STATUS_HEALTH_FACTOR: Record<MaintenanceStatus, number> = {
  ok: 1.0,
  warning: 0.6,
  to_verify: 0.5,
  overdue: 0.0,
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
  referenceDateIso: string = getTodayIso(),
  usageProfile: UsageProfile = "normal"
): EvaluatedMaintenanceItem {
  const isSevereAdjusted =
    usageProfile === "severe" && item.category !== "documentacao";

  const effectiveIntervalKm =
    item.interval_km !== null
      ? isSevereAdjusted
        ? Math.max(500, Math.round(item.interval_km * 0.5))
        : item.interval_km
      : null;

  const effectiveIntervalMonths =
    item.interval_months !== null
      ? isSevereAdjusted
        ? Math.max(1, Math.ceil(item.interval_months * 0.5))
        : item.interval_months
      : null;

  // 4th status: "to_verify" (used-car onboarding / unknown history)
  if (item.needs_verification) {
    return {
      ...item,
      status: "to_verify",
      effectiveIntervalKm,
      effectiveIntervalMonths,
      isSevereAdjusted,
      kmRemaining: null,
      daysRemaining: null,
      nextDueKm: null,
      nextDueDate: null,
      dueReason: null,
      kmProgress: null,
      dateProgress: null,
      urgencyScore: 2500,
    };
  }

  const nextDueKm =
    effectiveIntervalKm !== null
      ? item.last_service_km + effectiveIntervalKm
      : null;
  const kmRemaining = nextDueKm !== null ? nextDueKm - currentKm : null;

  const nextDueDate =
    effectiveIntervalMonths !== null
      ? addMonthsIso(item.last_service_date, effectiveIntervalMonths)
      : null;
  const daysRemaining =
    nextDueDate !== null ? diffDays(referenceDateIso, nextDueDate) : null;

  const kmProgress =
    effectiveIntervalKm !== null && effectiveIntervalKm > 0
      ? Math.max(
          0,
          Math.round(
            ((currentKm - item.last_service_km) / effectiveIntervalKm) * 100
          )
        )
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
    to_verify: 1,
    warning: 2,
    overdue: 3,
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
      dueReason =
        Math.abs(kmPct - datePct) <= 5
          ? "both"
          : kmPct > datePct
            ? "km"
            : "date";
    }
  } else if (kmRemaining !== null) {
    dueReason = "km";
  } else if (daysRemaining !== null) {
    dueReason = "date";
  }

  // Higher urgencyScore = needs attention sooner
  const maxProgress = Math.max(kmProgress ?? 0, dateProgress ?? 0);
  const statusWeight =
    status === "overdue" ? 10000 : status === "warning" ? 5000 : 0;
  const urgencyScore = statusWeight + maxProgress;

  return {
    ...item,
    status,
    effectiveIntervalKm,
    effectiveIntervalMonths,
    isSevereAdjusted,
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
  referenceDateIso: string = getTodayIso(),
  usageProfile: UsageProfile = "normal"
): EvaluatedMaintenanceItem[] {
  return items
    .map((item) =>
      evaluateMaintenanceItem(item, currentKm, referenceDateIso, usageProfile)
    )
    .sort((a, b) => b.urgencyScore - a.urgencyScore);
}

export function calculateVehicleHealthScore(
  items: EvaluatedMaintenanceItem[]
): VehicleHealthScore {
  let okCount = 0;
  let warningCount = 0;
  let overdueCount = 0;
  let toVerifyCount = 0;

  let totalWeight = 0;
  let earnedWeight = 0;

  for (const item of items) {
    if (item.status === "ok") okCount++;
    else if (item.status === "warning") warningCount++;
    else if (item.status === "overdue") overdueCount++;
    else if (item.status === "to_verify") toVerifyCount++;

    const weight = CATEGORY_HEALTH_WEIGHTS[item.category] ?? 1.5;
    totalWeight += weight;
    earnedWeight += weight * (STATUS_HEALTH_FACTOR[item.status] ?? 1.0);
  }

  const score =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;

  let label = "Excelente";
  let tone: VehicleHealthScore["tone"] = "excellent";
  if (score < 40) {
    label = "Crítico";
    tone = "critical";
  } else if (score < 65) {
    label = "Requer atenção";
    tone = "attention";
  } else if (score < 85) {
    label = "Bom";
    tone = "good";
  }

  return {
    score,
    label,
    tone,
    overdueCount,
    warningCount,
    toVerifyCount,
    okCount,
  };
}

export function getHotspotWorstStatus(
  items: EvaluatedMaintenanceItem[],
  region: HotspotRegion
): MaintenanceStatus {
  const regionItems = items.filter((item) => item.region_hotspot === region);
  if (regionItems.some((item) => item.status === "overdue")) return "overdue";
  if (regionItems.some((item) => item.status === "warning")) return "warning";
  if (regionItems.some((item) => item.status === "to_verify")) return "to_verify";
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
