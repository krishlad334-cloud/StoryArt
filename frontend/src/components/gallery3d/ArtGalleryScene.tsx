'use client';

import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import {
  getBotanicalLeafTextures,
  getCoveGlowTexture,
  getGalleryMarbleTextures,
  getGallerySpotlightBeamTexture,
  getOutdoorFoliageTexture,
  getPlasterWallTextures,
  getRugWeaveTextures,
  getSheerCurtainTexture,
  getSoftSunPoolTexture,
  getWoodPlankTextures,
} from './proceduralTextures';
import {
  GALLERY_AXIS_X,
  GALLERY_CHAMBER_STEP_Z,
  GALLERY_FIRST_CHAMBER_Z,
} from './scrollProgressMath';
import type { GalleryCollectionSection, GalleryVignetteStyle } from './types';

interface ArtGallerySceneProps {
  collections?: GalleryCollectionSection[];
  activeCollectionIndex?: number;
  inGalleryStage?: boolean;
  progressRef?: React.MutableRefObject<number>;
  lowPower?: boolean;
}

const GALLERY_TREE_STEMS = [
  [new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(-0.08, 1.1, 0.04), new THREE.Vector3(-0.22, 1.75, 0.06)],
  [new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(0.08, 1.15, -0.04), new THREE.Vector3(0.24, 1.85, -0.07)],
  [new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(0.02, 1.25, 0.02), new THREE.Vector3(-0.04, 2.08, 0.05)],
];

const GALLERY_TREE_LEAVES: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number }> = [
  { pos: [-0.2, 1.55, 0.08], rot: [0.6, 0.3, 0.5], s: 0.24 },
  { pos: [-0.28, 1.78, 0.05], rot: [0.3, -0.5, 0.6], s: 0.25 },
  { pos: [0.22, 1.62, -0.06], rot: [-0.5, 0.4, -0.5], s: 0.24 },
  { pos: [0.28, 1.86, -0.08], rot: [0.4, -0.3, -0.4], s: 0.23 },
  { pos: [0.02, 1.85, 0.12], rot: [0.8, 0.2, 0.1], s: 0.25 },
  { pos: [-0.04, 2.08, 0.05], rot: [0.4, 0.5, -0.1], s: 0.24 },
  { pos: [0.06, 1.72, -0.12], rot: [-0.6, -0.4, 0.2], s: 0.22 },
  { pos: [-0.14, 1.92, -0.04], rot: [-0.3, 0.8, 0.3], s: 0.22 },
];

function GalleryPedestalSculpture({
  position,
  lowPower,
  withLamp = false,
}: {
  position: [number, number, number];
  lowPower: boolean;
  withLamp?: boolean;
}) {
  const vesselGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.18, 0.16),
      new THREE.Vector2(0.2, 0.34),
      new THREE.Vector2(0.13, 0.48),
      new THREE.Vector2(0.075, 0.56),
      new THREE.Vector2(0.1, 0.62),
      new THREE.Vector2(0.08, 0.62),
    ];
    const geo = new THREE.LatheGeometry(pts, 24);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => vesselGeo.dispose(), [vesselGeo]);

  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]} receiveShadow={!lowPower} castShadow={!lowPower}>
        <boxGeometry args={[0.52, 1.0, 0.52]} />
        <meshStandardMaterial color="#E6DDD0" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.58, 0.06, 0.58]} />
        <meshStandardMaterial color="#C8BCAA" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.015, 0]}>
        <boxGeometry args={[0.55, 0.03, 0.55]} />
        <meshStandardMaterial color="#B59862" metalness={0.78} roughness={0.28} />
      </mesh>

      {withLamp ? (
        <group position={[0, 1.03, 0]}>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.085, 0.105, 0.14, 18]} />
            <meshStandardMaterial color="#B59862" metalness={0.8} roughness={0.26} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshStandardMaterial
              color="#FFF5E1"
              emissive="#FFDFA8"
              emissiveIntensity={0.9}
              roughness={0.5}
            />
          </mesh>
        </group>
      ) : (
        <mesh geometry={vesselGeo} position={[0, 1.03, 0]} castShadow={!lowPower}>
          <meshStandardMaterial color="#A89680" roughness={0.5} metalness={0.12} />
        </mesh>
      )}
    </group>
  );
}

