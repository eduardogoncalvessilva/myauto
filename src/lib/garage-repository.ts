import {
  createDemoGasStationsSeed,
  createOnixDemoSeed,
} from "@/data/onix-seed";
import { createDemoMotorcycleSeed } from "@/data/vehicle-templates";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  CustomReminder,
  FuelLog,
  GarageData,
  GasStation,
  InsuranceReminderConfig,
  MaintenanceItem,
  MaintenanceLog,
  MultiGarageState,
  SavedContact,
  SavedPart,
  Vehicle,
} from "@/types/maintenance";

const LEGACY_DEMO_KEY = "mycar_demo_garage_v1";
const MULTI_DEMO_KEY = "mycar_demo_multi_v2";

interface VehicleRow extends Vehicle {
  insurance_reminder?: InsuranceReminderConfig | null;
  custom_reminders?: CustomReminder[] | null;
}

interface SavedPartRow extends SavedPart {
  vehicle_id: string;
}

interface SavedContactRow extends SavedContact {
  vehicle_id: string;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function createInitialDemoMultiState(): MultiGarageState {
  const onix = createOnixDemoSeed();
  const moto = createDemoMotorcycleSeed();
  return {
    activeVehicleId: onix.vehicle.id,
    garages: [onix, moto],
    gas_stations: createDemoGasStationsSeed(),
  };
}

function normalizeVehicle(v: VehicleRow): Vehicle {
  const rawModelUrl =
    v.model_url !== undefined
      ? v.model_url
      : v.vehicle_type === "motorcycle"
        ? null
        : "/models/onix-2024.glb";

  // Redirect legacy unoptimized /models/onix.glb to the lightweight optimized model
  const modelUrl =
    rawModelUrl === "/models/onix.glb" ? "/models/onix-2024.glb" : rawModelUrl;

  const paintHex =
    v.paint_hex !== undefined
      ? v.paint_hex
      : modelUrl === "/models/onix-2024.glb"
        ? "#5c6470"
        : null;

  return {
    id: v.id,
    owner_id: v.owner_id,
    vehicle_type: v.vehicle_type ?? "car",
    name: v.name,
    brand: v.brand,
    model: v.model,
    trim: v.trim,
    year: v.year,
    engine: v.engine,
    transmission: v.transmission,
    color: v.color,
    paint_hex: paintHex,
    model_url: modelUrl,
    model_rotation: v.model_rotation ?? undefined,
    custom_hotspots: v.custom_hotspots ?? undefined,
    plate: v.plate ?? "",
    current_km: Number(v.current_km ?? 0),
    usage_profile: v.usage_profile === "severe" ? "severe" : "normal",
    oil_spec: v.oil_spec ?? "",
    tire_pressure_front: v.tire_pressure_front ?? "",
    tire_pressure_rear: v.tire_pressure_rear ?? "",
    notes: v.notes ?? "",
    updated_at: v.updated_at,
  };
}

function normalizeItem(item: MaintenanceItem): MaintenanceItem {
  return {
    ...item,
    interval_km: toNumberOrNull(item.interval_km),
    interval_months: toNumberOrNull(item.interval_months),
    last_service_km: Number(item.last_service_km ?? 0),
    warning_km_threshold: Number(item.warning_km_threshold ?? 1000),
    warning_days_threshold: Number(item.warning_days_threshold ?? 30),
    estimated_cost: toNumberOrNull(item.estimated_cost),
    needs_verification: Boolean(item.needs_verification),
    part_code: item.part_code ?? "",
  };
}

function normalizeLog(log: MaintenanceLog): MaintenanceLog {
  return {
    ...log,
    service_km: Number(log.service_km ?? 0),
    cost: toNumberOrNull(log.cost),
  };
}

function normalizeFuelLog(log: FuelLog): FuelLog {
  return {
    ...log,
    odometer_km: Number(log.odometer_km ?? 0),
    total_amount: Number(log.total_amount ?? 0),
    gasoline_amount: toNumberOrNull(log.gasoline_amount),
    ethanol_amount: toNumberOrNull(log.ethanol_amount),
    price_per_liter: toNumberOrNull(log.price_per_liter),
    liters: toNumberOrNull(log.liters),
    full_tank: Boolean(log.full_tank),
    station: log.station ?? "",
    station_id: log.station_id ?? null,
    notes: log.notes ?? "",
  };
}

function normalizeGasStation(s: GasStation): GasStation {
  return {
    id: s.id,
    name: s.name,
    brand: s.brand ?? "",
    city: s.city ?? "",
    neighborhood: s.neighborhood ?? "",
    notes: s.notes ?? "",
    latitude: toNumberOrNull(s.latitude),
    longitude: toNumberOrNull(s.longitude),
    created_at: s.created_at,
  };
}

export function loadDemoMultiGarage(): MultiGarageState {
  if (typeof window === "undefined") {
    return createInitialDemoMultiState();
  }
  try {
    const rawMulti = window.localStorage.getItem(MULTI_DEMO_KEY);
    if (rawMulti) {
      const parsed = JSON.parse(rawMulti) as MultiGarageState;
      if (parsed.garages && parsed.garages.length > 0) {
        const normalized: MultiGarageState = {
          activeVehicleId: parsed.activeVehicleId || parsed.garages[0].vehicle.id,
          garages: parsed.garages.map((g) => ({
            ...g,
            vehicle: normalizeVehicle(g.vehicle),
          })),
          gas_stations:
            parsed.gas_stations ?? createDemoGasStationsSeed(),
        };
        return normalized;
      }
    }

    // Migrate legacy single-vehicle demo if present
    const rawLegacy = window.localStorage.getItem(LEGACY_DEMO_KEY);
    if (rawLegacy) {
      const legacyOnix = JSON.parse(rawLegacy) as GarageData;
      const fallbackOnix = createOnixDemoSeed();
      const migratedOnix: GarageData = {
        ...legacyOnix,
        vehicle: normalizeVehicle(legacyOnix.vehicle),
        insurance_reminder:
          legacyOnix.insurance_reminder ?? fallbackOnix.insurance_reminder,
      };
      const state: MultiGarageState = {
        activeVehicleId: migratedOnix.vehicle.id,
        garages: [migratedOnix, createDemoMotorcycleSeed()],
      };
      window.localStorage.setItem(MULTI_DEMO_KEY, JSON.stringify(state));
      return state;
    }

    const fresh = createInitialDemoMultiState();
    window.localStorage.setItem(MULTI_DEMO_KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return createInitialDemoMultiState();
  }
}

export function saveDemoMultiGarage(state: MultiGarageState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MULTI_DEMO_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoMultiGarage(): MultiGarageState {
  const fresh = createInitialDemoMultiState();
  saveDemoMultiGarage(fresh);
  return fresh;
}

export async function loadPersonalMultiGarage(
  userId: string
): Promise<MultiGarageState> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase não configurado.");
  }

  const { data: vehiclesData, error: vehicleErr } = await supabase
    .from("vehicles")
    .select("*")
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false });

  if (vehicleErr) throw vehicleErr;

  let vehicles = (vehiclesData ?? []) as VehicleRow[];

  if (vehicles.length === 0) {
    const seed = createOnixDemoSeed();
    const { data: insertedVehicle, error: insertErr } = await supabase
      .from("vehicles")
      .insert({
        owner_id: userId,
        vehicle_type: "car",
        name: seed.vehicle.name,
        brand: seed.vehicle.brand,
        model: seed.vehicle.model,
        trim: seed.vehicle.trim,
        year: seed.vehicle.year,
        engine: seed.vehicle.engine,
        transmission: seed.vehicle.transmission,
        color: seed.vehicle.color,
        paint_hex: seed.vehicle.paint_hex,
        model_url: seed.vehicle.model_url,
        plate: "",
        current_km: 0,
        usage_profile: "normal",
        oil_spec: seed.vehicle.oil_spec,
        tire_pressure_front: seed.vehicle.tire_pressure_front,
        tire_pressure_rear: seed.vehicle.tire_pressure_rear,
        notes: seed.vehicle.notes,
        insurance_reminder: {
          enabled: false,
          due_day: 15,
          warning_days_before: 5,
          installment_value: null,
          insurer_name: "Seguro Auto",
        },
        custom_reminders: [],
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertErr || !insertedVehicle) throw insertErr;
    const createdVehicle = insertedVehicle as VehicleRow;
    vehicles = [createdVehicle];

    const itemsPayload = seed.items.map((item) => ({
      vehicle_id: createdVehicle.id,
      name: item.name,
      category: item.category,
      region_hotspot: item.region_hotspot,
      description: item.description,
      interval_km: item.interval_km,
      interval_months: item.interval_months,
      last_service_km: 0,
      last_service_date: item.last_service_date,
      warning_km_threshold: item.warning_km_threshold,
      warning_days_threshold: item.warning_days_threshold,
      estimated_cost: item.estimated_cost ?? null,
      needs_verification: Boolean(item.needs_verification),
      part_code: item.part_code ?? "",
    }));

    const { error: itemsErr } = await supabase
      .from("maintenance_items")
      .insert(itemsPayload);
    if (itemsErr) throw itemsErr;
  }

  const vehicleIds = vehicles.map((v) => v.id);
  const [
    { data: allItems, error: itemsErr },
    { data: allLogs, error: logsErr },
    { data: allFuelLogs, error: fuelErr },
    { data: allParts, error: partsErr },
    { data: allContacts, error: contactsErr },
    { data: allStations, error: stationsErr },
  ] = await Promise.all([
    supabase
      .from("maintenance_items")
      .select("*")
      .in("vehicle_id", vehicleIds),
    supabase
      .from("maintenance_logs")
      .select("*")
      .in("vehicle_id", vehicleIds)
      .order("service_date", { ascending: false }),
    supabase
      .from("fuel_logs")
      .select("*")
      .in("vehicle_id", vehicleIds)
      .order("date", { ascending: false })
      .order("odometer_km", { ascending: false }),
    supabase
      .from("saved_parts")
      .select("*")
      .in("vehicle_id", vehicleIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("saved_contacts")
      .select("*")
      .in("vehicle_id", vehicleIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("gas_stations")
      .select("*")
      .eq("owner_id", userId)
      .order("name", { ascending: true }),
  ]);

  if (itemsErr) throw itemsErr;
  if (logsErr) throw logsErr;
  if (fuelErr) throw fuelErr;
  if (partsErr) throw partsErr;
  if (contactsErr) throw contactsErr;
  if (stationsErr) throw stationsErr;

  const itemsList = ((allItems ?? []) as MaintenanceItem[]).map(normalizeItem);
  const logsList = ((allLogs ?? []) as MaintenanceLog[]).map(normalizeLog);
  const fuelList = ((allFuelLogs ?? []) as FuelLog[]).map(normalizeFuelLog);
  const partsList = (allParts ?? []) as SavedPartRow[];
  const contactsList = (allContacts ?? []) as SavedContactRow[];
  const stationsList = ((allStations ?? []) as GasStation[]).map(
    normalizeGasStation
  );

  const garages: GarageData[] = vehicles.map((v) => ({
    vehicle: normalizeVehicle(v),
    items: itemsList.filter((i) => i.vehicle_id === v.id),
    logs: logsList.filter((l) => l.vehicle_id === v.id),
    fuel_logs: fuelList.filter((f) => f.vehicle_id === v.id),
    saved_parts: partsList
      .filter((p) => p.vehicle_id === v.id)
      .map(({ id, name, code, notes }) => ({ id, name, code, notes })),
    saved_contacts: contactsList
      .filter((c) => c.vehicle_id === v.id)
      .map(({ id, name, role, phone, notes }) => ({
        id,
        name,
        role,
        phone,
        notes,
      })),
    insurance_reminder: v.insurance_reminder ?? undefined,
    custom_reminders: Array.isArray(v.custom_reminders)
      ? v.custom_reminders
      : [],
  }));

  return {
    activeVehicleId: garages[0].vehicle.id,
    garages,
    gas_stations: stationsList,
  };
}

export async function createVehicleRemote(
  userId: string,
  vehicle: Omit<Vehicle, "id" | "owner_id" | "updated_at">,
  defaultItems: Omit<MaintenanceItem, "id" | "vehicle_id">[]
): Promise<GarageData> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const defaultInsurance: InsuranceReminderConfig = {
    enabled: false,
    due_day: 15,
    warning_days_before: 5,
    installment_value: null,
    insurer_name: "Seguro",
  };

  const { data: insertedVehicle, error: vErr } = await supabase
    .from("vehicles")
    .insert({
      ...vehicle,
      owner_id: userId,
      insurance_reminder: defaultInsurance,
      custom_reminders: [],
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (vErr || !insertedVehicle) throw vErr;
  const createdVehicle = normalizeVehicle(insertedVehicle as VehicleRow);

  let createdItems: MaintenanceItem[] = [];
  if (defaultItems.length > 0) {
    const { data: insertedItems, error: iErr } = await supabase
      .from("maintenance_items")
      .insert(
        defaultItems.map((it) => ({
          ...it,
          estimated_cost: it.estimated_cost ?? null,
          vehicle_id: createdVehicle.id,
        }))
      )
      .select();

    if (iErr) throw iErr;
    createdItems = ((insertedItems ?? []) as MaintenanceItem[]).map(
      normalizeItem
    );
  }

  return {
    vehicle: createdVehicle,
    items: createdItems,
    logs: [],
    fuel_logs: [],
    saved_parts: [],
    saved_contacts: [],
    insurance_reminder: defaultInsurance,
    custom_reminders: [],
  };
}

export async function deleteVehicleRemote(vehicleId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("vehicles")
    .delete()
    .eq("id", vehicleId);

  if (error) throw error;
}

export async function updateVehicleRemote(vehicle: Vehicle): Promise<Vehicle> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("vehicles")
    .update({
      vehicle_type: vehicle.vehicle_type,
      name: vehicle.name,
      brand: vehicle.brand,
      model: vehicle.model,
      trim: vehicle.trim,
      year: vehicle.year,
      engine: vehicle.engine,
      transmission: vehicle.transmission,
      plate: vehicle.plate,
      color: vehicle.color,
      paint_hex: vehicle.paint_hex ?? null,
      model_url: vehicle.model_url ?? null,
      model_rotation: vehicle.model_rotation ?? null,
      custom_hotspots: vehicle.custom_hotspots ?? null,
      current_km: vehicle.current_km,
      usage_profile: vehicle.usage_profile ?? "normal",
      oil_spec: vehicle.oil_spec,
      tire_pressure_front: vehicle.tire_pressure_front,
      tire_pressure_rear: vehicle.tire_pressure_rear,
      notes: vehicle.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vehicle.id)
    .select()
    .single();

  if (error || !data) throw error;
  return normalizeVehicle(data as VehicleRow);
}

export async function updateVehicleRemindersRemote(
  vehicleId: string,
  patch: {
    insurance_reminder?: InsuranceReminderConfig;
    custom_reminders?: CustomReminder[];
  }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("vehicles")
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vehicleId);

  if (error) throw error;
}

export async function createItemRemote(
  item: Omit<MaintenanceItem, "id">
): Promise<MaintenanceItem> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("maintenance_items")
    .insert({
      ...item,
      estimated_cost: item.estimated_cost ?? null,
      needs_verification: Boolean(item.needs_verification),
      part_code: item.part_code ?? "",
    })
    .select()
    .single();

  if (error || !data) throw error;
  return normalizeItem(data as MaintenanceItem);
}

export async function updateItemRemote(
  item: MaintenanceItem
): Promise<MaintenanceItem> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("maintenance_items")
    .update({
      name: item.name,
      category: item.category,
      region_hotspot: item.region_hotspot,
      description: item.description,
      interval_km: item.interval_km,
      interval_months: item.interval_months,
      last_service_km: item.last_service_km,
      last_service_date: item.last_service_date,
      warning_km_threshold: item.warning_km_threshold,
      warning_days_threshold: item.warning_days_threshold,
      estimated_cost: item.estimated_cost ?? null,
      needs_verification: Boolean(item.needs_verification),
      part_code: item.part_code ?? "",
    })
    .eq("id", item.id)
    .select()
    .single();

  if (error || !data) throw error;
  return normalizeItem(data as MaintenanceItem);
}

