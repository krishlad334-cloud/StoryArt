'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { MeshReflectorMaterial, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import { LuxuryFlowerPot } from './LuxuryFlowerPot';
import {
  getCanvasWeaveTextures,
  getGallerySpotlightBeamTexture,
  getPlasterWallTextures,
  getPolishedConcreteTextures,
  getRedGalleryCarpetTextures,
  getRugWeaveTextures,
  getSpotlightAirShaftTexture,
  getSpotlightLensHaloTexture,
  getWoodPlankTextures,
} from './proceduralTextures';
import {
  GALLERY_AXIS_X,
  GALLERY_CHAMBER_STEP_Z,
  GALLERY_FIRST_CHAMBER_Z,
  GALLERY_WALL_EAST_X,
  GALLERY_WALL_WEST_X,
} from './scrollProgressMath';
import type { GalleryCollectionSection, GalleryVignetteStyle } from './types';

interface ArtGallerySceneProps {
  collections?: GalleryCollectionSection[];
  activeCollectionIndex?: number;
  inGalleryStage?: boolean;
  showArtworks?: boolean;
  progressRef?: React.MutableRefObject<number>;
  lowPower?: boolean;
}

/** Tailored crowned throw pillow geometry matching living-room craftsmanship. */
function createGalleryPillowGeometry(w = 0.48, h = 0.44, d = 0.17): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 12, 12, 5);
  const pos = geo.attributes.position;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / hw;
    const ny = y / hh;
    const nz = z / hd;
    const dome = Math.max(0, Math.cos(nx * Math.PI * 0.48) * Math.cos(ny * Math.PI * 0.48));
    const edgePinch = 1 - 0.12 * (nx * nx * 0.5 + ny * ny * 0.5);
    const cornerPull = 1 - 0.06 * (nx * nx * ny * ny);
    pos.setXYZ(
      i,
      x * cornerPull,
      y * (1 - 0.045 * (nx * nx * ny * ny)),
      nz * hd * (0.28 + 0.94 * dome) * edgePinch
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real dynamic gallery museum SpotLight mounted cleanly inside the ceiling track rail,
 * tracking smoothly to illuminate the currently focused canvas bay & wall-wash relief.
 */
function ActiveMuseumSpotlight({
  collections,
  activeIdx,
  endWallZ,
  enabled,
}: {
  collections: GalleryCollectionSection[];
  activeIdx: number;
  endWallZ: number;
  enabled: boolean;
}) {
  const spotRef = useRef<THREE.SpotLight | null>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  const totalCount = Math.max(1, collections.length);
  const safeIdx = Math.max(0, Math.min(totalCount - 1, activeIdx));
  const activeArt = collections[safeIdx]?.artworks[0];
  const rotY = activeArt?.rotationY ?? 0;
  const isNorth = Math.abs(rotY) < 0.1;
  const isWest = rotY > 0.1;
  const artZ = activeArt?.position[2] ?? 0;

  const trackPos: [number, number, number] = isNorth
    ? [GALLERY_AXIS_X, 3.88, endWallZ + 2.4]
    : [isWest ? -15.65 : -11.35, 3.88, artZ];
  const artTarget: [number, number, number] = isNorth
    ? [GALLERY_AXIS_X, 2.38, endWallZ + 0.2]
    : [isWest ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X, 2.32, artZ];

  useFrame(() => {
    if (!spotRef.current) return;
    targetObj.position.set(artTarget[0], artTarget[1], artTarget[2]);
    targetObj.updateMatrixWorld();
    if (spotRef.current.target !== targetObj) {
      spotRef.current.target = targetObj;
    }
  });

  return (
    <>
      <primitive object={targetObj} />
      <spotLight
        ref={spotRef}
        position={trackPos}
        color="#FFF8EC"
        intensity={enabled ? 8.2 : 0}
        distance={14}
        angle={0.56}
        penumbra={0.96}
        decay={1.5}
      />
    </>
  );
}

const HDR_BULB_COLOR = new THREE.Color(2.5, 2.25, 1.7);
const HDR_GOLD_LED_COLOR = new THREE.Color(2.75, 1.92, 0.58);

/** Architectural coffered ceiling decorative plaster transverse rib uniting side soffits cleanly. */
function GalleryCeilingTransverseRib({ zPos }: { zPos: number }) {
  return (
    <group position={[GALLERY_AXIS_X, 4.38, zPos]}>
      <mesh position={[-3.25, -0.18, 0]}>
        <boxGeometry args={[2.8, 0.12, 0.18]} />
        <meshStandardMaterial color="#E5E0D6" roughness={0.86} />
      </mesh>
      <mesh position={[3.25, -0.18, 0]}>
        <boxGeometry args={[2.8, 0.12, 0.18]} />
        <meshStandardMaterial color="#E5E0D6" roughness={0.86} />
      </mesh>
    </group>
  );
}

/** Overhead satin-brass & warm glowing golden linear pendant anchored cleanly in the upper vault. */
function GoldenCenterPendant({
  zPos,
  lensHaloTex,
}: {
  zPos: number;
  lensHaloTex: THREE.CanvasTexture;
}) {
  return (
    <group position={[GALLERY_AXIS_X, 4.14, zPos]}>
      {[-0.68, 0.68].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.24, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.48, 8]} />
          <meshStandardMaterial color="#C8A252" metalness={0.78} roughness={0.26} />
        </mesh>
      ))}
      <mesh>
        <boxGeometry args={[1.92, 0.048, 0.085]} />
        <meshStandardMaterial color="#D4AE5E" metalness={0.78} roughness={0.26} />
      </mesh>
      <mesh position={[0, -0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.82, 0.068]} />
        <meshBasicMaterial color={HDR_GOLD_LED_COLOR} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.032, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.4, 0.42]} />
        <meshBasicMaterial
          map={lensHaloTex}
          color="#FFD168"
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Shared architectural ceiling track spotlight fixture with glowing HDR lens & feathered light beam. */
function TrackSpotHead({
  position,
  aimRotation,
  lensHaloTex,
  airShaftTex,
  stemHeight = 0.52,
}: {
  position: [number, number, number];
  aimRotation: [number, number, number];
  lensHaloTex: THREE.CanvasTexture;
  airShaftTex: THREE.CanvasTexture;
  stemHeight?: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, stemHeight * 0.5, 0]}>
        <cylinderGeometry args={[0.015, 0.015, stemHeight, 8]} />
        <meshStandardMaterial color="#8E949E" metalness={0.62} roughness={0.34} />
      </mesh>
      <group rotation={aimRotation}>
        {/* Sleek Dark Anodized Canister Housing */}
        <mesh>
          <cylinderGeometry args={[0.064, 0.074, 0.21, 14]} />
          <meshStandardMaterial color="#2A2D32" metalness={0.65} roughness={0.34} />
        </mesh>
        {/* Glowing HDR Lamp Bulb Face */}
        <mesh position={[0, -0.104, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.056, 14]} />
          <meshBasicMaterial color={HDR_BULB_COLOR} toneMapped={false} />
        </mesh>
        {/* Soft Additive Bulb Corona Halo */}
        <mesh position={[0, -0.108, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial
            map={lensHaloTex}
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        {/* Feathered Downward Spotlight Beam Shaft (stops cleanly before painting height) */}
        <mesh position={[0, -0.73, 0]}>
          <planeGeometry args={[0.78, 1.24]} />
          <meshBasicMaterial
            map={airShaftTex}
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.73, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.78, 1.24]} />
          <meshBasicMaterial
            map={airShaftTex}
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Overhead Suspended Track Spotlights (suspended at y = 3.72m so lit bulbs + beams
 * illuminate paintings cleanly from the exposed truss ceiling).
 */