function GalleryOlivePlanter({
  position,
  lowPower,
}: {
  position: [number, number, number];
  lowPower: boolean;
}) {
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);
  const planterGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.17, 0),
      new THREE.Vector2(0.22, 0.22),
      new THREE.Vector2(0.23, 0.45),
      new THREE.Vector2(0.19, 0.45),
    ];
    const g = new THREE.LatheGeometry(pts, 20);
    g.computeVertexNormals();
    return g;
  }, []);
  const stemGeos = useMemo(
    () =>
      GALLERY_TREE_STEMS.map((pts) => {
        const c = new THREE.CatmullRomCurve3(pts);
        return new THREE.TubeGeometry(c, 10, 0.015, 6, false);
      }),
    []
  );

  useEffect(
    () => () => {
      planterGeo.dispose();
      stemGeos.forEach((g) => g.dispose());
    },
    [planterGeo, stemGeos]
  );

  return (
    <group position={position}>
      <mesh geometry={planterGeo} castShadow={!lowPower} receiveShadow={!lowPower}>
        <meshStandardMaterial color="#DED3C2" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.19, 16]} />
        <meshStandardMaterial color="#3A2E24" roughness={0.95} />
      </mesh>
      {stemGeos.map((g, i) => (
        <mesh key={i} geometry={g} castShadow={!lowPower}>
          <meshStandardMaterial color="#554233" roughness={0.88} />
        </mesh>
      ))}
      {GALLERY_TREE_LEAVES.map((l, i) => (
        <mesh
          key={i}
          position={l.pos}
          rotation={l.rot}
          scale={[l.s, l.s * 1.45, l.s]}
          castShadow={!lowPower}
        >
          <planeGeometry args={[1, 1]} />
          <meshStandardMaterial
            map={leafTextures.map}
            alphaMap={leafTextures.alphaMap}
            transparent
            alphaTest={0.35}
            roughness={0.68}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Quilted floor mattress platform vignette inspired directly by architectural luxury showrooms:
 * low kiln-dried oak base, thick quilted upholstery floor mattress, upholstered lower headboard,
 * stacked euros & lumbar pillows, draped waffle throw, and warm side-table dome lamp.
 */
function GalleryFloorMattressVignette({
  rugWeave,
  woodMap,
  accentTone = '#CBB8A0',
  lowPower,
}: {
  rugWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  woodMap: THREE.CanvasTexture;
  accentTone?: string;
  lowPower: boolean;
}) {
  return (
    <group position={[0, 0, 1.32]}>
      <RoundedBox args={[3.4, 0.018, 2.5]} radius={0.008} smoothness={2} position={[0, 0.009, 0.1]}>
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.015}
          color="#E7DEC9"
          roughness={0.96}
        />
      </RoundedBox>

      <RoundedBox
        args={[2.16, 0.075, 1.95]}
        radius={0.018}
        smoothness={2}
        position={[0, 0.056, -0.02]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial map={woodMap} color="#6D4F37" roughness={0.62} />
      </RoundedBox>

      <RoundedBox
        args={[2.02, 0.22, 1.84]}
        radius={0.045}
        smoothness={3}
        position={[0, 0.205, -0.02]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial color="#F3ECE0" roughness={0.92} />
      </RoundedBox>
      <RoundedBox
        args={[2.04, 0.055, 1.86]}
        radius={0.025}
        smoothness={2}
        position={[0, 0.315, -0.02]}
      >
        <meshStandardMaterial color="#FBF7EE" roughness={0.94} />
      </RoundedBox>

      <RoundedBox
        args={[2.06, 0.065, 1.08]}
        radius={0.03}
        smoothness={2}
        position={[0, 0.34, 0.38]}
      >
        <meshStandardMaterial color={accentTone} roughness={0.93} />
      </RoundedBox>

      <RoundedBox
        args={[2.18, 0.72, 0.11]}
        radius={0.035}
        smoothness={3}
        position={[0, 0.5, -0.96]}
      >
        <meshStandardMaterial color="#DED3C1" roughness={0.9} />
      </RoundedBox>

      {[-0.5, 0.5].map((px, idx) => (
        <group key={idx} position={[px, 0.49, -0.78]}>
          <RoundedBox args={[0.72, 0.42, 0.14]} radius={0.045} smoothness={2} rotation={[-0.18, 0, 0]}>
            <meshStandardMaterial color="#EAE0CF" roughness={0.92} />
          </RoundedBox>
          <RoundedBox
            args={[0.56, 0.26, 0.11]}
            radius={0.04}
            smoothness={2}
            position={[0, -0.05, 0.14]}
            rotation={[-0.24, 0, 0]}
          >
            <meshStandardMaterial color="#F6EFE4" roughness={0.9} />
          </RoundedBox>
        </group>
      ))}

      <group position={[-1.42, 0, -0.62]}>
        <mesh position={[0, 0.23, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.25, 0.25, 0.46, 20]} />
          <meshStandardMaterial map={woodMap} color="#7B5B40" roughness={0.58} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.075, 0.1, 0.18, 16]} />
          <meshStandardMaterial color="#DFD6C7" roughness={0.48} />
        </mesh>
        <mesh position={[0, 0.71, 0]}>
          <sphereGeometry args={[0.13, 12, 12]} />
          <meshStandardMaterial color="#F1D9D5" roughness={0.86} />
        </mesh>
      </group>

      <group position={[1.42, 0, -0.62]}>
        <mesh position={[0, 0.23, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.25, 0.25, 0.46, 20]} />
          <meshStandardMaterial map={woodMap} color="#7B5B40" roughness={0.58} />
        </mesh>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.2, 14]} />
          <meshStandardMaterial color="#E8DFCF" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.69, 0]}>
          <sphereGeometry args={[0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#BA985E" metalness={0.82} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.65, 0]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshBasicMaterial color="#FFE7B8" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Low Boucle Showroom Lounge + Carved Travertine Coffee Plinth.
 */
function GalleryBoucleDaybedVignette({
  rugWeave,
  woodMap,
  accentTone = '#D8CEBC',
  lowPower,
}: {
  rugWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  woodMap: THREE.CanvasTexture;
  accentTone?: string;
  lowPower: boolean;
}) {
  return (
    <group position={[0, 0, 1.38]}>
      <RoundedBox args={[3.45, 0.018, 2.35]} radius={0.008} smoothness={2} position={[0, 0.009, 0.1]}>
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.014}
          color="#E7DEC9"
          roughness={0.96}
        />
      </RoundedBox>

      <RoundedBox
        args={[2.45, 0.26, 0.92]}
        radius={0.07}
        smoothness={3}
        position={[0, 0.21, -0.35]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial color="#EFE8DB" roughness={0.94} />
      </RoundedBox>
      <RoundedBox
        args={[2.45, 0.44, 0.24]}
        radius={0.07}
        smoothness={3}
        position={[0, 0.46, -0.7]}
      >
        <meshStandardMaterial color="#EAE1D1" roughness={0.94} />
      </RoundedBox>
      {[-1.12, 1.12].map((ax, i) => (
        <RoundedBox
          key={i}
          args={[0.24, 0.38, 0.9]}
          radius={0.07}
          smoothness={3}
          position={[ax, 0.38, -0.35]}
        >
          <meshStandardMaterial color="#EAE1D1" roughness={0.94} />
        </RoundedBox>
      ))}
      <RoundedBox
        args={[0.42, 0.36, 0.14]}
        radius={0.04}
        smoothness={2}
        position={[-0.78, 0.48, -0.46]}
        rotation={[-0.22, 0.25, 0]}
      >
        <meshStandardMaterial color={accentTone} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.56, 0.08, 0.94]} radius={0.025} smoothness={2} position={[0.72, 0.35, -0.33]}>
        <meshStandardMaterial color="#D5C8B5" roughness={0.94} />
      </RoundedBox>

      <RoundedBox
        args={[1.15, 0.26, 0.62]}
        radius={0.02}
        smoothness={2}
        position={[0, 0.14, 0.56]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial color="#DFD3C0" roughness={0.72} />
      </RoundedBox>
      <mesh position={[-0.22, 0.33, 0.55]}>
        <cylinderGeometry args={[0.14, 0.1, 0.11, 20]} />
        <meshStandardMaterial color="#9E8B74" roughness={0.58} />
      </mesh>
      <mesh position={[0.24, 0.295, 0.56]}>
        <boxGeometry args={[0.28, 0.045, 0.22]} />
        <meshStandardMaterial map={woodMap} color="#F2EBE0" roughness={0.7} />
      </mesh>
    </group>
  );
}

/**
 * Carved Limestone / Solid Oak Showroom Bench flanked by Olive Planter & Alabaster Lamp Pedestal.
 */
function GalleryStoneBenchVignette({
  rugWeave,
  woodMap,
  lowPower,
}: {
  rugWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  woodMap: THREE.CanvasTexture;
  lowPower: boolean;
}) {
  return (
    <group position={[0, 0, 1.05]}>
      <RoundedBox args={[3.1, 0.018, 1.85]} radius={0.008} smoothness={2} position={[0, 0.009, 0]}>
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.014}
          color="#E7DEC9"
          roughness={0.96}
        />
      </RoundedBox>

      <RoundedBox
        args={[1.95, 0.11, 0.54]}
        radius={0.02}
        smoothness={2}
        position={[0, 0.42, 0]}
        castShadow={!lowPower}
      >
        <meshStandardMaterial map={woodMap} color="#DDD0BD" roughness={0.68} />
      </RoundedBox>
      {[-0.68, 0.68].map((lx, idx) => (
        <mesh key={idx} position={[lx, 0.19, 0]} castShadow={!lowPower}>
          <boxGeometry args={[0.26, 0.36, 0.44]} />
          <meshStandardMaterial color="#D4C7B3" roughness={0.72} />
        </mesh>
      ))}
      <RoundedBox args={[0.42, 0.07, 0.56]} radius={0.02} smoothness={2} position={[0.56, 0.49, 0]}>
        <meshStandardMaterial color="#EFE7DA" roughness={0.92} />
      </RoundedBox>

      <GalleryOlivePlanter position={[-1.42, 0, -0.25]} lowPower={lowPower} />
      <GalleryPedestalSculpture position={[1.45, 0, -0.28]} lowPower={lowPower} withLamp />
    </group>
  );
}

