'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import {
  getCoveGlowTexture,
  getMarbleTextures,
  getPlasterWallTextures,
  getSoftHaloTexture,
  getWoodPlankTextures,
} from './proceduralTextures';
import { GALLERY_COLLECTION_SPOTS } from './showcaseCatalog';

interface ArtGallerySceneProps {
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

const BAY_PROGRESS_CENTERS = [0.66, 0.72, 0.77, 0.82, 0.87];

const COMPANION_WORKS = [
  {
    url: '/images/showcase/sunset-sailboat.jpg',
    fallback: '/images/canvas-art/coastal-horizon-canvas.jpg',
    pos: [-0.08, 1.96, -10.5] as [number, number, number],
    rotY: -Math.PI / 2,
  },
  {
    url: '/images/showcase/coastal-villa-sea.jpg',
    fallback: '/images/canvas-art/tuscan-triptych-canvas.jpg',
    pos: [-7.9, 1.96, -15.0] as [number, number, number],
    rotY: Math.PI / 2,
  },
  {
    url: '/images/showcase/golden-autumn-stag.jpg',
    fallback: '/images/canvas-art/ochre-forest-abstract-canvas.jpg',
    pos: [-0.08, 1.96, -19.5] as [number, number, number],
    rotY: -Math.PI / 2,
  },
  {
    url: '/images/showcase/crimson-maple-sunset.jpg',
    fallback: '/images/canvas-art/wildflower-meadow-canvas.jpg',
    pos: [-7.9, 1.96, -24.0] as [number, number, number],
    rotY: Math.PI / 2,
  },
];

/**
 * Scene 3: Architectural Modern Luxury Art Gallery Hallway (x: -8.0 to 0.0, z: -5.85 to -38.4),
 * seamlessly connected through the left corridor doorway of the living room.
 * Features Calacatta marble floor with oak inlays, ceiling skylights, track spotlights,
 * cream gallery walls, architectural viewing bench, and the 5 curated collections.
 */
export function ArtGalleryScene({ progressRef, lowPower = false }: ArtGallerySceneProps) {
  const marble = useMemo(() => getMarbleTextures(3, 8), []);
  const plaster = useMemo(() => getPlasterWallTextures(6, 2), []);
  const oakTrim = useMemo(() => getWoodPlankTextures(2, 6), []);
  const haloTexture = useMemo(() => getSoftHaloTexture(), []);
  const coveGlow = useMemo(() => getCoveGlowTexture(), []);
  const bayGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const movingLightRef = useRef<THREE.PointLight | null>(null);

  useFrame(() => {
    const p = progressRef.current;

    if (movingLightRef.current) {
      const zPos = THREE.MathUtils.lerp(-9.5, -31.5, THREE.MathUtils.clamp((p - 0.58) / 0.32, 0, 1));
      movingLightRef.current.position.set(-4.0, 3.85, zPos);
      movingLightRef.current.intensity = p > 0.55 ? 2.8 : 0.7;
    }

    GALLERY_COLLECTION_SPOTS.forEach((spot, idx) => {
      const group = bayGroupRefs.current[idx];
      if (!group) return;

      const targetCenter = BAY_PROGRESS_CENTERS[idx];
      const dist = Math.abs(p - targetCenter);
      const proximity = THREE.MathUtils.clamp(1 - dist / 0.14, 0, 1);
      const normalStep = proximity * 0.055;
      const dx = Math.sin(spot.rotationY) * normalStep;
      const dz = Math.cos(spot.rotationY) * normalStep;
      group.position.set(spot.position[0] + dx, spot.position[1], spot.position[2] + dz);
    });
  });

  return (
    <group name="luxury-art-gallery">
      {/* Honed Calacatta Champagne Marble Floor across Gallery Wing (centered x = -4.0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4.0, -0.001, -22.2]} receiveShadow={!lowPower}>
        <planeGeometry args={[9.2, 32.8]} />
        <meshStandardMaterial
          map={marble.map}
          bumpMap={marble.bumpMap}
          bumpScale={0.004}
          roughnessMap={marble.roughnessMap}
          color="#EFE8DB"
          roughness={0.28}
          metalness={0.08}
        />
      </mesh>

      {/* Warm Oak Border Inlays */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-7.45, 0.002, -22.2]}>
        <planeGeometry args={[0.24, 32.4]} />
        <meshStandardMaterial map={oakTrim.map} roughness={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.55, 0.002, -22.2]}>
        <planeGeometry args={[0.24, 32.4]} />
        <meshStandardMaterial map={oakTrim.map} roughness={0.5} />
      </mesh>

