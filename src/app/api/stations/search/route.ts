import { NextResponse } from "next/server";
import {
  distanceMeters,
  normalizeOsmBrand,
  type OsmGasStationResult,
} from "@/lib/fuel-analytics";

const OSM_USER_AGENT = "MyAuto/1.0 (https://myauto-ten.vercel.app)";

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface NominatimPlace {
  place_id: number;
  lat: string;
  lon: string;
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

async function queryOverpass(
  lat: number,
  lng: number,
  radiusMeters: number,
  fallbackCity: string
): Promise<OsmGasStationResult[]> {
  const query = `[out:json][timeout:10];(node["amenity"="fuel"](around:${radiusMeters},${lat},${lng});way["amenity"="fuel"](around:${radiusMeters},${lat},${lng}););out center 35;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  let elements: OverpassElement[] = [];
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(9000),
        headers: {
          "User-Agent": OSM_USER_AGENT,
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: OverpassElement[] };
      elements = json.elements ?? [];
      break;
    } catch {
      // Try next mirror
    }
  }

  const results: OsmGasStationResult[] = [];
  for (const el of elements) {
    const elLat = el.lat ?? el.center?.lat;
    const elLng = el.lon ?? el.center?.lon;
    if (typeof elLat !== "number" || typeof elLng !== "number") continue;

    const tags = el.tags ?? {};
    const brand = normalizeOsmBrand(tags.brand, tags.name);
    const street = tags["addr:street"] ?? "";
    const neighborhood =
      tags["addr:suburb"] ?? tags["addr:neighbourhood"] ?? "";
    const city = tags["addr:city"] ?? fallbackCity;

    let displayName = tags.name?.trim() || "";
    if (!displayName) {
      displayName =
        brand !== "Bandeira Branca" && brand !== "Outra"
          ? `Posto ${brand}${street ? ` (${street})` : ""}`
          : street
            ? `Posto ${street}`
            : "Posto de Combustível";
    } else if (
      street &&
      displayName.length < 22 &&
      !displayName.toLowerCase().includes(street.toLowerCase())
    ) {
      displayName = `${displayName} — ${street}`;
    }

    results.push({
      osmId: `${el.type}-${el.id}`,
      name: displayName,
      brand,
      city,
      neighborhood: neighborhood || street,
      street,
      latitude: Number(elLat.toFixed(6)),
      longitude: Number(elLng.toFixed(6)),
      distanceMeters: Math.round(distanceMeters(lat, lng, elLat, elLng)),
    });
  }

  return results
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 20);
}

async function fallbackNominatimFuelSearch(
  lat: number,
  lng: number,
  cityLabel: string
): Promise<OsmGasStationResult[]> {
  const query = cityLabel ? `posto de combustivel ${cityLabel}` : "posto de combustivel";
  const delta = 0.08; // ~8km viewbox
  const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=15&countrycodes=br&addressdetails=1&bounded=1&viewbox=${viewbox}&q=${encodeURIComponent(query)}`;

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

  return data
    .map((p) => {
      const pLat = Number(p.lat);
      const pLng = Number(p.lon);
      const rawName = p.name?.trim() || p.display_name.split(",")[0].trim();
      const street = p.address?.road ?? "";
      const neighborhood =
        p.address?.suburb ?? p.address?.neighbourhood ?? street;
      const city =
        p.address?.city ??
        p.address?.town ??
        p.address?.municipality ??
        cityLabel;
      return {
        osmId: `nom-${p.place_id}`,
        name: rawName,
        brand: normalizeOsmBrand(rawName, rawName),
        city,
        neighborhood,
        street,
        latitude: Number(pLat.toFixed(6)),
        longitude: Number(pLng.toFixed(6)),
        distanceMeters: Math.round(distanceMeters(lat, lng, pLat, pLng)),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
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
      (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) &&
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

    const radius = cityParam ? 8000 : 5000;
    let stations = await queryOverpass(lat, lng, radius, cityLabel);

    if (stations.length === 0) {
      stations = await fallbackNominatimFuelSearch(lat, lng, cityLabel);
    }

    return NextResponse.json({ stations, city: cityLabel });
  } catch {
    return NextResponse.json(
      {
        stations: [],
        error:
          "Serviço do OpenStreetMap demorou para responder. Tente novamente ou cole o link do Google Maps.",
      },
      { status: 504 }
    );
  }
}