/**
 * Architectural Gallery Exhibition Chamber:
 * Recessed Venetian plaster canvas bay framed by fluted walnut piers, champagne brass reveal,
 * backlit LED cove crown wash, track rail spotlights, brass sconces, and walnut floor uplights.
 */
function LuxuryWallBay({
  pos,
  rotY,
  width,
  withSconces,
  vignetteStyle,
  accentTone,
  coveGlowTex,
  beamTex,
  woodMap,
  plasterBump,
  rugWeave,
  lowPower,
}: {
  pos: [number, number, number];
  rotY: number;
  width: number;
  withSconces: boolean;
  vignetteStyle: GalleryVignetteStyle;
  accentTone?: string;
  coveGlowTex: THREE.CanvasTexture;
  beamTex: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  rugWeave: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  lowPower: boolean;
}) {
  const bayHalfW = width * 0.5;
  const slatCount = 7;

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 2.25, 0.018]} receiveShadow={!lowPower}>
        <boxGeometry args={[width - 0.56, 3.95, 0.036]} />
        <meshStandardMaterial
          bumpMap={plasterBump}
          bumpScale={0.003}
          color="#EFE7D8"
          roughness={0.88}
        />
      </mesh>

      <mesh position={[0, 0.72, 0.044]}>
        <boxGeometry args={[width - 0.54, 0.042, 0.025]} />
        <meshStandardMaterial color="#DCD0BE" roughness={0.64} />
      </mesh>
      <mesh position={[0, 0.36, 0.038]}>
        <boxGeometry args={[width - 0.54, 0.72, 0.018]} />
        <meshStandardMaterial color="#E6DDD0" roughness={0.78} />
      </mesh>

      <mesh position={[0, 3.74, 0.04]}>
        <planeGeometry args={[width - 0.68, 0.92]} />
        <meshBasicMaterial map={coveGlowTex} transparent opacity={0.88} depthWrite={false} />
      </mesh>
      <mesh position={[0, 4.18, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width - 0.68, 0.08]} />
        <meshBasicMaterial color="#FFF4DC" />
      </mesh>

      <mesh position={[0, 2.48, 0.042]}>
        <planeGeometry args={[3.5, 3.15]} />
        <meshBasicMaterial map={beamTex} transparent opacity={0.62} depthWrite={false} />
      </mesh>

      <group position={[0, 4.22, 1.05]}>
        <mesh>
          <boxGeometry args={[2.9, 0.03, 0.04]} />
          <meshStandardMaterial color="#201E1D" metalness={0.55} roughness={0.35} />
        </mesh>
        {[-0.85, 0, 0.85].map((sx, idx) => (
          <group key={idx} position={[sx, -0.07, 0]}>
            <mesh rotation={[0.42, 0, 0]}>
              <cylinderGeometry args={[0.04, 0.046, 0.14, 14]} />
              <meshStandardMaterial color="#221E1B" metalness={0.55} roughness={0.32} />
            </mesh>
            <mesh position={[0, -0.06, -0.03]} rotation={[0.42, 0, 0]}>
              <circleGeometry args={[0.034, 12]} />
              <meshBasicMaterial color="#FFF3D2" />
            </mesh>
          </group>
        ))}
      </group>

      {[-bayHalfW + 0.18, bayHalfW - 0.18].map((px, sideIdx) => (
        <group key={sideIdx} position={[px, 2.15, 0.04]}>
          <mesh>
            <boxGeometry args={[0.46, 4.3, 0.065]} />
            <meshStandardMaterial map={woodMap} color="#5C402B" roughness={0.58} />
          </mesh>
          {Array.from({ length: slatCount }, (_, i) => (
            <mesh key={i} position={[-0.18 + i * 0.06, 0, 0.038]}>
              <boxGeometry args={[0.025, 4.26, 0.022]} />
              <meshStandardMaterial map={woodMap} color="#4A3220" roughness={0.52} />
            </mesh>
          ))}
          <mesh position={[sideIdx === 0 ? 0.24 : -0.24, 0, 0.02]}>
            <boxGeometry args={[0.016, 4.28, 0.04]} />
            <meshStandardMaterial color="#B99C6B" metalness={0.82} roughness={0.26} />
          </mesh>
          <mesh position={[0, -2.14, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.42, 0.11]} />
            <meshBasicMaterial color="#FFF0D0" />
          </mesh>
        </group>
      ))}

      {withSconces &&
        [-bayHalfW + 0.56, bayHalfW - 0.56].map((sx, sIdx) => (
          <group key={sIdx} position={[sx, 2.12, 0.08]}>
            <mesh>
              <cylinderGeometry args={[0.045, 0.045, 0.025, 14]} />
              <meshStandardMaterial color="#BA9D6A" metalness={0.84} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.14, 0.04]}>
              <cylinderGeometry args={[0.036, 0.036, 0.36, 14]} />
              <meshStandardMaterial
                color="#FFF4DF"
                emissive="#FFE1B2"
                emissiveIntensity={0.88}
                roughness={0.42}
              />
            </mesh>
          </group>
        ))}

      {vignetteStyle === 'mattress' ? (
        <GalleryFloorMattressVignette
          rugWeave={rugWeave}
          woodMap={woodMap}
          accentTone={accentTone}
          lowPower={lowPower}
        />
      ) : vignetteStyle === 'daybed' ? (
        <GalleryBoucleDaybedVignette
          rugWeave={rugWeave}
          woodMap={woodMap}
          accentTone={accentTone}
          lowPower={lowPower}
        />
      ) : (
        <GalleryStoneBenchVignette
          rugWeave={rugWeave}
          woodMap={woodMap}
          lowPower={lowPower}
        />
      )}
    </group>
  );
}

