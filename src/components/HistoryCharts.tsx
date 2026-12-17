"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABELS, formatCurrency } from "@/lib/maintenance-engine";
import type {
  MaintenanceCategory,
  MaintenanceItem,
  MaintenanceLog,
} from "@/types/maintenance";

const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const CATEGORY_COLORS: Record<MaintenanceCategory | "outros", string> = {
  motor: "#2563EB",
  pneus_freios: "#0EA5E9",
  eletrica_cabine: "#10B981",
  documentacao: "#8B5CF6",
  outros: "#94A3B8",
};

interface HistoryChartsProps {
  logs: MaintenanceLog[];
  items: MaintenanceItem[];
}

export function HistoryCharts({ logs, items }: HistoryChartsProps) {
  const itemCategoryMap = useMemo(() => {
    const map = new Map<string, MaintenanceCategory>();
    for (const item of items) {
      map.set(item.id, item.category);
    }
    return map;
  }, [items]);

  // 1. Monthly spending series (sorted chronologically)
  const monthlyData = useMemo(() => {
    const buckets = new Map<string, number>();
    for (const log of logs) {
      if (!log.cost || log.cost <= 0) continue;
      const ym = log.service_date.slice(0, 7); // YYYY-MM
      buckets.set(ym, (buckets.get(ym) ?? 0) + log.cost);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, total]) => {
        const [y, m] = ym.split("-").map(Number);
        const label = `${MONTH_SHORT_PT[(m || 1) - 1]}/${String(y).slice(-2)}`;
        return { ym, label, total: Number(total.toFixed(2)) };
      });
  }, [logs]);

  // 2. Category breakdown series
  const categoryData = useMemo(() => {
    const buckets = new Map<MaintenanceCategory | "outros", number>();
    for (const log of logs) {
      if (!log.cost || log.cost <= 0) continue;
      const cat =
        (log.item_id ? itemCategoryMap.get(log.item_id) : undefined) ??
        "outros";
      buckets.set(cat, (buckets.get(cat) ?? 0) + log.cost);
    }

    const totalAll = Array.from(buckets.values()).reduce((a, b) => a + b, 0);

    return Array.from(buckets.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([key, value]) => ({
        key,
        name: key === "outros" ? "Outros" : CATEGORY_LABELS[key],
        value: Number(value.toFixed(2)),
        percent: totalAll > 0 ? Math.round((value / totalAll) * 100) : 0,
        color: CATEGORY_COLORS[key],
      }));
  }, [logs, itemCategoryMap]);

  const totalCost = useMemo(
    () => categoryData.reduce((acc, item) => acc + item.value, 0),
    [categoryData]
  );

  if (monthlyData.length === 0 && categoryData.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Monthly Spending Bar Chart */}
      <Card className="lg:col-span-7">
        <CardHeader>
          <div>
            <CardTitle>Gastos por Mês</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Evolução dos investimentos no período selecionado
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full rounded-2xl bg-white p-4 dark:bg-[#1B202E]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#94A3B8"
                  strokeOpacity={0.14}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  tickFormatter={(v) => `R$${v}`}
                />
                <Tooltip
                  cursor={{ fill: "rgba(37, 99, 235, 0.06)", radius: 10 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as {
                      label: string;
                      total: number;
                    };
                    return (
                      <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-lg dark:border-slate-800 dark:bg-[#131722]">
                        <p className="text-[11px] font-medium text-slate-500">
                          {row.label}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-950 dark:text-white">
                          {formatCurrency(row.total)}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="total"
                  fill="#2563EB"
                  radius={[10, 10, 4, 4]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Category Breakdown Donut Chart */}
      <Card className="lg:col-span-5">
        <CardHeader>
          <div>
            <CardTitle>Gastos por Categoria</CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              Distribuição do total investido por sistema
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-5 rounded-2xl bg-white p-5 sm:flex-row dark:bg-[#1B202E]">
            <div className="relative h-[220px] w-[220px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as {
                        name: string;
                        value: number;
                        percent: number;
                      };
                      return (
                        <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-lg dark:border-slate-800 dark:bg-[#131722]">
                          <p className="text-[11px] font-medium text-slate-500">
                            {row.name}
                          </p>
                          <p className="text-sm font-semibold tabular-nums text-slate-950 dark:text-white">
                            {formatCurrency(row.value)} ({row.percent}%)
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Total Label */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-slate-400">
                  Total
                </span>
                <span className="text-base font-semibold tabular-nums text-slate-950 dark:text-white">
                  {formatCurrency(totalCost)}
                </span>
              </div>
            </div>

            {/* Clean Legend List */}
            <div className="w-full flex-1 space-y-2.5">
              {categoryData.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                      {entry.name}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                    {entry.percent}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
