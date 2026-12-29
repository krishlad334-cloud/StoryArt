'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { MeshReflectorMaterial, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import {
  getCanvasWeaveTextures,
  getGallerySpotlightBeamTexture,
  getPlasterWallTextures,
  getPolishedConcreteTextures,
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
  const chamberZ = GALLERY_FIRST_CHAMBER_Z - safeIdx * GALLERY_CHAMBER_STEP_Z;
  const isFinal = safeIdx === totalCount - 1;
  const isWest = safeIdx % 2 === 0;

  const trackPos: [number, number, number] = isFinal
    ? [GALLERY_AXIS_X, 3.68, endWallZ + 2.4]
    : [isWest ? -15.65 : -11.35, 3.68, chamberZ];
  const artTarget: [number, number, number] = isFinal
    ? [GALLERY_AXIS_X, 2.08, endWallZ + 0.2]
    : [isWest ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X, 2.08, chamberZ];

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
        color="#FFF6E5"
        intensity={enabled ? 11 : 0}
        distance={14}
        angle={0.56}
        penumbra={0.92}
        decay={1.45}
      />
    </>
  );
}

/**
 * Exposed dark-steel structural ceiling truss bay enclosed cleanly inside West/East gallery walls.
 */
function SteelCeilingTrussBay({ zPos }: { zPos: number }) {
  return (
    <group position={[GALLERY_AXIS_X, 4.24, zPos]}>
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[9.24, 0.11, 0.15]} />
        <meshStandardMaterial color="#555A62" metalness={0.55} roughness={0.44} />
      </mesh>
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[9.24, 0.08, 0.11]} />
        <meshStandardMaterial color="#555A62" metalness={0.55} roughness={0.44} />
      </mesh>
      {[-3.6, -1.8, 0, 1.8, 3.6].map((sx) => (
        <mesh key={sx} position={[sx, 0.05, 0]}>
          <boxGeometry args={[0.065, 0.34, 0.065]} />
          <meshStandardMaterial color="#484C54" metalness={0.52} roughness={0.46} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Overhead Suspended Track Spotlights (suspended at y = 3.72m so fixtures + glowing optics
 * illuminate paintings cleanly from the exposed truss ceiling).
 */
function GalleryTrackSpotPair({ zPos }: { zPos: number }) {
  return (
    <group position={[GALLERY_AXIS_X, 3.72, zPos]}>
      {/* West Wall Aimed Track Gimbal Spotlights (x = -15.65 => local -2.15) */}
      {[-1.05, 0, 1.05].map((dz, idx) => (
        <group key={`w-${idx}`} position={[-2.15, 0, dz]}>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.52, 8]} />
            <meshStandardMaterial color="#AEB4BC" metalness={0.62} roughness={0.34} />
          </mesh>
          <group rotation={[0, 0, 0.62]}>
            <mesh>
              <cylinderGeometry args={[0.062, 0.072, 0.2, 14]} />
              <meshStandardMaterial color="#E6E9ED" metalness={0.32} roughness={0.28} />
            </mesh>
            <mesh position={[0, -0.102, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.056, 14]} />
              <meshBasicMaterial color="#FFF7E0" />
            </mesh>
          </group>
        </group>
      ))}

      {/* East Wall Aimed Track Gimbal Spotlights (x = -11.35 => local +2.15) */}
      {[-1.05, 0, 1.05].map((dz, idx) => (
        <group key={`e-${idx}`} position={[2.15, 0, dz]}>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.52, 8]} />
            <meshStandardMaterial color="#AEB4BC" metalness={0.62} roughness={0.34} />
          </mesh>
          <group rotation={[0, 0, -0.62]}>
            <mesh>
              <cylinderGeometry args={[0.062, 0.072, 0.2, 14]} />
              <meshStandardMaterial color="#E6E9ED" metalness={0.32} roughness={0.28} />
            </mesh>
            <mesh position={[0, -0.102, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.056, 14]} />
              <meshBasicMaterial color="#FFF7E0" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/**
 * Tailored Luxury Showroom Wall-Side Furniture (Sculpted Multi-Cushion Boucle Museum Sofa
 * & Quilted Floor Mattress Daybeds with Diamond-Pinched Pillows & Draped Throws).
 */
function GalleryWallSideFurnishing({
  style,
  accentTone = '#D8CEBC',
  woodMap,
  fabricWeave,
  pillowGeo,
  lowPower,
}: {
  style: GalleryVignetteStyle;
  accentTone?: string;
  woodMap: THREE.CanvasTexture;
  fabricWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  pillowGeo: THREE.BufferGeometry;
  lowPower: boolean;
}) {
  if (style === 'mattress') {
    return (
      <group position={[0, 0, 0.58]}>
        {/* Kiln-Dried Timber Platform Base */}
        <RoundedBox args={[2.16, 0.07, 1.06]} radius={0.015} smoothness={2} position={[0, 0.035, 0]}>
          <meshStandardMaterial map={woodMap} color="#58402C" roughness={0.58} />
        </RoundedBox>
        {/* Plush Double-Layer Quilted Linen Floor Mattress */}
        <RoundedBox
          args={[2.02, 0.19, 0.98]}
          radius={0.045}
          smoothness={3}
          position={[0, 0.165, 0]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial
            map={fabricWeave.map}
            bumpMap={fabricWeave.bumpMap}
            bumpScale={0.004}
            color="#F2ECE0"
            roughness={0.92}
          />
        </RoundedBox>
        <RoundedBox args={[2.0, 0.05, 0.62]} radius={0.025} smoothness={2} position={[0, 0.27, 0.15]}>
          <meshStandardMaterial color={accentTone} roughness={0.92} />
        </RoundedBox>
        {/* Sculpted Diamond-Pinched Headboard Pillows */}
        {[-0.5, 0.5].map((cx, idx) => (
          <mesh
            key={idx}
            geometry={pillowGeo}
            position={[cx, 0.39, -0.32]}
            rotation={[-0.22, idx === 0 ? 0.08 : -0.08, 0]}
            scale={[1.22, 0.9, 1.0]}
          >
            <meshStandardMaterial color="#EFE6D6" roughness={0.92} />
          </mesh>
        ))}
        {/* Sculpted Brass & Alabaster Floor Globe Lamp */}
        <group position={[1.32, 0, -0.18]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.24, 16]} />
            <meshStandardMaterial color="#B59862" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <sphereGeometry args={[0.14, 18, 18]} />
            <meshStandardMaterial color="#FFF6E2" emissive="#FFE3B3" emissiveIntensity={0.88} />
          </mesh>
        </group>
      </group>
    );
  }

  // Realistic Multi-Cushion Sculpted Boucle Showroom Sofa (replaces boxy bench completely)
  return (
    <group position={[0, 0, 0.56]}>
      {/* Warm Mitered Timber & Brass Frame Plinth */}
      <RoundedBox args={[2.32, 0.06, 0.88]} radius={0.015} smoothness={2} position={[0, 0.15, 0]}>
        <meshStandardMaterial map={woodMap} color="#5B422E" roughness={0.58} />
      </RoundedBox>
      {/* Brushed Bronze Tapered Architectural Legs */}
      {[-0.98, 0.98].map((lx) =>
        [-0.32, 0.32].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.06, lz]}>
            <cylinderGeometry args={[0.024, 0.018, 0.12, 12]} />
            <meshStandardMaterial color="#25272A" metalness={0.75} roughness={0.32} />
          </mesh>
        ))
      )}
      {/* Lower Deck Platform Rail */}
      <RoundedBox args={[2.24, 0.11, 0.84]} radius={0.03} smoothness={3} position={[0, 0.22, 0]}>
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
          args={[0.64, 0.145, 0.72]}
          radius={0.042}
          smoothness={3}
          position={[sx, 0.34, 0.04]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial
            map={fabricWeave.map}
            bumpMap={fabricWeave.bumpMap}
            bumpScale={0.005}
            color="#F3ECE0"
            roughness={0.93}
          />
        </RoundedBox>
      ))}
      {/* Sculpted Curved Backrest & Tapered Side Armrests */}
      <RoundedBox
        args={[2.32, 0.48, 0.21]}
        radius={0.075}
        smoothness={3}
        position={[0, 0.54, -0.34]}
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
          args={[0.2, 0.38, 0.86]}
          radius={0.075}
          smoothness={3}
          position={[ax, 0.45, -0.01]}
          castShadow={!lowPower}
        >
          <meshStandardMaterial color="#EAE1D1" roughness={0.93} />
        </RoundedBox>
      ))}
      {/* Layered Sculpted Pinched Throw Cushions (Natural Angles) */}
      <mesh
        geometry={pillowGeo}
        position={[-0.78, 0.56, -0.14]}
        rotation={[0.22, 0.36, 0.06]}
        scale={[0.98, 0.96, 1.0]}
      >
        <meshStandardMaterial color={accentTone} roughness={0.9} />
      </mesh>
      <mesh
        geometry={pillowGeo}
        position={[-0.46, 0.55, -0.18]}
        rotation={[0.24, 0.14, -0.04]}
        scale={[0.9, 0.88, 0.95]}
      >
        <meshStandardMaterial color="#F7F1E6" roughness={0.92} />
      </mesh>
      <mesh
        geometry={pillowGeo}
        position={[0.78, 0.56, -0.14]}
        rotation={[0.22, -0.34, -0.06]}
        scale={[0.96, 0.94, 0.98]}
      >
        <meshStandardMaterial color="#DFD2BE" roughness={0.92} />
      </mesh>
      {/* Draped Woven Blanket Cascade on Right Cushion */}
      <RoundedBox args={[0.42, 0.04, 0.72]} radius={0.018} smoothness={2} position={[0.42, 0.42, 0.06]}>
        <meshStandardMaterial color="#D5C8B5" roughness={0.95} />
      </RoundedBox>
      <RoundedBox
        args={[0.42, 0.24, 0.045]}
        radius={0.016}
        smoothness={2}
        position={[0.42, 0.3, 0.41]}
        rotation={[0.06, 0, 0]}
      >
        <meshStandardMaterial color="#D5C8B5" roughness={0.95} />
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
  lowPower = false,
}: ArtGallerySceneProps) {
  const concreteFloor = useMemo(() => getPolishedConcreteTextures(4, 24), []);
  const museumPlaster = useMemo(() => getPlasterWallTextures(8, 2), []);
  const woodTextures = useMemo(() => getWoodPlankTextures(2, 2), []);
  const fabricWeave = useMemo(() => getCanvasWeaveTextures('#EFE8DB', 8), []);
  const beamTex = useMemo(() => getGallerySpotlightBeamTexture(), []);
  const pillowGeo = useMemo(() => createGalleryPillowGeometry(0.46, 0.42, 0.16), []);

  useEffect(() => () => pillowGeo.dispose(), [pillowGeo]);

  const totalCount = Math.max(1, collections.length);
  const lastChamberZ = GALLERY_FIRST_CHAMBER_Z - (totalCount - 1) * GALLERY_CHAMBER_STEP_Z;
  const endWallZ = lastChamberZ - 4.55;
  const hallLengthZ = 10.2 - endWallZ;
  const hallCenterZ = (10.2 + endWallZ) * 0.5;

  const clampedActiveIdx = Math.max(0, Math.min(totalCount - 1, activeCollectionIndex));

  const trussZPositions = useMemo(() => {
    const list: number[] = [];
    for (let z = 6.4; z >= endWallZ + 1.5; z -= 6.4) {
      list.push(z);
    }
    return list;
  }, [endWallZ]);

  return (
    <group name="luxury-art-gallery">
      {/* BASE SATIN CONCRETE FLOOR SLAB (USED ON LITE TIER) */}
      {lowPower && (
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

      {/* REAL-TIME MIRRORED EPOXY CONCRETE REFLECTIONS (PRE-WARMED AT BOOT, ZERO MID-SCROLL STALL) */}
      {!lowPower && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-12.25, 0.002, hallCenterZ]}>
          <planeGeometry args={[16.5, hallLengthZ]} />
          <MeshReflectorMaterial
            resolution={384}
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

      {/* CRISP PURE MUSEUM WHITE EXHIBITION WALLS & DARK SHADOW-GAP SKIRTING */}
      <mesh position={[-18.3, 2.5, hallCenterZ]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.26, 5.0, hallLengthZ]} />
        <meshStandardMaterial
          map={museumPlaster.map}
          bumpMap={museumPlaster.bumpMap}
          bumpScale={0.0015}
          color="#F3F4F6"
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
          color="#F3F4F6"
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
          color="#F4F5F7"
          roughness={0.85}
        />
      </mesh>
      <mesh position={[GALLERY_AXIS_X, 0.03, endWallZ + 0.14]}>
        <boxGeometry args={[9.6, 0.06, 0.02]} />
        <meshStandardMaterial color="#232528" roughness={0.5} />
      </mesh>

      {/* EXPOSED STRUCTURAL STEEL CEILING DECK + TRUSSES + DUAL SPOTLIGHT TRACK RAILS AT y=3.78m */}
      <mesh position={[-12.25, 4.62, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16.5, hallLengthZ]} />
        <meshStandardMaterial color="#34383E" roughness={0.76} />
      </mesh>
      <mesh position={[GALLERY_AXIS_X, 4.24, hallCenterZ]}>
        <boxGeometry args={[0.24, 0.2, hallLengthZ - 1.2]} />
        <meshStandardMaterial color="#585D65" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[-15.65, 3.8, hallCenterZ]}>
        <boxGeometry args={[0.065, 0.045, hallLengthZ - 1.6]} />
        <meshStandardMaterial color="#E2E5E9" metalness={0.45} roughness={0.28} />
      </mesh>
      <mesh position={[-11.35, 3.8, hallCenterZ]}>
        <boxGeometry args={[0.065, 0.045, hallLengthZ - 1.6]} />
        <meshStandardMaterial color="#E2E5E9" metalness={0.45} roughness={0.28} />
      </mesh>

      {trussZPositions.map((tz, i) => (
        <React.Fragment key={`truss-${i}`}>
          <SteelCeilingTrussBay zPos={tz} />
          <GalleryTrackSpotPair zPos={tz} />
        </React.Fragment>
      ))}

      {/* REAL WORKING GALLERY TRACK SPOTLIGHT TARGETING ACTIVE CANVAS (PRE-WARMED AT BOOT) */}
      <ActiveMuseumSpotlight
        collections={collections}
        activeIdx={clampedActiveIdx}
        endWallZ={endWallZ}
        enabled={inGalleryStage}
      />

      {/* WINDOWED GALLERY PAINTINGS & LIGHT CONES ALONG CORRIDOR */}
      {collections.map((collection, colIdx) => {
        const isVisible = inGalleryStage
          ? Math.abs(colIdx - clampedActiveIdx) <= 3 ||
            colIdx === totalCount - 1 ||
            (clampedActiveIdx <= 1 && colIdx <= 4)
          : colIdx <= 3 || colIdx === totalCount - 1;

        if (!isVisible) return null;

        const chamberZ = GALLERY_FIRST_CHAMBER_Z - colIdx * GALLERY_CHAMBER_STEP_Z;
        const isFinalNorthBay = colIdx === totalCount - 1;
        const isWestBay = colIdx % 2 === 0;
        const bayX = isFinalNorthBay ? GALLERY_AXIS_X : isWestBay ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X;
        const bayZ = isFinalNorthBay ? endWallZ + 0.14 : chamberZ;
        const bayRotY = isFinalNorthBay ? 0 : isWestBay ? Math.PI / 2 : -Math.PI / 2;

        return (
          <group key={collection.key} name={`gallery-chamber-${colIdx}`}>
            <group position={[bayX, 0, bayZ]} rotation={[0, bayRotY, 0]}>
              <mesh position={[0, 2.75, 0.008]}>
                <planeGeometry args={[3.4, 2.9]} />
                <meshBasicMaterial map={beamTex} transparent opacity={0.28} depthWrite={false} />
              </mesh>

              {(colIdx % 3 === 0 || colIdx % 3 === 1 || colIdx === totalCount - 1) && (
                <GalleryWallSideFurnishing
                  style={
                    colIdx === totalCount - 1 || colIdx % 3 === 1
                      ? 'mattress'
                      : collection.vignetteStyle || 'daybed'
                  }
                  accentTone={collection.accentTone}
                  woodMap={woodTextures.map}
                  fabricWeave={fabricWeave}
                  pillowGeo={pillowGeo}
                  lowPower={lowPower}
                />
              )}
            </group>

            {collection.artworks.map((art) => (
              <group key={art.key} position={art.position} rotation={[0, art.rotationY, 0]}>
                <CanvasFrame3D
                  artworkUrl={art.imageUrl}
                  fallbackUrl={art.fallbackUrl}
                  widthMeters={isFinalNorthBay ? 2.15 : art.sizeMeters[0]}
                  heightMeters={isFinalNorthBay ? 3.2 : art.sizeMeters[1]}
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