/**
 * Architectural Cross-Hall Partition Baffle Wall with Central Travertine Walkthrough Portal (`3.4m` wide)
 * separating neighboring gallery chambers so every single scroll sees ONLY ONE isolated canvas artwork.
 */
function ChamberPortalBaffle({
  zPos,
  plasterBump,
  lowPower,
}: {
  zPos: number;
  plasterBump: THREE.CanvasTexture;
  lowPower: boolean;
}) {
  return (
    <group position={[GALLERY_AXIS_X, 0, zPos]}>
      <mesh position={[-4.35, 2.2, 0]} receiveShadow={!lowPower}>
        <boxGeometry args={[5.3, 4.4, 0.24]} />
        <meshStandardMaterial
          bumpMap={plasterBump}
          bumpScale={0.002}
          color="#EAE1D2"
          roughness={0.88}
        />
      </mesh>
      <mesh position={[4.35, 2.2, 0]} receiveShadow={!lowPower}>
        <boxGeometry args={[5.3, 4.4, 0.24]} />
        <meshStandardMaterial
          bumpMap={plasterBump}
          bumpScale={0.002}
          color="#EAE1D2"
          roughness={0.88}
        />
      </mesh>
      <mesh position={[0, 3.92, 0]}>
        <boxGeometry args={[3.4, 0.96, 0.24]} />
        <meshStandardMaterial color="#E6DDD0" roughness={0.86} />
      </mesh>
      <mesh position={[-1.7, 1.74, 0]}>
        <boxGeometry args={[0.09, 3.48, 0.28]} />
        <meshStandardMaterial color="#EDE4D5" roughness={0.68} />
      </mesh>
      <mesh position={[1.7, 1.74, 0]}>
        <boxGeometry args={[0.09, 3.48, 0.28]} />
        <meshStandardMaterial color="#EDE4D5" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <boxGeometry args={[3.4, 0.01, 0.1]} />
        <meshStandardMaterial color="#B99C6B" metalness={0.78} roughness={0.28} />
      </mesh>
    </group>
  );
}

