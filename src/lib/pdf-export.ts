import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatCurrency,
  formatDatePtBr,
  formatKm,
  getTodayIso,
} from "@/lib/maintenance-engine";
import type { MaintenanceLog, Vehicle } from "@/types/maintenance";

export function exportMaintenanceDossierPdf({
  vehicle,
  logs,
  periodLabel,
}: {
  vehicle: Vehicle;
  logs: MaintenanceLog[];
  periodLabel: string;
}): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const todayFormatted = formatDatePtBr(getTodayIso());

  // Top Brand Accent Strip
  doc.setFillColor(37, 99, 235); // #2563EB
  doc.rect(0, 0, pageWidth, 4, "F");

  // Header Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("MyAuto", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text("Dossiê de Manutenção Preventiva", 14, 24);

  doc.setFontSize(9);
  doc.text(`Emitido em ${todayFormatted}`, pageWidth - 14, 18, {
    align: "right",
  });
  doc.text(`Período: ${periodLabel}`, pageWidth - 14, 23.5, {
    align: "right",
  });

  // Vehicle Info Card
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(14, 30, pageWidth - 28, 30, 4, 4, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${vehicle.brand} ${vehicle.model} ${vehicle.trim} ${vehicle.year}`,
    20,
    39
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Motorização: ${vehicle.engine}  •  Câmbio: ${vehicle.transmission}  •  Cor: ${vehicle.color}`,
    20,
    45.5
  );
  doc.text(
    `Placa: ${vehicle.plate || "Não informada"}  •  Odômetro atual: ${formatKm(vehicle.current_km)}`,
    20,
    51
  );
  doc.text(
    `Óleo: ${vehicle.oil_spec}  •  Calibragem: ${vehicle.tire_pressure_front} / ${vehicle.tire_pressure_rear}`,
    20,
    56.5
  );

  // KPIs Summary Row
  const totalCost = logs.reduce((acc, log) => acc + (log.cost ?? 0), 0);
  const withCost = logs.filter((l) => l.cost !== null);
  const avgCost = withCost.length > 0 ? totalCost / withCost.length : 0;

  const boxWidth = (pageWidth - 28 - 8) / 3;
  const kpis = [
    { label: "Total investido", value: formatCurrency(totalCost) },
    { label: "Serviços registrados", value: String(logs.length) },
    { label: "Ticket médio", value: formatCurrency(avgCost) },
  ];

  kpis.forEach((kpi, index) => {
    const x = 14 + index * (boxWidth + 4);
    doc.setFillColor(248, 249, 250);
    doc.roundedRect(x, 65, boxWidth, 18, 3, 3, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 5, 71.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 5, 78.5);
  });

  // Services Table
  const tableRows = logs.map((log) => [
    formatDatePtBr(log.service_date),
    log.item_name,
    formatKm(log.service_km),
    log.location || "—",
    log.notes || "—",
    log.cost !== null ? formatCurrency(log.cost) : "—",
  ]);

  autoTable(doc, {
    startY: 90,
    head: [["Data", "Serviço", "Km", "Oficina / Local", "Observações", "Valor"]],
    body:
      tableRows.length > 0
        ? tableRows
        : [["—", "Nenhum serviço registrado neste período.", "—", "—", "—", "—"]],
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      2: { cellWidth: 22, halign: "right" },
      5: { cellWidth: 24, halign: "right", fontStyle: "bold" },
    },
    margin: { left: 14, right: 14 },
  });

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Gerado por MyAuto • Página ${i} de ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: "center" }
    );
  }

  const safeModel = `${vehicle.brand}-${vehicle.model}-${vehicle.year}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  doc.save(`dossie-myauto-${safeModel}.pdf`);
}