export async function deleteItemRemote(itemId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("maintenance_items")
    .delete()
    .eq("id", itemId);

  if (error) throw error;
}

export async function createLogRemote(
  log: Omit<MaintenanceLog, "id" | "created_at">
): Promise<MaintenanceLog> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("maintenance_logs")
    .insert(log)
    .select()
    .single();

  if (error || !data) throw error;
  return normalizeLog(data as MaintenanceLog);
}

export async function createFuelLogRemote(
  log: Omit<FuelLog, "id">
): Promise<FuelLog> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("fuel_logs")
    .insert({
      vehicle_id: log.vehicle_id,
      date: log.date,
      odometer_km: log.odometer_km,
      fuel_kind: log.fuel_kind,
      total_amount: log.total_amount,
      gasoline_amount: log.gasoline_amount ?? null,
      ethanol_amount: log.ethanol_amount ?? null,
      price_per_liter: log.price_per_liter ?? null,
      liters: log.liters ?? null,
      full_tank: log.full_tank,
      station: log.station,
      station_id: log.station_id ?? null,
      notes: log.notes,
    })
    .select()
    .single();

  if (error || !data) throw error;
  return normalizeFuelLog(data as FuelLog);
}

export async function deleteFuelLogRemote(fuelLogId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("fuel_logs")
    .delete()
    .eq("id", fuelLogId);

  if (error) throw error;
}

