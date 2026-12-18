import { NextResponse } from "next/server";
import { parseGoogleMapsCoords } from "@/lib/fuel-analytics";

const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "www.google.com",
  "google.com",
  "maps.google.com",
  "www.google.com.br",
  "google.com.br",
  "maps.google.com.br",
]);

function extractPlaceNameFromMapsUrl(urlStr: string): string | null {
  const match = urlStr.match(/\/maps\/place\/([^/@?]+)/i);
  if (!match?.[1]) return null;
  try {
    const decoded = decodeURIComponent(match[1].replace(/\+/g, " ")).trim();
    return decoded || null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: string };
    const raw = (body.url ?? "").trim();
    if (!raw) {
      return NextResponse.json({ error: "Link vazio." }, { status: 400 });
    }

    // Extract first http(s) URL in case the user pasted WhatsApp/Maps share text + link
    const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
    const targetStr = urlMatch ? urlMatch[0] : raw;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetStr);
    } catch {
      return NextResponse.json(
        { error: "URL inválida." },
        { status: 400 }
      );
    }

    if (
      (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") ||
      !ALLOWED_HOSTS.has(parsedUrl.hostname.toLowerCase())
    ) {
      return NextResponse.json(
        { error: "Informe um link válido do Google Maps." },
        { status: 400 }
      );
    }

    // Try direct parse first before making any network request
    const direct = parseGoogleMapsCoords(targetStr);
    if (direct) {
      return NextResponse.json({
        lat: direct.lat,
        lng: direct.lng,
        placeName: extractPlaceNameFromMapsUrl(targetStr),
        resolvedUrl: targetStr,
      });
    }

    // Follow redirects server-side for maps.app.goo.gl / goo.gl/maps short links
    const res = await fetch(targetStr, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; MyAuto/1.0; +https://myauto-ten.vercel.app)",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    });

    const finalUrl = res.url || targetStr;
    const fromFinal = parseGoogleMapsCoords(finalUrl);
    if (fromFinal) {
      return NextResponse.json({
        lat: fromFinal.lat,
        lng: fromFinal.lng,
        placeName: extractPlaceNameFromMapsUrl(finalUrl),
        resolvedUrl: finalUrl,
      });
    }

    // Fallback: inspect HTML body for embedded coordinates or canonical maps URL
    const html = (await res.text()).slice(0, 80000);
    const fromHtml = parseGoogleMapsCoords(html);
    if (fromHtml) {
      return NextResponse.json({
        lat: fromHtml.lat,
        lng: fromHtml.lng,
        placeName: extractPlaceNameFromMapsUrl(finalUrl),
        resolvedUrl: finalUrl,
      });
    }

    return NextResponse.json(
      { error: "Não foi possível extrair coordenadas deste link." },
      { status: 422 }
    );
  } catch {
    return NextResponse.json(
      { error: "Tempo esgotado ao resolver o link do Google Maps." },
      { status: 504 }
    );
  }
}
