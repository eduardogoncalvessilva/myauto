export type MaintenanceCategory =
  | "motor"
  | "pneus_freios"
  | "eletrica_cabine"
  | "documentacao";

export type HotspotRegion = "engine" | "wheels" | "cabin" | "general";

export type MaintenanceStatus = "ok" | "warning" | "overdue" | "to_verify";

export type VehicleType = "car" | "motorcycle";

export type UsageProfile = "normal" | "severe";

export interface Vehicle {
  id: string;
  owner_id: string;
  vehicle_type: VehicleType;
  name: string;
  brand: string;
  model: string;
  trim: string;
  year: number;
  engine: string;
  transmission: string;
  color: string;
  paint_hex?: string | null;
  model_url?: string | null;
  model_rotation?: [number, number, number]; // degrees [pitchX, yawY, rollZ]
  custom_hotspots?: Partial<Record<HotspotRegion, [number, number, number]>>;
  plate: string;
  current_km: number;
  usage_profile?: UsageProfile;
  oil_spec: string;
  tire_pressure_front: string;
  tire_pressure_rear: string;
  notes: string;
  updated_at: string;
}

export interface MaintenanceItem {
  id: string;
  vehicle_id: string;
  name: string;
  category: MaintenanceCategory;
  region_hotspot: HotspotRegion;
  description: string;
  interval_km: number | null;
  interval_months: number | null;
  last_service_km: number;
  last_service_date: string; // ISO YYYY-MM-DD
  warning_km_threshold: number;
  warning_days_threshold: number;
  estimated_cost?: number | null;
  needs_verification?: boolean;
  part_code?: string | null;
}

export interface MaintenanceLog {
  id: string;
  vehicle_id: string;
  item_id: string | null;
  item_name: string;
  service_date: string; // ISO YYYY-MM-DD
  service_km: number;
  cost: number | null;
  location: string;
  notes: string;
  created_at: string;
}

export interface EvaluatedMaintenanceItem extends MaintenanceItem {
  status: MaintenanceStatus;
  effectiveIntervalKm: number | null;
  effectiveIntervalMonths: number | null;
  isSevereAdjusted: boolean;
  kmRemaining: number | null;
  daysRemaining: number | null;
  nextDueKm: number | null;
  nextDueDate: string | null;
  dueReason: "km" | "date" | "both" | null;
  kmProgress: number | null;
  dateProgress: number | null;
  urgencyScore: number;
}

export interface VehicleHealthScore {
  score: number; // 0..100
  label: string;
  tone: "excellent" | "good" | "attention" | "critical";
  overdueCount: number;
  warningCount: number;
  toVerifyCount: number;
  okCount: number;
}

export interface InsuranceReminderConfig {
  enabled: boolean;
  due_day: number; // 1..31
  warning_days_before: number; // e.g., 5 days before
  installment_value: number | null;
  insurer_name: string;
}

export type ReminderRecurrence = "once" | "monthly" | "yearly";

export interface CustomReminder {
  id: string;
  title: string;
  due_date: string; // ISO YYYY-MM-DD
  recurrence: ReminderRecurrence;
  warning_days_before: number;
  amount: number | null;
  notes: string;
  enabled: boolean;
}

export type NotificationKind = "insurance" | "maintenance" | "alert";
export type NotificationSeverity = "critical" | "warning" | "info";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  severity: NotificationSeverity;
  title: string;
  message: string;
  href?: string;
  meta?: string;
  calendarUrl?: string;
  customReminderId?: string;
}

export type FuelKind = "gasoline" | "ethanol" | "flex_mix";

export interface GasStation {
  id: string;
  name: string;
  brand: string;
  city: string;
  neighborhood: string;
  notes: string;
  latitude?: number | null;
  longitude?: number | null;
  created_at?: string;
}

export interface FuelLog {
  id: string;
  vehicle_id: string;
  date: string; // ISO YYYY-MM-DD
  odometer_km: number;
  fuel_kind: FuelKind;
  total_amount: number; // R$ total
  gasoline_amount?: number | null; // R$ when flex_mix
  ethanol_amount?: number | null; // R$ when flex_mix
  price_per_liter?: number | null; // optional
  liters?: number | null; // optional (or auto-calculated)
  full_tank: boolean;
  station: string;
  station_id?: string | null;
  notes: string;
}

export interface SavedPart {
  id: string;
  name: string;
  code: string;
  notes: string;
}

export interface SavedContact {
  id: string;
  name: string;
  role: "guincho" | "mecanico" | "borracheiro" | "seguradora" | "outro";
  phone: string;
  notes: string;
}

export interface GarageData {
  vehicle: Vehicle;
  items: MaintenanceItem[];
  logs: MaintenanceLog[];
  fuel_logs?: FuelLog[];
  saved_parts?: SavedPart[];
  saved_contacts?: SavedContact[];
  insurance_reminder?: InsuranceReminderConfig;
  custom_reminders?: CustomReminder[];
}

export interface MultiGarageState {
  activeVehicleId: string;
  garages: GarageData[];
  gas_stations?: GasStation[];
}