/**
 * 15-Chamber Architectural Luxury Art Showroom seamlessly entered through the Living Room Portal.
 * Baffle walls + alternating opposite windows guarantee only ONE canvas artwork appears per scroll stop,
 * enriched with overhead spotlights, coves, sconces, floor uplights, and quilted floor mattresses/benches.
 */
export function ArtGalleryScene({
  collections = [],
  activeCollectionIndex = 0,
  inGalleryStage = true,
  lowPower = false,
}: ArtGallerySceneProps) {
  const marbleFloor = useMemo(() => getGalleryMarbleTextures(8, 28), []);
  const galleryPlaster = useMemo(() => getPlasterWallTextures(6, 2), []);
  const woodTextures = useMemo(() => getWoodPlankTextures(2, 2), []);
  const rugWeave = useMemo(() => getRugWeaveTextures(10, 8), []);
  const sheerTex = useMemo(() => getSheerCurtainTexture(), []);
  const outdoorTex = useMemo(() => getOutdoorFoliageTexture(), []);
  const sunPoolTex = useMemo(() => getSoftSunPoolTexture(), []);
  const coveGlowTex = useMemo(() => getCoveGlowTexture(), []);
  const beamTex = useMemo(() => getGallerySpotlightBeamTexture(), []);

  const totalCount = Math.max(1, collections.length);
  const lastChamberZ = GALLERY_FIRST_CHAMBER_Z - (totalCount - 1) * GALLERY_CHAMBER_STEP_Z;
  const endWallZ = lastChamberZ - 4.9;
  const hallLengthZ = 10.2 - endWallZ;
  const hallCenterZ = (10.2 + endWallZ) * 0.5;

  const clampedActiveIdx = Math.max(0, Math.min(totalCount - 1, activeCollectionIndex));
  const activeChamberZ = GALLERY_FIRST_CHAMBER_Z - clampedActiveIdx * GALLERY_CHAMBER_STEP_Z;

  return (
    <group name="luxury-art-gallery">
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-12.25, 0.002, hallCenterZ]}
        receiveShadow={!lowPower}
      >
        <planeGeometry args={[16.5, hallLengthZ]} />
        <meshStandardMaterial
          map={marbleFloor.map}
          bumpMap={marbleFloor.bumpMap}
          bumpScale={0.003}
          roughnessMap={marbleFloor.roughnessMap}
          roughness={0.24}
          metalness={0.06}
          envMapIntensity={1.3}
        />
      </mesh>

      <mesh position={[-20.5, 2.2, hallCenterZ]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.24, 4.4, hallLengthZ]} />
        <meshStandardMaterial
          map={galleryPlaster.map}
          bumpMap={galleryPlaster.bumpMap}
          bumpScale={0.002}
          color="#EAE1D2"
          roughness={0.9}
        />
      </mesh>
      <mesh position={[-6.5, 2.2, (5.5 + endWallZ) * 0.5]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.24, 4.4, 5.5 - endWallZ]} />
        <meshStandardMaterial
          map={galleryPlaster.map}
          bumpMap={galleryPlaster.bumpMap}
          bumpScale={0.002}
          color="#EAE1D2"
          roughness={0.9}
        />
      </mesh>

      <mesh position={[-5.22, 2.2, 6.15]} receiveShadow={!lowPower}>
        <boxGeometry args={[2.56, 4.4, 0.24]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[-3.95, 4.08, 8.15]}>
        <boxGeometry args={[0.24, 0.66, 4.25]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[-12.25, 2.2, 10.1]} receiveShadow={!lowPower}>
        <boxGeometry args={[16.7, 4.4, 0.24]} />
        <meshStandardMaterial color="#EAE1D2" roughness={0.88} />
      </mesh>
      <mesh position={[GALLERY_AXIS_X, 2.2, endWallZ]} receiveShadow={!lowPower}>
        <boxGeometry args={[14.2, 4.4, 0.24]} />
        <meshStandardMaterial
          map={galleryPlaster.map}
          bumpMap={galleryPlaster.bumpMap}
          bumpScale={0.002}
          color="#EFE8DA"
          roughness={0.88}
        />
      </mesh>

      <mesh position={[-12.25, 4.38, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16.5, hallLengthZ]} />
        <meshStandardMaterial color="#EAE2D4" roughness={0.92} />
      </mesh>

      <ChamberPortalBaffle zPos={5.1} plasterBump={galleryPlaster.bumpMap} lowPower={lowPower} />
      <GalleryPedestalSculpture position={[-5.2, 0, 9.2]} lowPower={lowPower} withLamp />

      {collections.slice(0, Math.max(0, collections.length - 1)).map((_, idx) => {
        const chamberZ = GALLERY_FIRST_CHAMBER_Z - idx * GALLERY_CHAMBER_STEP_Z;
        return (
          <ChamberPortalBaffle
            key={`baffle-${idx}`}
            zPos={chamberZ - GALLERY_CHAMBER_STEP_Z * 0.5}
            plasterBump={galleryPlaster.bumpMap}
            lowPower={lowPower}
          />
        );
      })}

      <pointLight
        position={[-13.5, 3.65, activeChamberZ]}
        color="#FFF3DB"
        intensity={3.0}
        distance={13}
        decay={1.6}
      />
      <pointLight
        position={[-13.5, 3.6, 7.6]}
        color="#FFF4DF"
        intensity={2.2}
        distance={14}
        decay={1.65}
      />

      {collections.map((collection, colIdx) => {
        const isChamberVisible = inGalleryStage
          ? Math.abs(colIdx - clampedActiveIdx) <= 1 || colIdx === 0
          : colIdx <= 1;

        if (!isChamberVisible) {
          return null;
        }

        const chamberZ = GALLERY_FIRST_CHAMBER_Z - colIdx * GALLERY_CHAMBER_STEP_Z;
        const isFinalNorthBay = colIdx === totalCount - 1;
        const isWestBay = colIdx % 2 === 0;
        const bayX = isFinalNorthBay ? GALLERY_AXIS_X : isWestBay ? -20.38 : -6.62;
        const bayZ = isFinalNorthBay ? lastChamberZ - 4.78 : chamberZ;
        const bayRotY = isFinalNorthBay ? 0 : isWestBay ? Math.PI / 2 : -Math.PI / 2;
        const oppWindowX = isWestBay ? -6.62 : -20.38;
        const oppRotY = isWestBay ? -Math.PI / 2 : Math.PI / 2;

        return (
          <group key={collection.key} name={`gallery-chamber-${colIdx}`}>
            <group position={[GALLERY_AXIS_X, 4.34, chamberZ]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[4.4, 2.2]} />
                <meshBasicMaterial color="#FFF9EC" />
              </mesh>
              <mesh position={[0, 0.02, 0]}>
                <boxGeometry args={[4.68, 0.09, 2.48]} />
                <meshStandardMaterial color="#DFD5C5" roughness={0.86} />
              </mesh>
            </group>

            {!isFinalNorthBay && colIdx > 0 && (
              <group position={[oppWindowX, 2.18, chamberZ]} rotation={[0, oppRotY, 0]}>
                {[-1.55, 0, 1.55].map((wx) => (
                  <mesh key={wx} position={[wx, 0, 0]}>
                    <boxGeometry args={[0.06, 3.85, 0.08]} />
                    <meshStandardMaterial color="#1E201E" metalness={0.6} roughness={0.32} />
                  </mesh>
                ))}
                <mesh position={[0, 0, 0.05]}>
                  <planeGeometry args={[3.4, 3.8]} />
                  <meshStandardMaterial
                    map={sheerTex}
                    color="#F7F1E6"
                    emissive="#FFF2D6"
                    emissiveIntensity={0.22}
                    transparent
                    opacity={0.56}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
                <mesh position={[0, 0, -0.35]}>
                  <planeGeometry args={[5.4, 4.6]} />
                  <meshBasicMaterial map={outdoorTex} />
                </mesh>
              </group>
            )}

            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[GALLERY_AXIS_X, 0.004, chamberZ]}>
              <planeGeometry args={[5.6, 4.4]} />
              <meshBasicMaterial map={sunPoolTex} transparent opacity={0.36} depthWrite={false} />
            </mesh>

            <LuxuryWallBay
              pos={[bayX, 0, bayZ]}
              rotY={bayRotY}
              width={isFinalNorthBay ? 7.6 : 5.4}
              withSconces
              vignetteStyle={collection.vignetteStyle || 'bench'}
              accentTone={collection.accentTone}
              coveGlowTex={coveGlowTex}
              beamTex={beamTex}
              woodMap={woodTextures.map}
              plasterBump={galleryPlaster.bumpMap}
              rugWeave={rugWeave}
              lowPower={lowPower}
            />

            {collection.artworks.map((art) => (
              <group key={art.key} position={art.position} rotation={[0, art.rotationY, 0]}>
                <CanvasFrame3D
                  artworkUrl={art.imageUrl}
                  fallbackUrl={art.fallbackUrl}
                  widthMeters={art.sizeMeters[0]}
                  heightMeters={art.sizeMeters[1]}
                  depthMeters={0.048}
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
