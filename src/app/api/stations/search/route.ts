import { NextResponse } from "next/server";
import {
  distanceMeters,
  normalizeOsmBrand,
  type OsmGasStationResult,
} from "@/lib/fuel-analytics";

const OSM_USER_AGENT = "MyAuto/1.0 (https://myauto-ten.vercel.app)";

interface NominatimPlace {
  place_id: number;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
  display_name: string;
  name?: string;
  address?: {
    road?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    municipality?: string;
  };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] }; // [lon, lat]
  properties?: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

async function geocodeCityServer(
  cityQuery: string
): Promise<{ lat: number; lng: number; cityName: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&addressdetails=1&q=${encodeURIComponent(cityQuery)}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    headers: {
      "User-Agent": OSM_USER_AGENT,
      Accept: "application/json",
      "Accept-Language": "pt-BR,pt;q=0.9",
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as NominatimPlace[];
  if (!data || data.length === 0) return null;
  const first = data[0];
  const cityName =
    first.address?.city ??
    first.address?.town ??
    first.address?.municipality ??
    cityQuery;
  return {
    lat: Number(first.lat),
    lng: Number(first.lon),
    cityName,
  };
}

async function searchPhotonFuel(
  lat: number,
  lng: number,
  maxDistanceMeters: number,
  fallbackCity: string
): Promise<OsmGasStationResult[]> {
  const url = `https://photon.komoot.io/api/?q=posto&lat=${lat}&lon=${lng}&osm_tag=amenity:fuel&limit=30`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    headers: {
      "User-Agent": OSM_USER_AGENT,
      Accept: "application/json",
    },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { features?: PhotonFeature[] };
  const features = json.features ?? [];

  const results: OsmGasStationResult[] = [];
  for (const f of features) {
    const coords = f.geometry?.coordinates;
    const props = f.properties;
    if (!coords || coords.length < 2 || !props) continue;

    const [elLng, elLat] = coords;
    const dist = Math.round(distanceMeters(lat, lng, elLat, elLng));
    if (dist > maxDistanceMeters) continue;

    const rawName = props.name?.trim() || "Posto de Combustível";
    const street = props.street?.trim() ?? "";
    const neighborhood =
      props.district?.trim() ?? props.locality?.trim() ?? street;
    const city = props.city?.trim() ?? props.county?.trim() ?? fallbackCity;
    const brand = normalizeOsmBrand(rawName, rawName);

    const displayName =
      street &&
      rawName.length < 22 &&
      !rawName.toLowerCase().includes(street.toLowerCase())
        ? `${rawName} — ${street}`
        : rawName;

    results.push({
      osmId: `ph-${props.osm_type ?? "n"}-${props.osm_id ?? `${elLat}-${elLng}`}`,
      name: displayName,
      brand,
      city,
      neighborhood,
      street,
      latitude: Number(elLat.toFixed(6)),
      longitude: Number(elLng.toFixed(6)),
      distanceMeters: dist,
    });
  }

  return results;
}

async function searchNominatimFuel(
  lat: number,
  lng: number,
  maxDistanceMeters: number,
  cityLabel: string
): Promise<OsmGasStationResult[]> {
  // ~0.11 deg ≈ 12 km viewbox around the target coordinates
  const delta = maxDistanceMeters >= 10000 ? 0.11 : 0.06;
  const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=25&countrycodes=br&addressdetails=1&bounded=1&viewbox=${viewbox}&q=posto`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    headers: {
      "User-Agent": OSM_USER_AGENT,
      Accept: "application/json",
      "Accept-Language": "pt-BR,pt;q=0.9",
    },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as NominatimPlace[];

  const results: OsmGasStationResult[] = [];
  for (const p of data) {
    // Filter out non-fuel places like "Posto de Saúde", "Posto Policial", "Posto dos Correios"
    const rawName = (p.name?.trim() || p.display_name.split(",")[0].trim());
    const lowerName = rawName.toLowerCase();
    if (
      lowerName.includes("saúde") ||
      lowerName.includes("saude") ||
      lowerName.includes("policial") ||
      lowerName.includes("polícia") ||
      lowerName.includes("policia") ||
      lowerName.includes("correios") ||
      lowerName.includes("vacina") ||
      lowerName.includes("bombeiro")
    ) {
      continue;
    }

    const isFuelType =
      p.type === "fuel" ||
      p.class === "amenity" ||
      lowerName.startsWith("posto ") ||
      lowerName.includes("auto posto") ||
      lowerName.includes("autoposto");

    if (!isFuelType) continue;

    const pLat = Number(p.lat);
    const pLng = Number(p.lon);
    const dist = Math.round(distanceMeters(lat, lng, pLat, pLng));
    if (dist > maxDistanceMeters) continue;

    const street = p.address?.road ?? "";
    const neighborhood =
      p.address?.suburb ?? p.address?.neighbourhood ?? street;
    const city =
      p.address?.city ??
      p.address?.town ??
      p.address?.municipality ??
      cityLabel;

    const displayName =
      street &&
      rawName.length < 22 &&
      !rawName.toLowerCase().includes(street.toLowerCase())
        ? `${rawName} — ${street}`
        : rawName;

    results.push({
      osmId: `nom-${p.place_id}`,
      name: displayName,
      brand: normalizeOsmBrand(rawName, rawName),
      city,
      neighborhood,
      street,
      latitude: Number(pLat.toFixed(6)),
      longitude: Number(pLng.toFixed(6)),
      distanceMeters: dist,
    });
  }

  return results;
}

function deduplicateStations(
  list: OsmGasStationResult[]
): OsmGasStationResult[] {
  const sorted = [...list].sort((a, b) => a.distanceMeters - b.distanceMeters);
  const unique: OsmGasStationResult[] = [];

  for (const item of sorted) {
    const isDuplicate = unique.some(
      (existing) =>
        distanceMeters(
          existing.latitude,
          existing.longitude,
          item.latitude,
          item.longitude
        ) < 90 ||
        existing.name.toLowerCase() === item.name.toLowerCase()
    );
    if (!isDuplicate) {
      unique.push(item);
    }
  }

  return unique.slice(0, 25);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cityParam = (searchParams.get("city") ?? "").trim();
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");

    let lat: number | null =
      latParam !== null && latParam !== "" ? Number(latParam) : null;
    let lng: number | null =
      lngParam !== null && lngParam !== "" ? Number(lngParam) : null;
    let cityLabel = cityParam;

    if (
      (lat === null ||
        lng === null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)) &&
      cityParam
    ) {
      const geo = await geocodeCityServer(cityParam);
      if (!geo) {
        return NextResponse.json(
          {
            stations: [],
            error:
              "Cidade não encontrada. Tente incluir o estado (ex: Ituiutaba, MG).",
          },
          { status: 404 }
        );
      }
      lat = geo.lat;
      lng = geo.lng;
      cityLabel = geo.cityName;
    }

    if (
      lat === null ||
      lng === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      return NextResponse.json(
        { stations: [], error: "Informe a cidade ou use o GPS." },
        { status: 400 }
      );
    }

    const maxDistance = cityParam ? 12000 : 6000;
    const [photonRes, nominatimRes] = await Promise.allSettled([
      searchPhotonFuel(lat, lng, maxDistance, cityLabel),
      searchNominatimFuel(lat, lng, maxDistance, cityLabel),
    ]);

    const combined: OsmGasStationResult[] = [
      ...(photonRes.status === "fulfilled" ? photonRes.value : []),
      ...(nominatimRes.status === "fulfilled" ? nominatimRes.value : []),
    ];

    const stations = deduplicateStations(combined);

    return NextResponse.json({ stations, city: cityLabel });
  } catch {
    return NextResponse.json(
      {
        stations: [],
        error:
          "Erro ao consultar o OpenStreetMap agora. Tente novamente ou cole o link do Google Maps.",
      },
      { status: 504 }
    );
  }
}
