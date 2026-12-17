import { formatKm } from "@/lib/maintenance-engine";
import type { EvaluatedMaintenanceItem, Vehicle } from "@/types/maintenance";

export interface WorkshopSummaryOptions {
  includeOverdue: boolean;
  includeWarning: boolean;
  includeToVerify: boolean;
}

function formatItemLine(item: EvaluatedMaintenanceItem): string {
  const details: string[] = [];
  if (item.part_code?.trim()) {
    details.push(`Peça/Ref: ${item.part_code.trim()}`);
  }
  if (item.status === "to_verify") {
    details.push("verificar estado/histórico");
  } else if (item.kmRemaining !== null) {
    details.push(
      item.kmRemaining <= 0
        ? `passou ${formatKm(Math.abs(item.kmRemaining))}`
        : `faltam ${formatKm(item.kmRemaining)}`
    );
  } else if (item.daysRemaining !== null) {
    details.push(
      item.daysRemaining <= 0
        ? `venceu há ${Math.abs(item.daysRemaining)}d`
        : `faltam ${item.daysRemaining}d`
    );
  }
  const suffix = details.length > 0 ? ` (${details.join(" • ")})` : "";
  return `• ${item.name}${suffix}`;
}

export function buildWorkshopSummaryText(
  vehicle: Vehicle,
  items: EvaluatedMaintenanceItem[],
  options: WorkshopSummaryOptions = {
    includeOverdue: true,
    includeWarning: true,
    includeToVerify: true,
  }
): string {
  const overdue = options.includeOverdue
    ? items.filter((i) => i.status === "overdue")
    : [];
  const warning = options.includeWarning
    ? items.filter((i) => i.status === "warning")
    : [];
  const toVerify = options.includeToVerify
    ? items.filter((i) => i.status === "to_verify")
    : [];

  const lines: string[] = [];
  lines.push(
    `*Resumo para Oficina — ${vehicle.brand} ${vehicle.model} ${vehicle.trim} ${vehicle.year}*`
  );
  lines.push(
    `Motor: ${vehicle.engine} • Câmbio: ${vehicle.transmission} • Odômetro: ${formatKm(vehicle.current_km)}`
  );
  if (vehicle.plate) {
    lines.push(`Placa: ${vehicle.plate}`);
  }
  if (vehicle.usage_profile === "severe") {
    lines.push(`Perfil de uso: Uso Severo (intervalos reduzidos)`);
  }
  lines.push("");
  lines.push("*Especificações obrigatórias:*");
  if (vehicle.oil_spec) {
    lines.push(`• Óleo: ${vehicle.oil_spec}`);
  }
  if (vehicle.tire_pressure_front || vehicle.tire_pressure_rear) {
    lines.push(
      `• Calibragem: ${vehicle.tire_pressure_front} Diant / ${vehicle.tire_pressure_rear} Tras`
    );
  }

  if (overdue.length > 0) {
    lines.push("");
    lines.push(`*🔴 Vencidos (${overdue.length}):*`);
    for (const item of overdue) {
      lines.push(formatItemLine(item));
    }
  }

  if (warning.length > 0) {
    lines.push("");
    lines.push(`*🟡 Atenção / Próximos (${warning.length}):*`);
    for (const item of warning) {
      lines.push(formatItemLine(item));
    }
  }

  if (toVerify.length > 0) {
    lines.push("");
    lines.push(`*🟣 A verificar / Inspecionar (${toVerify.length}):*`);
    for (const item of toVerify) {
      lines.push(formatItemLine(item));
    }
  }

  if (overdue.length === 0 && warning.length === 0 && toVerify.length === 0) {
    lines.push("");
    lines.push("Nenhum item pendente selecionado — revisão preventiva geral.");
  }

  lines.push("");
  lines.push("_Gerado pelo MyAuto_");
  return lines.join("\n");
}

export function buildWhatsAppSummaryUrl(text: string, phone?: string): string {
  const digits = phone ? phone.replace(/\D/g, "") : "";
  const formattedPhone =
    digits.length >= 10
      ? digits.startsWith("55")
        ? digits
        : `55${digits}`
      : "";
  const encoded = encodeURIComponent(text);
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
