"use client";

import React, {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  PerformanceMonitor,
  useGLTF,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  Bike,
  Car,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type {
  EvaluatedMaintenanceItem,
  HotspotRegion,
  MaintenanceStatus,
  VehicleType,
} from "@/types/maintenance";
import {
  getHotspotWorstStatus,
  STATUS_LABELS,
} from "@/lib/maintenance-engine";
import { IDB_PREFIX, loadCustomModelBlob } from "@/lib/model-storage";

const MODEL_PATH = "/models/onix-2024.glb";
const DRACO_PATH = "/draco/";

interface HotspotDef {
  id: HotspotRegion;
  shortLabel: string;
  label: string;
  position: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

// True 3/4 diagonal frontal-side angle, target slightly lower to lift the car cleanly above the bottom dock
const HERO_CAMERA = {
  position: [4.6, 1.12, 2.75] as [number, number, number],
  mobilePosition: [6.4, 1.48, 3.85] as [number, number, number],
  target: [0, 0.05, 0] as [number, number, number],
};

const HOTSPOTS: HotspotDef[] = [
  {
    id: "engine",
    shortLabel: "Motor",
    label: "Motor / Capô",
    position: [0, 0.9, 1.32],
    cameraPos: [2.2, 1.25, 3.1],
    cameraTarget: [0, 0.45, 0.95],
  },
  {
    id: "wheels",
    shortLabel: "Rodas",
    label: "Rodas e Freios",
    position: [0.82, 0.3, 1.11],
    cameraPos: [3.2, 0.62, 1.85],
    cameraTarget: [0.55, 0.28, 0.85],
  },
  {
    id: "cabin",
    shortLabel: "Cabine",
    label: "Cabine e Elétrica",
    position: [0, 1.44, 0.0],
    cameraPos: [3.0, 2.05, 1.65],
    cameraTarget: [0, 0.8, 0],
  },
  {
    id: "general",
    shortLabel: "Docs",
    label: "Geral e Docs",
    position: [0, 1.0, -1.52],
    cameraPos: [-2.6, 1.2, -3.15],
    cameraTarget: [0, 0.45, -0.9],
  },
];

const STATUS_DOT_STYLES: Record<MaintenanceStatus, string> = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  overdue: "bg-rose-500",
  to_verify: "bg-indigo-500",
};

const STATUS_RING_STYLES: Record<MaintenanceStatus, string> = {
  ok: "ring-emerald-400/35",
  warning: "ring-amber-400/45",
  overdue: "ring-rose-500/50",
  to_verify: "ring-indigo-400/45",
};

function CameraFocusRig({
  selectedHotspot,
  customHotspots,
  resetSignal,
  rotateDirection,
  controlsRef,
  cancelTransitionRef,
  onTransitionState,
}: {
  selectedHotspot: HotspotRegion | null;
  customHotspots?: Partial<Record<HotspotRegion, [number, number, number]>>;
  resetSignal: number;
  rotateDirection: -1 | 0 | 1;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  cancelTransitionRef: React.RefObject<(() => void) | null>;
  onTransitionState: (animating: boolean) => void;
}) {
  const { camera, size, invalidate } = useThree();
  const isCompact = size.width < 640;
  const desiredPos = useRef(new THREE.Vector3(...HERO_CAMERA.position));
  const desiredTarget = useRef(new THREE.Vector3(...HERO_CAMERA.target));
  const isTransitioning = useRef(false);

  // Expose cancel callback for OrbitControls onStart (works regardless of mount order)
  useEffect(() => {
    cancelTransitionRef.current = () => {
      if (isTransitioning.current) {
        isTransitioning.current = false;
        onTransitionState(false);
      }
    };
    return () => {
      cancelTransitionRef.current = null;
    };
  }, [cancelTransitionRef, onTransitionState]);

  // Kick-start R3F frame loop whenever rotation direction changes
  useEffect(() => {
    if (rotateDirection !== 0) {
      invalidate();
    }
  }, [rotateDirection, invalidate]);

  useEffect(() => {
    const spot = HOTSPOTS.find((h) => h.id === selectedHotspot);
    const customPos = selectedHotspot ? customHotspots?.[selectedHotspot] : undefined;

    if (spot && customPos) {
      // Frame directly around the user's calibrated pin position
      const [hx, hy, hz] = customPos;
      const dist = isCompact ? 3.8 : 2.95;
      const len = Math.hypot(hx, hz) || 1;
      const dirX = Math.abs(hx) < 0.15 && Math.abs(hz) < 0.15 ? 0.8 : hx / len;
      const dirZ = Math.abs(hx) < 0.15 && Math.abs(hz) < 0.15 ? 0.6 : hz / len;
      const camY = Math.max(0.65, hy + (selectedHotspot === "cabin" ? 1.15 : 0.75));
      desiredPos.current.set(hx + dirX * dist, camY, hz + dirZ * dist);
      desiredTarget.current.set(hx, Math.max(0.2, hy - 0.15), hz);
    } else if (spot) {
      const scale = isCompact ? 1.35 : 1;
      desiredPos.current.set(
        spot.cameraPos[0] * scale,
        spot.cameraPos[1] * (isCompact ? 1.15 : 1),
        spot.cameraPos[2] * scale
      );
      desiredTarget.current.set(...spot.cameraTarget);
    } else {
      const pos = isCompact ? HERO_CAMERA.mobilePosition : HERO_CAMERA.position;
      desiredPos.current.set(...pos);
      desiredTarget.current.set(...HERO_CAMERA.target);
    }
    isTransitioning.current = true;
    onTransitionState(true);
    invalidate();
  }, [
    selectedHotspot,
    customHotspots,
    resetSignal,
    isCompact,
    invalidate,
    onTransitionState,
  ]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;

    if (isTransitioning.current) {
      const step = Math.min(1, delta * 5.5);
      camera.position.lerp(desiredPos.current, step);
      controlsRef.current.target.lerp(desiredTarget.current, step);
      controlsRef.current.update();

      const posDist = camera.position.distanceTo(desiredPos.current);
      const targetDist = controlsRef.current.target.distanceTo(
        desiredTarget.current
      );

      if (posDist < 0.03 && targetDist < 0.03) {
        camera.position.copy(desiredPos.current);
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
        isTransitioning.current = false;
        onTransitionState(false);
      }
      return;
    }

    // Ensure OrbitControls autoRotate reliably ticks every frame when enabled
    if (rotateDirection !== 0) {
      controlsRef.current.update();
    }
  });

  return null;
}