function GalleryTrackSpotPair({
  zPos,
  lensHaloTex,
  airShaftTex,
}: {
  zPos: number;
  lensHaloTex: THREE.CanvasTexture;
  airShaftTex: THREE.CanvasTexture;
}) {
  return (
    <group position={[GALLERY_AXIS_X, 3.92, zPos]}>
      {[-1.05, 0, 1.05].map((dz, idx) => (
        <TrackSpotHead
          key={`w-${idx}`}
          position={[-2.15, 0, dz]}
          aimRotation={[0, 0, 0.62]}
          lensHaloTex={lensHaloTex}
          airShaftTex={airShaftTex}
          stemHeight={0.14}
        />
      ))}
      {[-1.05, 0, 1.05].map((dz, idx) => (
        <TrackSpotHead
          key={`e-${idx}`}
          position={[2.15, 0, dz]}
          aimRotation={[0, 0, -0.62]}
          lensHaloTex={lensHaloTex}
          airShaftTex={airShaftTex}
          stemHeight={0.14}
        />
      ))}
    </group>
  );
}

/**
 * Tailored Luxury Showroom Wall-Side Furniture (Sculpted Multi-Cushion Boucle Museum Sofa
 * & Quilted Floor Mattress Daybeds with Diamond-Pinched Pillows & Draped Throws).
 */
