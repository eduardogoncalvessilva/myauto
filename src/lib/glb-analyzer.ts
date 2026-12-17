export interface GlbAnalysisResult {
  valid: boolean;
  error?: string;
  fileName: string;
  sizeMb: number;
  meshCount: number;
  materialCount: number;
  textureCount: number;
  vertexCount: number;
  performanceLevel: "light" | "moderate" | "heavy";
  supportsRecolor: boolean;
  recommendation: string;
}

export const AUTOMOTIVE_PAINT_SWATCHES = [
  { name: "Original", hex: null },
  { name: "Cinza Satin", hex: "#5c6470" },
  { name: "Branco Summit", hex: "#e5e7eb" },
  { name: "Preto Ouro Negro", hex: "#1f242d" },
  { name: "Prata Switchblade", hex: "#9ca3af" },
  { name: "Vermelho Carmim", hex: "#b91c1c" },
  { name: "Azul Seeker", hex: "#1d4ed8" },
] as const;

const MAX_RECOMMENDED_MB = 25;

interface GlbJsonPartial {
  meshes?: {
    primitives?: {
      attributes?: Record<string, number>;
    }[];
  }[];
  accessors?: { count?: number }[];
  materials?: {
    alphaMode?: string;
    pbrMetallicRoughness?: {
      baseColorTexture?: unknown;
      baseColorFactor?: number[];
    };
  }[];
  textures?: unknown[];
}

export async function analyzeGlbFile(file: File): Promise<GlbAnalysisResult> {
  const sizeMb = Number((file.size / (1024 * 1024)).toFixed(2));
  const baseFail = (error: string): GlbAnalysisResult => ({
    valid: false,
    error,
    fileName: file.name,
    sizeMb,
    meshCount: 0,
    materialCount: 0,
    textureCount: 0,
    vertexCount: 0,
    performanceLevel: "heavy",
    supportsRecolor: false,
    recommendation: error,
  });

  if (!file.name.toLowerCase().endsWith(".glb")) {
    return baseFail("Envie um arquivo no formato .glb (glTF binário).");
  }

  if (sizeMb > MAX_RECOMMENDED_MB) {
    return baseFail(
      `Arquivo muito grande (${sizeMb} MB). O limite recomendado é ${MAX_RECOMMENDED_MB} MB.`
    );
  }

  try {
    const headerSlice = await file.slice(0, 20).arrayBuffer();
    const headerView = new DataView(headerSlice);
    const magic = headerView.getUint32(0, true);
    // "glTF" in little-endian ASCII = 0x46546C67
    if (magic !== 0x46546c67) {
      return baseFail("Arquivo .glb inválido ou corrompido.");
    }

    const jsonChunkLength = headerView.getUint32(12, true);
    const jsonChunkBuffer = await file
      .slice(20, 20 + jsonChunkLength)
      .arrayBuffer();
    const jsonText = new TextDecoder("utf-8").decode(jsonChunkBuffer);
    const gltf = JSON.parse(jsonText) as GlbJsonPartial;

    const meshes = gltf.meshes ?? [];
    const accessors = gltf.accessors ?? [];
    const materials = gltf.materials ?? [];
    const textures = gltf.textures ?? [];

    let vertexCount = 0;
    let hasVertexColors = false;

    for (const mesh of meshes) {
      for (const prim of mesh.primitives ?? []) {
        const posIdx = prim.attributes?.POSITION;
        if (posIdx !== undefined && accessors[posIdx]?.count) {
          vertexCount += accessors[posIdx].count ?? 0;
        }
        if (prim.attributes?.COLOR_0 !== undefined) {
          hasVertexColors = true;
        }
      }
    }

    const hasUntexturedOpaqueMaterial = materials.some((m) => {
      const hasTex = Boolean(m.pbrMetallicRoughness?.baseColorTexture);
      const alpha = m.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1;
      return !hasTex && m.alphaMode !== "BLEND" && alpha >= 0.8;
    });

    const supportsRecolor = hasVertexColors || hasUntexturedOpaqueMaterial;

    let performanceLevel: GlbAnalysisResult["performanceLevel"] = "light";
    let recommendation = "Excelente! Modelo leve e ideal para web e mobile.";

    if (sizeMb > 10 || vertexCount > 450000) {
      performanceLevel = "heavy";
      recommendation =
        "Modelo pesado. Funcionará com renderização sob demanda, mas recomenda-se comprimir com Draco/WebP para celular.";
    } else if (sizeMb > 3 || vertexCount > 200000) {
      performanceLevel = "moderate";
      recommendation =
        "Peso moderado. O MyAuto aplicará enquadramento automático e renderização sob demanda.";
    }

    return {
      valid: true,
      fileName: file.name,
      sizeMb,
      meshCount: meshes.length,
      materialCount: materials.length,
      textureCount: textures.length,
      vertexCount,
      performanceLevel,
      supportsRecolor,
      recommendation,
    };
  } catch {
    return baseFail("Não foi possível ler os metadados deste arquivo .glb.");
  }
}