export async function createSavedPartRemote(
  vehicleId: string,
  part: Omit<SavedPart, "id">
): Promise<SavedPart> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("saved_parts")
    .insert({
      vehicle_id: vehicleId,
      name: part.name,
      code: part.code,
      notes: part.notes,
    })
    .select("id, name, code, notes")
    .single();

  if (error || !data) throw error;
  return data as SavedPart;
}

export async function deleteSavedPartRemote(partId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("saved_parts")
    .delete()
    .eq("id", partId);

  if (error) throw error;
}

export async function createSavedContactRemote(
  vehicleId: string,
  contact: Omit<SavedContact, "id">
): Promise<SavedContact> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("saved_contacts")
    .insert({
      vehicle_id: vehicleId,
      name: contact.name,
      role: contact.role,
      phone: contact.phone,
      notes: contact.notes,
    })
    .select("id, name, role, phone, notes")
    .single();

  if (error || !data) throw error;
  return data as SavedContact;
}

export async function deleteSavedContactRemote(
  contactId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("saved_contacts")
    .delete()
    .eq("id", contactId);

  if (error) throw error;
}

export async function createGasStationRemote(
  userId: string,
  station: Omit<GasStation, "id" | "created_at">
): Promise<GasStation> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("gas_stations")
    .insert({
      owner_id: userId,
      name: station.name,
      brand: station.brand,
      city: station.city,
      neighborhood: station.neighborhood,
      notes: station.notes,
      latitude: station.latitude ?? null,
      longitude: station.longitude ?? null,
    })
    .select("*")
    .single();

  if (error || !data) throw error;
  return normalizeGasStation(data as GasStation);
}

export async function updateGasStationRemote(
  station: GasStation
): Promise<GasStation> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { data, error } = await supabase
    .from("gas_stations")
    .update({
      name: station.name,
      brand: station.brand,
      city: station.city,
      neighborhood: station.neighborhood,
      notes: station.notes,
      latitude: station.latitude ?? null,
      longitude: station.longitude ?? null,
    })
    .eq("id", station.id)
    .select("*")
    .single();

  if (error || !data) throw error;
  return normalizeGasStation(data as GasStation);
}

export async function deleteGasStationRemote(stationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase não configurado.");

  const { error } = await supabase
    .from("gas_stations")
    .delete()
    .eq("id", stationId);

  if (error) throw error;
}