const STATUS_HEX_COLORS: Record<MaintenanceStatus, string> = {
  ok: "#2563eb",
  warning: "#f59e0b",
  overdue: "#f43f5e",
  to_verify: "#6366f1",
};

function RegionHighlight({
  region,
  status,
  customPos,
}: {
  region: HotspotRegion;
  status: MaintenanceStatus;
  customPos?: [number, number, number];
}) {
  const color = STATUS_HEX_COLORS[status];
  const groupRef = useRef<THREE.Group | null>(null);
  const animatedMeshesRef = useRef<THREE.Mesh[]>([]);
  const elapsedRef = useRef(0);

  // Cache animated mesh refs once per region mount instead of calling traverse() every frame
  useEffect(() => {
    const meshes: THREE.Mesh[] = [];
    groupRef.current?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });
    animatedMeshesRef.current = meshes;
  }, [region, customPos]);

  // Smooth pulse (scale) + blink (opacity) animation; faster for overdue/warning
  useFrame((_, delta) => {
    const meshes = animatedMeshesRef.current;
    if (meshes.length === 0) return;
    const speed = status === "overdue" ? 5.2 : status === "warning" ? 3.8 : 2.6;
    elapsedRef.current += delta * speed;
    const wave = (Math.sin(elapsedRef.current) + 1) / 2; // 0..1

    const pulseScale = 1 + wave * 0.06;
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      const mat = mesh.material as THREE.MeshBasicMaterial;
      const baseOpacity =
        (mesh.userData.baseOpacity as number | undefined) ?? 0.85;
      mat.opacity = baseOpacity * (0.35 + wave * 0.65);

      if (mesh.userData.pulse) {
        const sx = (mesh.userData.baseScaleX as number | undefined) ?? 1;
        const sy = (mesh.userData.baseScaleY as number | undefined) ?? 1;
        const sz = (mesh.userData.baseScaleZ as number | undefined) ?? 1;
        mesh.scale.set(sx * pulseScale, sy * pulseScale, sz * pulseScale);
      }
    }
  });

  if (region === "wheels") {
    // If calibrated with a custom pin, wrap the wheel ring directly around that calibrated position
    if (customPos) {
      const [wx, wy, wz] = customPos;
      const ringRotY = Math.abs(wx) >= Math.abs(wz) * 0.5 ? Math.PI / 2 : 0;
      return (
        <group ref={groupRef}>
          <group position={[wx, wy, wz]}>
            <mesh
              rotation={[0, ringRotY, 0]}
              userData={{ baseOpacity: 0.95, pulse: true }}
            >
              <torusGeometry args={[0.3, 0.016, 14, 48]} />
              <meshBasicMaterial color={color} transparent opacity={0.95} />
            </mesh>
            <mesh
              rotation={[0, ringRotY, 0]}
              userData={{ baseOpacity: 0.45, pulse: true }}
            >
              <torusGeometry args={[0.34, 0.007, 10, 48]} />
              <meshBasicMaterial color={color} transparent opacity={0.45} />
            </mesh>
          </group>
          <mesh
            position={[wx, 0.012, wz]}
            rotation={[-Math.PI / 2, 0, 0]}
            userData={{ baseOpacity: 0.5, pulse: true }}
          >
            <ringGeometry args={[0.32, 0.37, 48]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      );
    }

    const wheelPositions: [number, number, number][] = [
      [0.8, 0.29, 1.11],
      [-0.8, 0.29, 1.11],
      [0.8, 0.29, -1.23],
      [-0.8, 0.29, -1.23],
    ];
    return (
      <group ref={groupRef}>
        {wheelPositions.map((pos, idx) => (
          <group key={idx} position={pos}>
            <mesh
              rotation={[0, Math.PI / 2, 0]}
              userData={{ baseOpacity: 0.95, pulse: true }}
            >
              <torusGeometry args={[0.3, 0.016, 14, 48]} />
              <meshBasicMaterial color={color} transparent opacity={0.95} />
            </mesh>
            <mesh
              rotation={[0, Math.PI / 2, 0]}
              userData={{ baseOpacity: 0.45, pulse: true }}
            >
              <torusGeometry args={[0.34, 0.007, 10, 48]} />
              <meshBasicMaterial color={color} transparent opacity={0.45} />
            </mesh>
          </group>
        ))}
        <mesh
          position={[0.78, 0.012, 1.11]}
          rotation={[-Math.PI / 2, 0, 0]}
          userData={{ baseOpacity: 0.5, pulse: true }}
        >
          <ringGeometry args={[0.34, 0.39, 48]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  if (region === "engine") {
    const enginePos: [number, number, number] = customPos
      ? [customPos[0], customPos[1] + 0.03, customPos[2]]
      : [0, 0.86, 1.25];
    return (
      <group ref={groupRef} position={enginePos}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.15, 0.85, 1]}
          userData={{
            baseOpacity: 0.95,
            pulse: true,
            baseScaleX: 1.15,
            baseScaleY: 0.85,
            baseScaleZ: 1,
          }}
        >
          <torusGeometry args={[0.58, 0.018, 14, 56]} />
          <meshBasicMaterial color={color} transparent opacity={0.95} />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.15, 0.85, 1]}
          userData={{
            baseOpacity: 0.25,
            pulse: true,
            baseScaleX: 1.15,
            baseScaleY: 0.85,
            baseScaleZ: 1,
          }}
        >
          <ringGeometry args={[0.42, 0.56, 48]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.25}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight color={color} intensity={2.2} distance={3} />
      </group>
    );
  }

  if (region === "cabin") {
    const cabinPos: [number, number, number] = customPos
      ? [customPos[0], customPos[1], customPos[2]]
      : [0, 1.32, -0.05];
    return (
      <group ref={groupRef} position={cabinPos}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.88, 1.28, 1]}
          userData={{
            baseOpacity: 0.92,
            pulse: true,
            baseScaleX: 0.88,
            baseScaleY: 1.28,
            baseScaleZ: 1,
          }}
        >
          <torusGeometry args={[0.82, 0.018, 14, 64]} />
          <meshBasicMaterial color={color} transparent opacity={0.92} />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[0.88, 1.28, 1]}
          userData={{
            baseOpacity: 0.2,
            pulse: true,
            baseScaleX: 0.88,
            baseScaleY: 1.28,
            baseScaleZ: 1,
          }}
        >
          <ringGeometry args={[0.72, 0.81, 56]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  // general: 360° floor scanner ring circling the entire vehicle
  return (
    <group ref={groupRef} position={[0, 0.02, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ baseOpacity: 0.9, pulse: true }}
      >
        <ringGeometry args={[2.08, 2.16, 72]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ baseOpacity: 0.38, pulse: true }}
      >
        <ringGeometry args={[2.22, 2.25, 72]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.38}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function OnixModel({
  modelUrl,
  paintHex,
  modelRotation,
  customHotspots,
  placingHotspot,
  onPlaceHotspot,
  items,
  selectedHotspot,
  onSelectHotspot,
  showHotspots,
}: {
  modelUrl: string;
  paintHex: string | null;
  modelRotation: [number, number, number];
  customHotspots?: Partial<Record<HotspotRegion, [number, number, number]>>;
  placingHotspot: HotspotRegion | null;
  onPlaceHotspot: (region: HotspotRegion, pos: [number, number, number]) => void;
  items: EvaluatedMaintenanceItem[];
  selectedHotspot: HotspotRegion | null;
  onSelectHotspot: (region: HotspotRegion | null) => void;
  showHotspots: boolean;
}) {
  const gltf = useGLTF(modelUrl, DRACO_PATH);
  const [rotXDeg, rotYDeg, rotZDeg] = modelRotation;

  const { normalizedScene, fitScale, fitOffset, disposables } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const targetColor = paintHex ? new THREE.Color(paintHex) : null;
    const clonedGeometries: THREE.BufferGeometry[] = [];
    const clonedMaterials: THREE.Material[] = [];

    // 1. Remove embedded lights and stray off-center helper nodes (fallback for custom user .glb uploads)
    clone.updateMatrixWorld(true);
    const nodesToRemove: THREE.Object3D[] = [];
    clone.traverse((child) => {
      const normalizedName = child.name.replace(/_/g, " ").trim();
      if (
        (child as THREE.Light).isLight ||
        normalizedName === "Node 1" ||
        normalizedName === "View"
      ) {
        nodesToRemove.push(child);
        return;
      }
      if ((child as THREE.Mesh).isMesh) {
        const meshBox = new THREE.Box3().setFromObject(child);
        const meshCenter = new THREE.Vector3();
        meshBox.getCenter(meshCenter);
        if (Math.abs(meshCenter.z) > 90 || Math.abs(meshCenter.x) > 90) {
          nodesToRemove.push(child);
        }
      }
    });
    for (const node of nodesToRemove) {
      node.parent?.remove(node);
    }

    // 2. Only clone geometries/materials when we actually modify them (saves RAM/VRAM & CPU on mobile).
    // The bundled onix-2024.glb already has pre-baked smooth NORMAL attributes.
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;

      const srcGeom = mesh.geometry;
      if (!srcGeom) return;

      const mat = (
        Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
      ) as THREE.MeshStandardMaterial | undefined;

      const isTransparentGlass = Boolean(
        mat &&
          (mat.transparent || (mat.opacity !== undefined && mat.opacity < 0.7))
      );
      const hasTexture = Boolean(mat && mat.map);
      const needsNormals = !srcGeom.attributes.normal;
      const canCheckRecolor = Boolean(
        targetColor &&
          !isTransparentGlass &&
          !hasTexture &&
          srcGeom.attributes.color
      );

      if (needsNormals || canCheckRecolor) {
        let shouldCloneGeom = needsNormals;
        if (!shouldCloneGeom && canCheckRecolor) {
          // Quick scan to avoid cloning geometry if no white paint vertices exist in this mesh
          const colorAttr = srcGeom.attributes.color;
          for (let i = 0; i < colorAttr.count; i++) {
            const r = colorAttr.getX(i);
            const g = colorAttr.getY(i);
            const b = colorAttr.getZ(i);
            if (
              r > 0.76 &&
              g > 0.76 &&
              b > 0.76 &&
              Math.max(r, g, b) - Math.min(r, g, b) < 0.12
            ) {
              shouldCloneGeom = true;
              break;
            }
          }
        }

        if (shouldCloneGeom) {
          const geom = srcGeom.clone();
          clonedGeometries.push(geom);

          if (needsNormals) {
            geom.computeVertexNormals();
          }

          if (canCheckRecolor && targetColor) {
            const colorAttr = geom.attributes.color;
            let recoloredAny = false;
            for (let i = 0; i < colorAttr.count; i++) {
              const r = colorAttr.getX(i);
              const g = colorAttr.getY(i);
              const b = colorAttr.getZ(i);
              const max = Math.max(r, g, b);
              const min = Math.min(r, g, b);
              if (r > 0.76 && g > 0.76 && b > 0.76 && max - min < 0.12) {
                colorAttr.setXYZ(
                  i,
                  targetColor.r,
                  targetColor.g,
                  targetColor.b
                );
                recoloredAny = true;
              }
            }
            if (recoloredAny) {
              colorAttr.needsUpdate = true;
              if (mat) {
                const nextMat = mat.clone();
                nextMat.metalness = 0.35;
                nextMat.roughness = 0.28;
                clonedMaterials.push(nextMat);
                mesh.material = nextMat;
              }
            }
          }

          mesh.geometry = geom;
        }
      }

      if (isTransparentGlass && mat) {
        const glassMat = mat.clone();
        glassMat.color = new THREE.Color("#1e293b");
        glassMat.opacity = Math.max(0.35, Math.min(0.6, mat.opacity ?? 0.45));
        glassMat.roughness = 0.08;
        glassMat.metalness = 0.2;
        glassMat.transparent = true;
        clonedMaterials.push(glassMat);
        mesh.material = glassMat;
      }
    });

    // 3. Apply user axis calibration rotation before computing Box3 so tires always re-ground flush at y=0
    const rad = Math.PI / 180;
    clone.rotation.set(rotXDeg * rad, rotYDeg * rad, rotZDeg * rad);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHorizontal = Math.max(size.x, size.z, 0.001);
    const computedScale = 3.85 / maxHorizontal;
    const offset: [number, number, number] = [
      -center.x * computedScale,
      -box.min.y * computedScale,
      -center.z * computedScale,
    ];

    return {
      normalizedScene: clone,
      fitScale: computedScale,
      fitOffset: offset,
      disposables: { geometries: clonedGeometries, materials: clonedMaterials },
    };
  }, [gltf.scene, paintHex, rotXDeg, rotYDeg, rotZDeg]);

  // Free cloned GPU buffers and materials whenever paint/model/rotation changes or component unmounts
  useEffect(() => {
    return () => {
      for (const geom of disposables.geometries) {
        geom.dispose();
      }
      for (const mat of disposables.materials) {
        mat.dispose();
      }
    };
  }, [disposables]);

  const handleMeshClick = (e: ThreeEvent<MouseEvent>) => {
    if (!placingHotspot) return;
    e.stopPropagation();
    // Convert world intersection point into local group coordinates (group is at [0, -0.3, 0])
    const pos: [number, number, number] = [
      Number(e.point.x.toFixed(2)),
      Number((e.point.y + 0.3).toFixed(2)),
      Number(e.point.z.toFixed(2)),
    ];
    onPlaceHotspot(placingHotspot, pos);
  };

  return (
    <group position={[0, -0.3, 0]}>
      <primitive
        object={normalizedScene}
        scale={fitScale}
        position={fitOffset}
        onClick={handleMeshClick}
      />

      {selectedHotspot && !placingHotspot && (
        <RegionHighlight
          region={selectedHotspot}
          status={getHotspotWorstStatus(items, selectedHotspot)}
          customPos={customHotspots?.[selectedHotspot]}
        />
      )}

      {showHotspots &&
        HOTSPOTS.map((spot) => {
          const regionItems = items.filter((i) => i.region_hotspot === spot.id);
          const worstStatus = getHotspotWorstStatus(items, spot.id);
          const isSelected =
            selectedHotspot === spot.id || placingHotspot === spot.id;
          const dotColor = STATUS_DOT_STYLES[worstStatus];
          const ringColor = STATUS_RING_STYLES[worstStatus];
          const spotPos = customHotspots?.[spot.id] ?? spot.position;

          return (
            <Html key={spot.id} position={spotPos} center zIndexRange={[15, 0]}>
              <button
                type="button"
                onClick={() => onSelectHotspot(isSelected ? null : spot.id)}
                aria-label={`${spot.label}: ${regionItems.length} itens (${STATUS_LABELS[worstStatus]})`}
                className="group relative flex h-10 w-10 items-center justify-center cursor-pointer select-none focus:outline-none"
              >
                {/* Delicate minimalist precision pin (static rings avoid CSS compositor jank over WebGL) */}
                {worstStatus !== "ok" && !isSelected && (
                  <span
                    className={`absolute h-6 w-6 rounded-full opacity-25 ${dotColor}`}
                  />
                )}

                <span
                  className={`relative flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.28)] transition-transform duration-200 ${
                    isSelected
                      ? "scale-125 bg-blue-600 ring-4 ring-blue-500/35"
                      : `${dotColor} ring-4 ${ringColor} group-hover:scale-125`
                  }`}
                >
                  <span className="h-1 w-1 rounded-full bg-white" />
                </span>

                {/* Progressive-disclosure micro-callout (solid translucent bg avoids backdrop-blur cost over WebGL) */}
                <div
                  className={`pointer-events-none absolute bottom-full mb-1 flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold shadow-lg transition-all duration-200 ${
                    isSelected
                      ? "translate-y-0 scale-100 opacity-100 border-blue-500/40 bg-slate-950/95 text-white"
                      : "translate-y-1 scale-95 opacity-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 border-white/15 bg-slate-950/90 text-white"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                  <span>{spot.label}</span>
                  <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                    {regionItems.length}
                  </span>
                </div>
              </button>
            </Html>
          );
        })}
    </group>
  );
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-500">
          <Sparkles className="h-7 w-7 text-blue-600" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Visualizador 3D indisponível neste dispositivo
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

interface CarViewer3DProps {
  items: EvaluatedMaintenanceItem[];
  selectedHotspot: HotspotRegion | null;
  onSelectHotspot: (region: HotspotRegion | null) => void;
  modelUrl?: string | null;
  paintHex?: string | null;
  modelRotation?: [number, number, number];
  customHotspots?: Partial<Record<HotspotRegion, [number, number, number]>>;
  onSaveCalibration?: (payload: {
    model_rotation: [number, number, number];
    custom_hotspots: Partial<Record<HotspotRegion, [number, number, number]>>;
  }) => void;
  vehicleType?: VehicleType;
  vehicleTitle?: string;
}

export function CarViewer3D({
  items,
  selectedHotspot,
  onSelectHotspot,
  modelUrl = MODEL_PATH,
  paintHex = null,
  modelRotation,
  customHotspots,
  onSaveCalibration,
  vehicleType = "car",
  vehicleTitle = "Veículo",
}: CarViewer3DProps) {
  // -1 = counter-clockwise (left), 0 = paused, 1 = clockwise (right)
  const [rotateDirection, setRotateDirection] = useState<-1 | 0 | 1>(1);
  const [showHotspots, setShowHotspots] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAnimatingCamera, setIsAnimatingCamera] = useState(false);
  const [isInViewport, setIsInViewport] = useState(true);
  const [perfDpr, setPerfDpr] = useState<number>(1);
  const [resetSignal, setResetSignal] = useState(0);
  const [idbResolvedUrl, setIdbResolvedUrl] = useState<string | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [draftRotation, setDraftRotation] = useState<[number, number, number]>(
    modelRotation ?? [0, 0, 0]
  );
  const [draftHotspots, setDraftHotspots] = useState<
    Partial<Record<HotspotRegion, [number, number, number]>>
  >(customHotspots ?? {});
  const [placingHotspot, setPlacingHotspot] = useState<HotspotRegion | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const cancelTransitionRef = useRef<(() => void) | null>(null);

  const isIdbModel = Boolean(modelUrl && modelUrl.startsWith(IDB_PREFIX));
  const resolvedModelUrl = isIdbModel ? idbResolvedUrl : modelUrl;

  useEffect(() => {
    if (!modelUrl || !modelUrl.startsWith(IDB_PREFIX)) return;

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    loadCustomModelBlob(modelUrl)
      .then((blob) => {
        if (cancelled || !blob) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setIdbResolvedUrl(createdObjectUrl);
      })
      .catch(() => {
        if (!cancelled) setIdbResolvedUrl(null);
      });

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [modelUrl]);

  useEffect(() => {
    if (resolvedModelUrl && !resolvedModelUrl.startsWith("blob:")) {
      useGLTF.preload(resolvedModelUrl, DRACO_PATH);
    }
  }, [resolvedModelUrl]);

  // Pause 360° rotation automatically when scrolled off-screen to save GPU/battery
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInViewport(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Sleek Studio Fallback when vehicle has no 3D .glb attached (e.g. motorcycles before Bloco 3 upload)
  if (!modelUrl) {
    return (
      <div className="flex min-h-[320px] sm:min-h-[380px] w-full flex-col items-center justify-center gap-6 rounded-3xl bg-[#F8F9FA] p-6 text-center sm:p-10 dark:bg-[#131722]">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-blue-600 dark:bg-[#1B202E]">
          {vehicleType === "motorcycle" ? (
            <Bike className="h-10 w-10" />
          ) : (
            <Car className="h-10 w-10" />
          )}
        </div>

        <div className="max-w-md space-y-1.5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {vehicleTitle}
          </h2>
          <p className="text-xs leading-relaxed text-slate-500">
            Selecione uma região abaixo para inspecionar os itens de manutenção
            deste veículo ou envie um arquivo 3D (.glb) na página de Perfil do
            Veículo.
          </p>
        </div>

        <div className="grid w-full max-w-xl grid-cols-2 gap-2.5 sm:grid-cols-4">
          {HOTSPOTS.map((spot) => {
            const worstStatus = getHotspotWorstStatus(items, spot.id);
            const count = items.filter(
              (i) => i.region_hotspot === spot.id
            ).length;
            const isSelected = selectedHotspot === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => onSelectHotspot(isSelected ? null : spot.id)}
                className={`flex flex-col items-center gap-1.5 rounded-2xl p-3.5 text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? "bg-blue-600 text-white"
                    : "bg-white text-slate-800 hover:bg-slate-100 dark:bg-[#1B202E] dark:text-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    isSelected ? "bg-white" : STATUS_DOT_STYLES[worstStatus]
                  }`}
                />
                <span>{spot.shortLabel}</span>
                <span
                  className={`text-[11px] font-medium ${
                    isSelected ? "text-blue-100" : "text-slate-400"
                  }`}
                >
                  {count} {count === 1 ? "item" : "itens"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (isIdbModel && !resolvedModelUrl) {
    return (
      <div className="flex h-[340px] sm:h-[440px] w-full flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 dark:border-slate-700" />
        <p className="text-sm font-medium text-slate-500">
          Carregando modelo 3D salvo...
        </p>
      </div>
    );
  }

  const effectiveRotation: [number, number, number] = calibrating
    ? draftRotation
    : modelRotation ?? [0, 0, 0];
  const effectiveHotspots = calibrating ? draftHotspots : customHotspots;

  const activeDirection: -1 | 0 | 1 =
    isInViewport && selectedHotspot === null && !calibrating
      ? rotateDirection
      : 0;
  const shouldAutoRotate = activeDirection !== 0;

  const handleOpenCalibration = () => {
    onSelectHotspot(null);
    setDraftRotation(modelRotation ?? [0, 0, 0]);
    setDraftHotspots(customHotspots ?? {});
    setPlacingHotspot(null);
    setCalibrating(true);
  };

  const handleSaveCalibration = () => {
    onSaveCalibration?.({
      model_rotation: draftRotation,
      custom_hotspots: draftHotspots,
    });
    setPlacingHotspot(null);
    setCalibrating(false);
  };

  const handleResetCalibration = () => {
    setDraftRotation([0, 0, 0]);
    setDraftHotspots({});
    setPlacingHotspot(null);
  };

  const handleToggleDirection = (dir: -1 | 1) => {
    if (selectedHotspot !== null) {
      onSelectHotspot(null);
      setRotateDirection(dir);
      return;
    }
    setRotateDirection((prev) => (prev === dir ? 0 : dir));
  };

  const handleResetView = () => {
    onSelectHotspot(null);
    setResetSignal((n) => n + 1);
  };

  return (
    <div
      ref={containerRef}
      className="relative h-[340px] sm:h-[440px] lg:h-[calc(100vh-215px)] lg:min-h-[400px] lg:max-h-[540px] w-full bg-transparent"
    >
      {/* Minimal floating top-right controls */}
      <div className="pointer-events-none absolute right-0 top-0 z-10 flex items-center gap-2 p-1">
        <button
          type="button"
          onClick={() => setShowHotspots((v) => !v)}
          title={showHotspots ? "Ocultar pinos 3D" : "Mostrar pinos 3D"}
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#F8F9FA] text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200 cursor-pointer"
        >
          {showHotspots ? (
            <Eye className="h-4 w-4" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => handleToggleDirection(-1)}
          title={
            activeDirection === -1
              ? "Pausar rotação"
              : "Girar para a esquerda (360°)"
          }
          className={`pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full transition cursor-pointer ${
            activeDirection === -1
              ? "bg-blue-600 text-white"
              : "bg-[#F8F9FA] text-slate-700 hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200"
          }`}
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => handleToggleDirection(1)}
          title={
            activeDirection === 1
              ? "Pausar rotação"
              : "Girar para a direita (360°)"
          }
          className={`pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full transition cursor-pointer ${
            activeDirection === 1
              ? "bg-blue-600 text-white"
              : "bg-[#F8F9FA] text-slate-700 hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200"
          }`}
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleResetView}
          title="Centralizar câmera"
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#F8F9FA] text-slate-700 transition hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200 cursor-pointer"
        >
          <Focus className="h-4 w-4" />
        </button>

        {onSaveCalibration && (
          <button
            type="button"
            onClick={() =>
              calibrating ? setCalibrating(false) : handleOpenCalibration()
            }
            title="Calibrar eixo e pinos do modelo 3D"
            className={`pointer-events-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition cursor-pointer ${
              calibrating
                ? "bg-blue-600 text-white"
                : "bg-[#F8F9FA] text-slate-700 hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Calibrar 3D</span>
          </button>
        )}
      </div>

      {/* Calibration Helper Banner when placing a pin */}
      {calibrating && placingHotspot && (
        <div className="pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
            <Crosshair className="h-3.5 w-3.5" />
            Clique no carro para posicionar:{" "}
            {HOTSPOTS.find((h) => h.id === placingHotspot)?.label}
          </span>
        </div>
      )}

      {/* Floating 3D Calibration Panel */}
      {calibrating && (
        <div className="absolute right-1 top-12 z-20 w-[300px] sm:w-[320px] space-y-4 rounded-3xl bg-[#F8F9FA]/96 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.16)] backdrop-blur-xl dark:bg-[#131722]/96">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Calibração 3D
              </p>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Eixo & Pinos do Modelo
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setCalibrating(false);
                setPlacingHotspot(null);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-500 hover:text-slate-900 dark:bg-[#1B202E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Axis Rotation Sliders */}
          <div className="space-y-2.5 rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Alinhar Eixos
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftRotation(([x, y, z]) => [x, ((y + 90 + 180) % 360) - 180, z])
                }
                className="rounded-full bg-[#F8F9FA] px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 dark:bg-[#131722] dark:text-blue-400 cursor-pointer"
              >
                Girar +90°
              </button>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Frente / Trás (Pitch X)</span>
                <span className="font-semibold tabular-nums">
                  {draftRotation[0]}°
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={draftRotation[0]}
                onChange={(e) =>
                  setDraftRotation([
                    Number(e.target.value),
                    draftRotation[1],
                    draftRotation[2],
                  ])
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Rotação (Yaw Y)</span>
                <span className="font-semibold tabular-nums">
                  {draftRotation[1]}°
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={draftRotation[1]}
                onChange={(e) =>
                  setDraftRotation([
                    draftRotation[0],
                    Number(e.target.value),
                    draftRotation[2],
                  ])
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Lateral (Roll Z)</span>
                <span className="font-semibold tabular-nums">
                  {draftRotation[2]}°
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={draftRotation[2]}
                onChange={(e) =>
                  setDraftRotation([
                    draftRotation[0],
                    draftRotation[1],
                    Number(e.target.value),
                  ])
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </label>
          </div>

          {/* Click-to-Place Hotspot Pins */}
          <div className="space-y-2 rounded-2xl bg-white p-3.5 dark:bg-[#1B202E]">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Posicionar Pinos (clique no carro)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {HOTSPOTS.map((spot) => {
                const active = placingHotspot === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() =>
                      setPlacingHotspot((prev) =>
                        prev === spot.id ? null : spot.id
                      )
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "bg-blue-600 text-white"
                        : "bg-[#F8F9FA] text-slate-700 hover:bg-slate-200/70 dark:bg-[#131722] dark:text-slate-200"
                    }`}
                  >
                    <Crosshair className="h-3 w-3" />
                    {spot.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleResetCalibration}
              className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white dark:hover:bg-[#1B202E] cursor-pointer"
            >
              Resetar
            </button>
            <button
              type="button"
              onClick={handleSaveCalibration}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Salvar Calibração
            </button>
          </div>
        </div>
      )}

      {/* Loading overlay */}
      {!isLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 dark:border-slate-700" />
          <p className="text-sm font-medium text-slate-500">
            Carregando veículo 3D...
          </p>
        </div>
      )}

      <WebGLErrorBoundary>
        <Canvas
          frameloop={
            shouldAutoRotate ||
            isAnimatingCamera ||
            (selectedHotspot !== null && isInViewport)
              ? "always"
              : "demand"
          }
          dpr={perfDpr}
          camera={{ position: HERO_CAMERA.position, fov: 30 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          onCreated={() => {
            setIsLoaded(true);
            if (typeof window !== "undefined") {
              if (window.innerWidth >= 768) {
                setPerfDpr(Math.min(window.devicePixelRatio || 1, 1.5));
              }
              if (
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ) {
                setRotateDirection(0);
              }
            }
          }}
        >
          {/* Adaptive DPR: automatically lowers internal resolution if frame rate dips on weaker GPUs */}
          <PerformanceMonitor
            onDecline={() => setPerfDpr((curr) => Math.min(curr, 1))}
            onFallback={() => setPerfDpr(0.85)}
            onIncline={() => {
              if (typeof window !== "undefined" && window.innerWidth >= 768) {
                setPerfDpr(Math.min(window.devicePixelRatio || 1, 1.5));
              }
            }}
          />

          <ambientLight intensity={0.9} />
          <directionalLight position={[6, 8, 6]} intensity={1.55} />
          <directionalLight position={[-5, 4, -4]} intensity={0.6} />

          <Environment resolution={64}>
            <Lightformer
              form="rect"
              intensity={2.4}
              position={[0, 6, 0]}
              scale={[14, 6, 1]}
              rotation-x={Math.PI / 2}
            />
            <Lightformer
              form="rect"
              intensity={1.6}
              position={[6, 2.5, 4]}
              scale={[8, 3, 1]}
              rotation-y={-Math.PI / 2}
            />
            <Lightformer
              form="rect"
              intensity={1.2}
              position={[-6, 2.5, -3]}
              scale={[8, 3, 1]}
              rotation-y={Math.PI / 2}
            />
          </Environment>

          <Suspense fallback={null}>
            {resolvedModelUrl && (
              <OnixModel
                key={`${resolvedModelUrl}-${paintHex ?? "orig"}`}
                modelUrl={resolvedModelUrl}
                paintHex={paintHex ?? null}
                modelRotation={effectiveRotation}
                customHotspots={effectiveHotspots}
                placingHotspot={calibrating ? placingHotspot : null}
                onPlaceHotspot={(region, pos) => {
                  setDraftHotspots((prev) => ({ ...prev, [region]: pos }));
                  setPlacingHotspot(null);
                }}
                items={items}
                selectedHotspot={selectedHotspot}
                onSelectHotspot={onSelectHotspot}
                showHotspots={showHotspots}
              />
            )}
            <ContactShadows
              position={[0, -0.3, 0]}
              opacity={0.34}
              scale={8.5}
              blur={2.2}
              far={2.6}
              frames={1}
              resolution={256}
            />
          </Suspense>

          <CameraFocusRig
            selectedHotspot={selectedHotspot}
            customHotspots={effectiveHotspots}
            resetSignal={resetSignal}
            rotateDirection={activeDirection}
            controlsRef={controlsRef}
            cancelTransitionRef={cancelTransitionRef}
            onTransitionState={setIsAnimatingCamera}
          />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={shouldAutoRotate}
            autoRotateSpeed={activeDirection === -1 ? -0.75 : 0.75}
            minDistance={2.8}
            maxDistance={10}
            minPolarAngle={Math.PI / 7}
            maxPolarAngle={Math.PI / 2.05}
            onStart={() => cancelTransitionRef.current?.()}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Bottom Floating Dock (single-line scrollable on narrow phones) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-center px-2 pb-1">
        <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full bg-[#F8F9FA] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1.5 sm:p-1.5 dark:bg-[#131722]">
          <button
            type="button"
            onClick={handleResetView}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition sm:px-4 sm:text-xs cursor-pointer ${
              selectedHotspot === null
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <span className="sm:hidden">Geral</span>
            <span className="hidden sm:inline">Visão Geral</span>
          </button>

          {HOTSPOTS.map((spot) => {
            const worstStatus = getHotspotWorstStatus(items, spot.id);
            const isSelected = selectedHotspot === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => onSelectHotspot(isSelected ? null : spot.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition sm:gap-2 sm:px-4 sm:text-xs cursor-pointer ${
                  isSelected
                    ? "bg-blue-600 text-white"
                    : "text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSelected ? "bg-white" : STATUS_DOT_STYLES[worstStatus]
                  }`}
                />
                {spot.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