function GalleryWallSideFurnishing({
  woodMap,
  fabricWeave,
  rugWeave,
  pillowGeo,
  lowPower,
}: {
  style?: GalleryVignetteStyle;
  accentTone?: string;
  woodMap: THREE.CanvasTexture;
  fabricWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  rugWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  pillowGeo: THREE.BufferGeometry;
  lowPower: boolean;
}) {
  // Unified Multi-Cushion Sculpted Italian Boucle Showroom Sofa flanked symmetrically by Luxury Flower Pots
  return (
    <group position={[0, 0, 0.56]}>
      {/* Woven Champagne-Silk Salon Area Rug Beneath Sofa & Flanking Flower Pots */}
      <group position={[0, 0, -0.02]}>
        <mesh position={[0, 0.008, 0]} receiveShadow={!lowPower}>
          <boxGeometry args={[3.94, 0.012, 1.18]} />
          <meshStandardMaterial
            map={rugWeave.map}
            bumpMap={rugWeave.bumpMap}
            bumpScale={0.005}
            color="#ECE4D5"
            roughness={0.94}
          />
        </mesh>
        <mesh position={[0, 0.0145, 0.56]}>
          <boxGeometry args={[3.88, 0.002, 0.022]} />
          <meshStandardMaterial color="#C8A658" metalness={0.6} roughness={0.34} />
        </mesh>
      </group>

      {/* Realistic Luxury Flower Pots on BOTH Left & Right Sides of the Sofa */}
      <LuxuryFlowerPot
        position={[-1.56, 0, -0.08]}
        scale={1.06}
        rotationY={0.28}
        bloomPalette="blush-ivory"
        lowPower={lowPower}
      />
      <LuxuryFlowerPot
        position={[1.56, 0, -0.08]}
        scale={1.06}
        rotationY={-0.28}
        bloomPalette="champagne-cream"
        lowPower={lowPower}
      />

      {/* Warm Mitered Walnut & Brushed-Brass Reveal Plinth Base */}
      <RoundedBox args={[2.34, 0.06, 0.88]} radius={0.015} smoothness={2} position={[0, 0.145, 0]}>
        <meshStandardMaterial map={woodMap} color="#5B422E" roughness={0.56} />
      </RoundedBox>
      <mesh position={[0, 0.114, 0]}>
        <boxGeometry args={[2.36, 0.012, 0.9]} />
        <meshStandardMaterial color="#C9A65B" metalness={0.82} roughness={0.24} envMapIntensity={1.15} />
      </mesh>
      {/* Brushed Bronze Tapered Architectural Legs */}
      {[-0.98, 0.98].map((lx) =>
        [-0.32, 0.32].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.058, lz]}>
            <cylinderGeometry args={[0.024, 0.018, 0.116, 12]} />
            <meshStandardMaterial color="#232528" metalness={0.76} roughness={0.3} />
          </mesh>
        ))
      )}
      {/* Lower Deck Upholstered Platform Rail */}
      <RoundedBox args={[2.26, 0.105, 0.84]} radius={0.03} smoothness={3} position={[0, 0.215, 0]}>
        <meshStandardMaterial
          map={fabricWeave.map}
          bumpMap={fabricWeave.bumpMap}
          bumpScale={0.004}
          color="#EAE1D1"
          roughness={0.94}
        />
      </RoundedBox>
      {/* Three Segmented Tailored Boucle Seat Cushions */}
      {[-0.66, 0, 0.66].map((sx, idx) => (
        <RoundedBox
          key={idx}
          args={[0.64, 0.14, 0.72]}
          radius={0.044}
          smoothness={3}
          position={[sx, 0.33, 0.04]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial
            map={fabricWeave.map}
            bumpMap={fabricWeave.bumpMap}
            bumpScale={0.005}
            color="#F4EDE1"
            roughness={0.93}
          />
        </RoundedBox>
      ))}
      {/* Angled Sculpted Backrest & Rounded Architectural Armrests */}
      <RoundedBox
        args={[2.32, 0.42, 0.2]}
        radius={0.075}
        smoothness={3}
        position={[0, 0.51, -0.34]}
        rotation={[-0.08, 0, 0]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial
          map={fabricWeave.map}
          bumpMap={fabricWeave.bumpMap}
          bumpScale={0.004}
          color="#EAE1D1"
          roughness={0.93}
        />
      </RoundedBox>
      {[-1.08, 1.08].map((ax, idx) => (
        <RoundedBox
          key={idx}
          args={[0.2, 0.36, 0.85]}
          radius={0.075}
          smoothness={3}
          position={[ax, 0.44, -0.01]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial color="#EAE1D1" roughness={0.93} />
        </RoundedBox>
      ))}
      {/* Three Plush Upholstered Back Cushions Resting Against Backrest */}
      {[-0.62, 0, 0.62].map((bx, idx) => (
        <RoundedBox
          key={`back-${idx}`}
          args={[0.58, 0.28, 0.14]}
          radius={0.048}
          smoothness={3}
          position={[bx, 0.49, -0.2]}
          rotation={[-0.14, 0, 0]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial
            map={fabricWeave.map}
            bumpMap={fabricWeave.bumpMap}
            bumpScale={0.004}
            color="#F2EAE0"
            roughness={0.93}
          />
        </RoundedBox>
      ))}
      {/* Cohesive Neutral Pinched Throw Pillows */}
      <mesh
        geometry={pillowGeo}
        position={[-0.82, 0.52, -0.08]}
        rotation={[0.22, 0.38, 0.06]}
        scale={[0.92, 0.9, 0.95]}
      >
        <meshStandardMaterial color="#D8C9B4" roughness={0.91} />
      </mesh>
      <mesh
        geometry={pillowGeo}
        position={[-0.56, 0.5, -0.11]}
        rotation={[0.24, 0.16, -0.04]}
        scale={[0.84, 0.82, 0.9]}
      >
        <meshStandardMaterial color="#F7F1E6" roughness={0.92} />
      </mesh>
      <mesh
        geometry={pillowGeo}
        position={[0.82, 0.52, -0.08]}
        rotation={[0.22, -0.38, -0.06]}
        scale={[0.92, 0.9, 0.95]}
      >
        <meshStandardMaterial color="#CEBFA8" roughness={0.92} />
      </mesh>
      {/* Designer Camel-Velvet Center Contrast Lumbar Pillow & Draped Cashmere Arm Throw */}
      <RoundedBox
        args={[0.48, 0.22, 0.13]}
        radius={0.045}
        smoothness={2}
        position={[0, 0.44, -0.08]}
        rotation={[-0.12, 0, 0]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial color="#B98D5D" roughness={0.82} />
      </RoundedBox>
      <RoundedBox
        args={[0.22, 0.14, 0.54]}
        radius={0.045}
        smoothness={2}
        position={[-1.08, 0.565, 0.02]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial
          map={fabricWeave.map}
          bumpMap={fabricWeave.bumpMap}
          bumpScale={0.005}
          color="#CAB89F"
          roughness={0.94}
        />
      </RoundedBox>
    </group>
  );
}

/**
 * Architectural Contemporary Museum Art Gallery:
 * - High-gloss mirrored polished concrete floor (real planar reflections when !lowPower, glare-free)
 * - Crisp pure museum-white gallery walls with recessed dark shadow-gap skirting
 * - Exposed steel ceiling trusses & suspended track lighting rails at y = 3.92m with real aimed SpotLight
 * - Sculpted multi-cushion boucle sofas & quilted floor mattress beds tucked gracefully by walls
 */
export function ArtGalleryScene({
  collections = [],
  activeCollectionIndex = 0,
  inGalleryStage = true,
  showArtworks = true,
  lowPower = false,
}: ArtGallerySceneProps) {
  const concreteFloor = useMemo(() => getPolishedConcreteTextures(4, 24), []);
  const redCarpet = useMemo(() => getRedGalleryCarpetTextures(10, 92), []);
  const museumPlaster = useMemo(() => getPlasterWallTextures(8, 2), []);
  const woodTextures = useMemo(() => getWoodPlankTextures(2, 2), []);
  const fabricWeave = useMemo(() => getCanvasWeaveTextures('#EFE8DB', 8), []);
  const rugWeave = useMemo(() => getRugWeaveTextures(6, 2), []);
  const beamTex = useMemo(() => getGallerySpotlightBeamTexture(), []);
  const lensHaloTex = useMemo(() => getSpotlightLensHaloTexture(), []);
  const airShaftTex = useMemo(() => getSpotlightAirShaftTexture(), []);
  const pillowGeo = useMemo(() => createGalleryPillowGeometry(0.46, 0.42, 0.16), []);

  useEffect(() => () => pillowGeo.dispose(), [pillowGeo]);

  const totalCount = Math.max(1, collections.length);
  const pairCount = Math.max(1, Math.floor((totalCount - 1) / 2));
  const northIndex = pairCount;
  const endWallZ = -(pairCount - 1) * GALLERY_CHAMBER_STEP_Z - 5.2;
  const hallLengthZ = 10.2 - endWallZ;
  const hallCenterZ = (10.2 + endWallZ) * 0.5;
  const carpetStartZ = 6.6;
  const carpetEndZ = endWallZ + 1.24;
  const carpetLenZ = Math.max(4, carpetStartZ - carpetEndZ);
  const carpetCenterZ = (carpetStartZ + carpetEndZ) * 0.5;
  const carpetWidth = 6.4;

  const isOverview = inGalleryStage && activeCollectionIndex < 0;
  const clampedActiveIdx = Math.max(0, Math.min(totalCount - 1, activeCollectionIndex));
  const activeArt = collections[clampedActiveIdx]?.artworks[0];
  const focusZ = isOverview ? 0 : activeArt ? activeArt.position[2] : 0;
  const activeGoldZ = isOverview ? 0.5 : focusZ;

  const trussZPositions = useMemo(() => {
    const list: number[] = [];
    for (let p = 0; p < pairCount; p += 1) {
      list.push(GALLERY_FIRST_CHAMBER_Z - p * GALLERY_CHAMBER_STEP_Z);
    }
    return list;
  }, [pairCount]);

  return (
    <group name="luxury-art-gallery">
      {/* BASE SATIN CONCRETE FLOOR SLAB (USED ON LITE TIER OR BEFORE GALLERY STAGE) */}
      {(lowPower || !showArtworks) && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-12.25, 0.001, hallCenterZ]}
          receiveShadow={false}
        >
          <planeGeometry args={[16.5, hallLengthZ]} />
          <meshStandardMaterial
            map={concreteFloor.map}
            bumpMap={concreteFloor.bumpMap}
            bumpScale={0.003}
            roughness={0.28}
            metalness={0.22}
            color="#524F4C"
            envMapIntensity={0.45}
          />
        </mesh>
      )}

      {/* REAL-TIME MIRRORED EPOXY CONCRETE REFLECTIONS (MOUNTED ONCE GALLERY ACTIVATES) */}
      {!lowPower && showArtworks && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-12.25, 0.002, hallCenterZ]}>
          <planeGeometry args={[16.5, hallLengthZ]} />
          <MeshReflectorMaterial
            resolution={256}
            blur={[0, 0]}
            mirror={0.78}
            mixBlur={0}
            mixStrength={1.75}
            roughness={0.28}
            metalness={0.14}
            depthScale={0}
            minDepthThreshold={0.9}
            maxDepthThreshold={1.0}
            color="#3E3C39"
            envMapIntensity={0}
            map={concreteFloor.map}
            bumpMap={concreteFloor.bumpMap}
            bumpScale={0.0015}
          />
        </mesh>
      )}

      {/* LUXURY WOVEN CRIMSON RED GALLERY CARPET WITH GOLDEN BORDER TRIM */}
      <group position={[GALLERY_AXIS_X, 0, carpetCenterZ]}>
        <mesh position={[0, 0.011, 0]} receiveShadow={!lowPower}>
          <boxGeometry args={[carpetWidth, 0.012, carpetLenZ]} />
          <meshStandardMaterial
            map={redCarpet.map}
            bumpMap={redCarpet.bumpMap}
            bumpScale={0.006}
            color="#B41D2B"
            roughness={0.94}
            metalness={0}
            envMapIntensity={0.22}
          />
        </mesh>
        {[-carpetWidth * 0.5 + 0.16, carpetWidth * 0.5 - 0.16].map((bx, i) => (
          <mesh key={`trim-x-${i}`} position={[bx, 0.0175, 0]}>
            <boxGeometry args={[0.06, 0.001, carpetLenZ - 0.28]} />
            <meshStandardMaterial color="#E2BA68" roughness={0.78} />
          </mesh>
        ))}
        {[carpetLenZ * 0.5 - 0.16, -carpetLenZ * 0.5 + 0.16].map((bz, i) => (
          <mesh key={`trim-z-${i}`} position={[0, 0.0175, bz]}>
            <boxGeometry args={[carpetWidth - 0.26, 0.001, 0.06]} />
            <meshStandardMaterial color="#E2BA68" roughness={0.78} />
          </mesh>
        ))}
      </group>

      {/* CRISP PURE MUSEUM WHITE EXHIBITION WALLS & DARK SHADOW-GAP SKIRTING */}
      <mesh position={[-18.3, 2.5, hallCenterZ]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.26, 5.0, hallLengthZ]} />
        <meshStandardMaterial
          map={museumPlaster.map}
          bumpMap={museumPlaster.bumpMap}
          bumpScale={0.0015}
          color="#E1E3E6"
          roughness={0.86}
        />
      </mesh>
      <mesh position={[-18.16, 0.03, hallCenterZ]}>
        <boxGeometry args={[0.02, 0.06, hallLengthZ]} />
        <meshStandardMaterial color="#232528" roughness={0.5} />
      </mesh>

      <mesh position={[-8.7, 2.5, (6.15 + endWallZ) * 0.5]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.26, 5.0, 6.15 - endWallZ]} />
        <meshStandardMaterial
          map={museumPlaster.map}
          bumpMap={museumPlaster.bumpMap}
          bumpScale={0.0015}
          color="#E1E3E6"
          roughness={0.86}
        />
      </mesh>
      <mesh position={[-8.84, 0.03, (5.2 + endWallZ) * 0.5]}>
        <boxGeometry args={[0.02, 0.06, 5.2 - endWallZ]} />
        <meshStandardMaterial color="#232528" roughness={0.5} />
      </mesh>

      {/* Foyer Entry Return + Living Room Drop-Ceiling Bridge + End Walls */}
      <mesh position={[-6.32, 2.5, 6.15]}>
        <boxGeometry args={[4.76, 5.0, 0.24]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[-3.95, 4.35, 8.15]}>
        <boxGeometry args={[0.24, 1.38, 4.25]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[-6.35, 3.7, 8.12]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.85, 4.05]} />
        <meshStandardMaterial color="#EFE7D9" roughness={0.9} />
      </mesh>
      <mesh position={[-11.2, 2.5, 10.1]}>
        <boxGeometry args={[14.5, 5.0, 0.24]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[GALLERY_AXIS_X, 2.5, endWallZ]} receiveShadow={!lowPower}>
        <boxGeometry args={[9.8, 5.0, 0.26]} />
        <meshStandardMaterial
          map={museumPlaster.map}
          bumpMap={museumPlaster.bumpMap}
          bumpScale={0.0015}
          color="#E1E3E6"
          roughness={0.85}
        />
      </mesh>
      <mesh position={[GALLERY_AXIS_X, 0.03, endWallZ + 0.14]}>
        <boxGeometry args={[9.6, 0.06, 0.02]} />
        <meshStandardMaterial color="#232528" roughness={0.5} />
      </mesh>

      {/* ARCHITECTURAL MUSEUM COFFERED TRAY CEILING WITH RECESSED GOLDEN COVE LIGHTING */}
      {/* Left & Right Warm Plaster Ceiling Soffits (clean architectural union with white exhibition walls) */}
      <mesh position={[-16.66, 4.2, hallCenterZ]}>
        <boxGeometry args={[3.3, 0.24, hallLengthZ]} />
        <meshStandardMaterial color="#ECE8E0" roughness={0.86} />
      </mesh>
      <mesh position={[-10.34, 4.2, hallCenterZ]}>
        <boxGeometry args={[3.3, 0.24, hallLengthZ]} />
        <meshStandardMaterial color="#ECE8E0" roughness={0.86} />
      </mesh>

      {/* Raised Central Golden Coffer Tray Vault */}
      <mesh position={[GALLERY_AXIS_X, 4.62, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, hallLengthZ]} />
        <meshStandardMaterial color="#F3EFE6" roughness={0.84} />
      </mesh>
      <mesh position={[GALLERY_AXIS_X - 1.52, 4.35, hallCenterZ]}>
        <boxGeometry args={[0.1, 0.56, hallLengthZ]} />
        <meshStandardMaterial color="#DFD9CE" roughness={0.86} />
      </mesh>
      <mesh position={[GALLERY_AXIS_X + 1.52, 4.35, hallCenterZ]}>
        <boxGeometry args={[0.1, 0.56, hallLengthZ]} />
        <meshStandardMaterial color="#DFD9CE" roughness={0.86} />
      </mesh>

      {/* Concealed Brushed-Brass Golden Cove Ledges & Warm Glowing LED Strips Along Tray Perimeter */}
      {[-1.44, 1.44].map((cx, i) => (
        <group key={`gold-cove-${i}`} position={[GALLERY_AXIS_X + cx, 4.24, carpetCenterZ]}>
          <mesh>
            <boxGeometry args={[0.12, 0.04, carpetLenZ + 1.2]} />
            <meshStandardMaterial color="#CFA856" metalness={0.78} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.075, carpetLenZ + 1.1]} />
            <meshBasicMaterial color={HDR_GOLD_LED_COLOR} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[GALLERY_AXIS_X, 4.59, carpetCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.8, carpetLenZ + 1.2]} />
        <meshBasicMaterial
          color="#FFE39E"
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <pointLight
        position={[GALLERY_AXIS_X, 3.9, activeGoldZ]}
        color="#FFD278"
        intensity={inGalleryStage ? 5.6 : 0}
        distance={26}
        decay={1.4}
      />
      <pointLight
        position={[GALLERY_AXIS_X, 3.9, activeGoldZ - 9.0]}
        color="#FFD278"
        intensity={inGalleryStage ? 4.8 : 0}
        distance={26}
        decay={1.4}
      />

      {/* Flush Ceiling-Mounted Plaster Soffit Track Rails at y=4.06m */}
      <mesh position={[-15.65, 4.06, hallCenterZ]}>
        <boxGeometry args={[0.065, 0.035, hallLengthZ - 1.6]} />
        <meshStandardMaterial color="#CFCBC2" metalness={0.45} roughness={0.32} />
      </mesh>
      <mesh position={[-11.35, 4.06, hallCenterZ]}>
        <boxGeometry args={[0.065, 0.035, hallLengthZ - 1.6]} />
        <meshStandardMaterial color="#CFCBC2" metalness={0.45} roughness={0.32} />
      </mesh>

      <GoldenCenterPendant zPos={4.2} lensHaloTex={lensHaloTex} />
      {trussZPositions.map((tz, i) => (
        <React.Fragment key={`truss-${i}`}>
          <GalleryCeilingTransverseRib zPos={tz} />
          <GoldenCenterPendant zPos={tz} lensHaloTex={lensHaloTex} />
          <GalleryTrackSpotPair zPos={tz} lensHaloTex={lensHaloTex} airShaftTex={airShaftTex} />
        </React.Fragment>
      ))}

      {/* Cross-Corridor Flush Soffit Track Bar Illuminating North Center Wall */}
      <group position={[GALLERY_AXIS_X, 3.92, endWallZ + 2.4]}>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[3.4, 0.035, 0.065]} />
          <meshStandardMaterial color="#CFCBC2" metalness={0.45} roughness={0.32} />
        </mesh>
        {[-0.95, 0, 0.95].map((dx, idx) => (
          <TrackSpotHead
            key={`n-${idx}`}
            position={[dx, 0, 0]}
            aimRotation={[-0.62, 0, 0]}
            lensHaloTex={lensHaloTex}
            airShaftTex={airShaftTex}
            stemHeight={0.14}
          />
        ))}
      </group>

      {/* REAL WORKING GALLERY TRACK SPOTLIGHT TARGETING ACTIVE CANVAS (PRE-WARMED AT BOOT) */}
      <ActiveMuseumSpotlight
        collections={collections}
        activeIdx={clampedActiveIdx}
        endWallZ={endWallZ}
        enabled={inGalleryStage}
      />

      {/* WINDOWED GALLERY PAINTINGS & LIGHT CONES ALONG U-LOOP CORRIDOR */}
      {showArtworks && collections.map((collection, colIdx) => {
        const art = collection.artworks[0];
        if (!art) return null;
        const artZ = art.position[2];
        const isFinalNorthBay = colIdx === northIndex;
        const isVisible = isOverview
          ? artZ >= -24 || isFinalNorthBay
          : Math.abs(artZ - focusZ) <= 24 || isFinalNorthBay;

        if (!isVisible) return null;

        const isWestBay = art.rotationY > 0.1;
        const bayX = isFinalNorthBay ? GALLERY_AXIS_X : isWestBay ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X;
        const bayZ = isFinalNorthBay ? endWallZ + 0.14 : artZ;
        const bayRotY = art.rotationY;

        return (
          <group key={collection.key} name={`gallery-chamber-${colIdx}`}>
            <group position={[bayX, 0, bayZ]} rotation={[0, bayRotY, 0]}>
              <mesh position={[0, 2.94, 0.006]}>
                <planeGeometry args={[4.2, 2.9]} />
                <meshBasicMaterial
                  map={beamTex}
                  transparent
                  opacity={0.3}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>

              {/* Architectural Champagne-Brass & Plaster Bay Pilasters Framing the Exhibition Alcove */}
              {[-2.44, 2.44].map((px, pIdx) => (
                <group key={`pilaster-${pIdx}`} position={[px, 2.07, 0.014]}>
                  <mesh receiveShadow={!lowPower}>
                    <boxGeometry args={[0.1, 4.02, 0.028]} />
                    <meshStandardMaterial color="#EAE5DB" roughness={0.82} />
                  </mesh>
                  <mesh position={[0, 0, 0.015]}>
                    <boxGeometry args={[0.016, 4.0, 0.008]} />
                    <meshStandardMaterial
                      color="#C8A658"
                      metalness={0.82}
                      roughness={0.24}
                      envMapIntensity={1.15}
                    />
                  </mesh>
                </group>
              ))}

              <GalleryWallSideFurnishing
                woodMap={woodTextures.map}
                fabricWeave={fabricWeave}
                rugWeave={rugWeave}
                pillowGeo={pillowGeo}
                lowPower={lowPower}
              />
            </group>

            {collection.artworks.map((art) => (
              <group key={art.key} position={art.position} rotation={[0, art.rotationY, 0]}>
                <CanvasFrame3D
                  artworkUrl={art.imageUrl}
                  fallbackUrl={art.fallbackUrl}
                  cropRect={art.cropRect}
                  widthMeters={
                    isFinalNorthBay
                      ? art.sizeMeters[0] > art.sizeMeters[1]
                        ? 2.68
                        : 2.15
                      : art.sizeMeters[0]
                  }
                  heightMeters={isFinalNorthBay ? 2.45 : art.sizeMeters[1]}
                  depthMeters={0.056}
                  preserveAspect
                  framed={false}
                  castShadow={false}
                />
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}
