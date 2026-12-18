import type {
  FuelKind,
  FuelLog,
  GasStation,
  VehicleType,
} from "@/types/maintenance";

export interface FuelCyclePoint {
  logId: string;
  date: string;
  odometerStart: number;
  odometerEnd: number;
  kmDriven: number;
  amountSpent: number;
  fuelKind: FuelKind;
  kmPer100: number;
  costPerKm: number;
  kmPerLiter: number | null;
  isValid: boolean;
}

export interface StationYieldSummary {
  stationKey: string;
  stationId: string | null;
  stationName: string;
  brand: string;
  city: string;
  neighborhood: string;
  fillCount: number;
  validCycleCount: number;
  totalSpent: number;
  avgKmPer100: number | null;
  avgCostPerKm: number | null;
  avgKmPerLiter: number | null;
  lastFillDate: string | null;
  cycles: FuelCyclePoint[];
}

export interface StationAnalyticsResult {
  summaries: StationYieldSummary[];
  bestStation: StationYieldSummary | null;
  worstStation: StationYieldSummary | null;
  mostUsedStation: StationYieldSummary | null;
  savingsPer100KmDiff: number | null;
}

export const STATION_BRANDS = [
  "Shell",
  "Ipiranga",
  "Petrobras (BR)",
  "Ale",
  "Bandeira Branca",
  "Outra",
] as const;

function normalizeStationKey(log: FuelLog, stationsById: Map<string, GasStation>) {
  if (log.station_id && stationsById.has(log.station_id)) {
    return {
      key: `id:${log.station_id}`,
      station: stationsById.get(log.station_id)!,
      name: stationsById.get(log.station_id)!.name,
    };
  }
  const trimmed = log.station.trim();
  if (!trimmed) {
    return { key: "unassigned", station: null, name: "Sem posto informado" };
  }
  // Match by exact case-insensitive name if legacy log has station text matching a saved station
  const lower = trimmed.toLowerCase();
  for (const s of stationsById.values()) {
    if (s.name.trim().toLowerCase() === lower) {
      return { key: `id:${s.id}`, station: s, name: s.name };
    }
  }
  return { key: `name:${lower}`, station: null, name: trimmed };
}