      {/* Gallery Ceiling & Recessed Daylight Skylight Bays */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-4.0, 4.85, -22.2]}>
        <planeGeometry args={[9.2, 32.8]} />
        <meshStandardMaterial color="#F7F2E8" roughness={0.95} />
      </mesh>
      {[-9.8, -16.5, -23.2, -29.8, -35.0].map((sz) => (
        <group key={sz} position={[-4.0, 4.82, sz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.6, 2.9]} />
            <meshBasicMaterial color="#FFFDF7" />
          </mesh>
          <mesh position={[-1.85, -0.06, 0]}>
            <boxGeometry args={[0.12, 0.14, 3.0]} />
            <meshStandardMaterial color="#E5DCCA" roughness={0.8} />
          </mesh>
          <mesh position={[1.85, -0.06, 0]}>
            <boxGeometry args={[0.12, 0.14, 3.0]} />
            <meshStandardMaterial color="#E5DCCA" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Entrance Bulkhead Separating Living Corridor (x: -5.2..-2.8) from Wide Gallery Wing */}
      <mesh position={[-6.7, 2.425, -5.85]} receiveShadow={!lowPower}>
        <boxGeometry args={[3.0, 4.85, 0.24]} />
        <meshStandardMaterial color="#EFE6D7" roughness={0.9} />
      </mesh>
      <mesh position={[-1.3, 2.425, -5.85]} receiveShadow={!lowPower}>
        <boxGeometry args={[3.0, 4.85, 0.24]} />
        <meshStandardMaterial color="#EFE6D7" roughness={0.9} />
      </mesh>
      <mesh position={[-4.0, 4.25, -5.85]}>
        <boxGeometry args={[2.5, 1.25, 0.24]} />
        <meshStandardMaterial color="#EFE6D7" roughness={0.9} />
      </mesh>

      {/* Left Gallery Wall (x = -8.0, warm museum cream plaster) */}
      <mesh position={[-8.1, 2.425, -22.2]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.2, 4.85, 32.8]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#F5EFE3"
          roughness={0.9}
        />
      </mesh>
      <mesh position={[-7.98, 4.15, -22.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[32.0, 1.1]} />
        <meshBasicMaterial map={coveGlow} transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Right Gallery Wall (x = 0.0, warm beige/cream museum plaster) */}
      <mesh position={[0.1, 2.425, -22.2]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.2, 4.85, 32.8]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.005}
          color="#EFE6D6"
          roughness={0.9}
        />
      </mesh>
      <mesh position={[-0.02, 4.15, -22.2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[32.0, 1.1]} />
        <meshBasicMaterial map={coveGlow} transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Architectural Dividing Gallery Piers */}
      {[-12.8, -21.8, -30.8].map((pz) => (
        <React.Fragment key={pz}>
          <mesh position={[-7.78, 2.425, pz]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.44, 4.85, 0.42]} />
            <meshStandardMaterial color="#EAE0CE" roughness={0.85} />
          </mesh>
          <mesh position={[-0.22, 2.425, pz]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.44, 4.85, 0.42]} />
            <meshStandardMaterial color="#EAE0CE" roughness={0.85} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Overhead Museum Spotlight Track Rails */}
      <mesh position={[-6.55, 4.72, -20.5]}>
        <boxGeometry args={[0.05, 0.05, 28.0]} />
        <meshStandardMaterial color="#1E2321" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[-1.45, 4.72, -20.5]}>
        <boxGeometry args={[0.05, 0.05, 28.0]} />
        <meshStandardMaterial color="#1E2321" roughness={0.45} metalness={0.5} />
      </mesh>

      <pointLight
        ref={movingLightRef}
        position={[-4.0, 3.85, -14.0]}
        color="#FFF3DF"
        intensity={1.6}
        distance={16}
        decay={1.4}
      />

      {/* Sculptural Travertine & Walnut Gallery Viewing Bench in Center Promenade */}
      <group position={[-4.0, 0, -17.4]}>
        <mesh position={[0, 0.42, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[0.8, 0.12, 2.5]} />
          <meshStandardMaterial map={marble.map} color="#ECE4D6" roughness={0.35} />
        </mesh>
        {[-0.88, 0.88].map((bz) => (
          <mesh key={bz} position={[0, 0.19, bz]} castShadow={!lowPower}>
            <boxGeometry args={[0.64, 0.36, 0.24]} />
            <meshStandardMaterial color="#3F2F21" roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Secondary Background Canvas Works Populating Opposite Gallery Bays */}
      {COMPANION_WORKS.map((item, idx) => (
        <group key={idx} position={item.pos} rotation={[0, item.rotY, 0]}>
          <CanvasFrame3D
            artworkUrl={item.url}
            fallbackUrl={item.fallback}
            widthMeters={2.35}
            heightMeters={1.3}
            frameTone="charcoal"
            castShadow={!lowPower}
          />
        </group>
      ))}

      {/* 5 Curated Featured Gallery Wall Exhibits */}
      {GALLERY_COLLECTION_SPOTS.map((spot, idx) => {
        const isLeft = spot.position[0] < -4.0;
        const fixtureX = isLeft ? -6.55 : -1.45;
        return (
          <group key={spot.key}>
            <group position={[fixtureX, 4.58, spot.position[2]]}>
              <mesh rotation={[0, 0, isLeft ? 0.55 : -0.55]}>
                <cylinderGeometry args={[0.055, 0.075, 0.22, 14]} />
                <meshStandardMaterial color="#232826" metalness={0.55} roughness={0.35} />
              </mesh>
              <mesh position={[isLeft ? -0.05 : 0.05, -0.09, 0]}>
                <sphereGeometry args={[0.038, 10, 10]} />
                <meshBasicMaterial color="#FFF7DF" />
              </mesh>
            </group>

            <mesh
              position={[
                spot.position[0] + Math.sin(spot.rotationY) * 0.008,
                spot.position[1] + 0.25,
                spot.position[2] + Math.cos(spot.rotationY) * 0.008,
              ]}
              rotation={[0, spot.rotationY, 0]}
            >
              <planeGeometry args={[3.8, 3.4]} />
              <meshBasicMaterial map={haloTexture} transparent opacity={0.58} depthWrite={false} />
            </mesh>

            <group
              ref={(el) => {
                bayGroupRefs.current[idx] = el;
              }}
              position={spot.position}
              rotation={[0, spot.rotationY, 0]}
            >
              <CanvasFrame3D
                artworkUrl={spot.imageUrl}
                fallbackUrl={spot.fallbackUrl}
                widthMeters={spot.sizeMeters[0]}
                heightMeters={spot.sizeMeters[1]}
                frameTone={spot.frameTone}
                castShadow={!lowPower}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}