export function computeStationAnalytics(
  fuelLogs: FuelLog[],
  stations: GasStation[],
  options?: {
    fuelKindFilter?: FuelKind | "all";
    vehicleType?: VehicleType;
  }
): StationAnalyticsResult {
  const fuelKindFilter = options?.fuelKindFilter ?? "all";
  const vehicleType = options?.vehicleType ?? "car";

  // Plausible km per R$ 100 bounds to filter missed logs / typos automatically
  const minKmPer100 = vehicleType === "motorcycle" ? 45 : 25;
  const maxKmPer100 = vehicleType === "motorcycle" ? 950 : 450;

  const stationsById = new Map<string, GasStation>();
  for (const s of stations) {
    stationsById.set(s.id, s);
  }

  // Sort ALL vehicle fuel logs ascending by odometer so consecutive deltas are exact
  const sortedAll = [...fuelLogs].sort((a, b) => {
    const kmDiff = a.odometer_km - b.odometer_km;
    if (kmDiff !== 0) return kmDiff;
    return a.date.localeCompare(b.date);
  });

  // Pre-seed buckets for all registered stations so even 0-fill stations appear cleanly
  const buckets = new Map<
    string,
    {
      stationId: string | null;
      stationName: string;
      brand: string;
      city: string;
      neighborhood: string;
      fillCount: number;
      totalSpent: number;
      lastFillDate: string | null;
      cycles: FuelCyclePoint[];
    }
  >();

  for (const s of stations) {
    buckets.set(`id:${s.id}`, {
      stationId: s.id,
      stationName: s.name,
      brand: s.brand,
      city: s.city,
      neighborhood: s.neighborhood,
      fillCount: 0,
      totalSpent: 0,
      lastFillDate: null,
      cycles: [],
    });
  }

  for (let i = 0; i < sortedAll.length; i++) {
    const current = sortedAll[i];
    if (fuelKindFilter !== "all" && current.fuel_kind !== fuelKindFilter) {
      continue;
    }

    const resolved = normalizeStationKey(current, stationsById);
    if (resolved.key === "unassigned") continue;

    let bucket = buckets.get(resolved.key);
    if (!bucket) {
      bucket = {
        stationId: resolved.station?.id ?? null,
        stationName: resolved.name,
        brand: resolved.station?.brand ?? "",
        city: resolved.station?.city ?? "",
        neighborhood: resolved.station?.neighborhood ?? "",
        fillCount: 0,
        totalSpent: 0,
        lastFillDate: null,
        cycles: [],
      };
      buckets.set(resolved.key, bucket);
    }

    bucket.fillCount += 1;
    bucket.totalSpent += current.total_amount;
    if (!bucket.lastFillDate || current.date > bucket.lastFillDate) {
      bucket.lastFillDate = current.date;
    }

    // Distance driven on `current`'s fuel = next log's odometer - current's odometer
    const nextLog = sortedAll[i + 1];
    if (nextLog && current.total_amount > 0) {
      const kmDriven = nextLog.odometer_km - current.odometer_km;
      if (kmDriven > 0) {
        const kmPer100 = (kmDriven / current.total_amount) * 100;
        const costPerKm = current.total_amount / kmDriven;
        const isValid = kmPer100 >= minKmPer100 && kmPer100 <= maxKmPer100;

        let kmPerLiter: number | null = null;
        if (
          current.full_tank &&
          nextLog.full_tank &&
          nextLog.liters &&
          nextLog.liters > 0
        ) {
          kmPerLiter = kmDriven / nextLog.liters;
        }

        bucket.cycles.push({
          logId: current.id,
          date: current.date,
          odometerStart: current.odometer_km,
          odometerEnd: nextLog.odometer_km,
          kmDriven,
          amountSpent: current.total_amount,
          fuelKind: current.fuel_kind,
          kmPer100: Number(kmPer100.toFixed(1)),
          costPerKm: Number(costPerKm.toFixed(2)),
          kmPerLiter:
            kmPerLiter !== null ? Number(kmPerLiter.toFixed(2)) : null,
          isValid,
        });
      }
    }
  }

  const summaries: StationYieldSummary[] = Array.from(buckets.entries())
    .map(([stationKey, b]) => {
      const validCycles = b.cycles.filter((c) => c.isValid);
      const validCount = validCycles.length;

      const avgKmPer100 =
        validCount > 0
          ? Number(
              (
                validCycles.reduce((acc, c) => acc + c.kmPer100, 0) / validCount
              ).toFixed(1)
            )
          : null;

      const avgCostPerKm =
        validCount > 0
          ? Number(
              (
                validCycles.reduce((acc, c) => acc + c.costPerKm, 0) /
                validCount
              ).toFixed(2)
            )
          : null;

      const withLiters = validCycles.filter((c) => c.kmPerLiter !== null);
      const avgKmPerLiter =
        withLiters.length > 0
          ? Number(
              (
                withLiters.reduce((acc, c) => acc + (c.kmPerLiter ?? 0), 0) /
                withLiters.length
              ).toFixed(1)
            )
          : null;

      return {
        stationKey,
        stationId: b.stationId,
        stationName: b.stationName,
        brand: b.brand,
        city: b.city,
        neighborhood: b.neighborhood,
        fillCount: b.fillCount,
        validCycleCount: validCount,
        totalSpent: Number(b.totalSpent.toFixed(2)),
        avgKmPer100,
        avgCostPerKm,
        avgKmPerLiter,
        lastFillDate: b.lastFillDate,
        cycles: b.cycles,
      };
    })
    .sort((a, b) => {
      if (a.avgKmPer100 !== null && b.avgKmPer100 !== null) {
        return b.avgKmPer100 - a.avgKmPer100;
      }
      if (a.avgKmPer100 !== null) return -1;
      if (b.avgKmPer100 !== null) return 1;
      return b.fillCount - a.fillCount;
    });

  const ranked = summaries.filter((s) => s.avgKmPer100 !== null);
  const bestStation = ranked[0] ?? null;
  const worstStation = ranked.length >= 2 ? ranked[ranked.length - 1] : null;
  const mostUsedStation =
    [...summaries]
      .filter((s) => s.fillCount > 0)
      .sort((a, b) => b.fillCount - a.fillCount)[0] ?? null;

  const savingsPer100KmDiff =
    bestStation?.avgKmPer100 && worstStation?.avgKmPer100
      ? Number((bestStation.avgKmPer100 - worstStation.avgKmPer100).toFixed(1))
      : null;

  return {
    summaries,
    bestStation,
    worstStation,
    mostUsedStation,
    savingsPer100KmDiff,
  };
}

/** Haversine distance in meters between two GPS coordinates */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestStation(
  stations: GasStation[],
  lat: number,
  lng: number,
  maxMeters: number = 250
): { station: GasStation; meters: number } | null {
  let best: { station: GasStation; meters: number } | null = null;
  for (const s of stations) {
    if (
      typeof s.latitude !== "number" ||
      typeof s.longitude !== "number" ||
      !Number.isFinite(s.latitude) ||
      !Number.isFinite(s.longitude)
    ) {
      continue;
    }
    const dist = distanceMeters(lat, lng, s.latitude, s.longitude);
    if (dist <= maxMeters && (!best || dist < best.meters)) {
      best = { station: s, meters: Math.round(dist) };
    }
  }
  return best;
}

export function buildMapsDirectionsUrl(station: GasStation): string | null {
  if (
    typeof station.latitude === "number" &&
    typeof station.longitude === "number"
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${station.latitude},${station.longitude}`;
  }
  const query = [station.name, station.neighborhood, station.city]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
