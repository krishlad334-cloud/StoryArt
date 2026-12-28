'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasFrame3D } from './CanvasFrame3D';
import type { ShowcaseArtwork } from './types';

interface CanvasProductShowcaseProps {
  artworks: ShowcaseArtwork[];
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

const WALL_CENTER_X = 0.72;
const WALL_CENTER_Y = 2.04;
const WALL_SURFACE_Z = 0.028;

// Scroll sub-windows within Scene 2 (overall progress 0.18 -> 0.56)
const SLOTS: Array<[number, number, number, number]> = [
  // [enterStart, settledStart, settledEnd, exitEnd]
  [0.18, 0.23, 0.30, 0.34],
  [0.31, 0.35, 0.43, 0.47],
  [0.44, 0.48, 0.55, 0.61],
];

function smoothStepRange(val: number, min: number, max: number): number {
  if (val <= min) return 0;
  if (val >= max) return 1;
  const x = (val - min) / (max - min);
  return x * x * (3 - 2 * x);
}

/**
 * Scene 2: Animates real 3D canvas artworks sequentially into the living room central
 * wall above the sectional sofa—entering forward in 3D space, rotating into alignment,
 * and settling flush onto the plaster wall under museum ceiling spotlights.
 */
export function CanvasProductShowcase({
  artworks,
  progressRef,
  lowPower = false,
}: CanvasProductShowcaseProps) {
  const itemRefs = useRef<Array<THREE.Group | null>>([]);
  const spotlightRef = useRef<THREE.PointLight | null>(null);
  const haloMeshRef = useRef<THREE.Mesh | null>(null);

  useFrame(({ clock }) => {
    const p = progressRef.current;

    const showcasePresence =
      smoothStepRange(p, 0.17, 0.24) * (1 - smoothStepRange(p, 0.55, 0.62));

    if (spotlightRef.current) {
      spotlightRef.current.intensity = showcasePresence * 2.5;
    }
    if (haloMeshRef.current) {
      haloMeshRef.current.visible = showcasePresence > 0.03;
    }

    artworks.forEach((_, idx) => {
      const group = itemRefs.current[idx];
      if (!group) return;

      const [enterStart, settledStart, settledEnd, exitEnd] = SLOTS[idx] || SLOTS[0];
      const isLast = idx === artworks.length - 1;

      if (p < enterStart - 0.015 || (!isLast && p > exitEnd + 0.02)) {
        group.visible = false;
        return;
      }

      group.visible = true;

      const enterT = smoothStepRange(p, enterStart, settledStart);
      const exitT = isLast ? 0 : smoothStepRange(p, settledEnd, exitEnd);

      const settledWeight = enterT * (1 - exitT);
      const idleFloat = Math.sin(clock.getElapsedTime() * 1.1 + idx) * 0.006 * settledWeight;

      // 3D physical installation: moves forward in depth, pivots slightly into perspective, settles on wall
      const zOffset = (1 - enterT) * 0.9 + exitT * 0.48;
      const xOffset = (1 - enterT) * 0.48 - exitT * 1.35;
      const yOffset = (1 - enterT) * 0.2 + exitT * 0.25 + idleFloat;
      const rotY = (1 - enterT) * -0.24 + exitT * 0.26;
      const rotX = (1 - enterT) * 0.05;
      const scaleVal = THREE.MathUtils.clamp(
        (0.76 + 0.24 * enterT) * (1 - exitT * 0.32),
        0.01,
        1
      );

      group.position.set(
        WALL_CENTER_X + xOffset,
        WALL_CENTER_Y + yOffset,
        WALL_SURFACE_Z + zOffset
      );
      group.rotation.set(rotX, rotY, 0);
      group.scale.setScalar(scaleVal);
    });
  });

  return (
    <group name="canvas-product-showcase">
      <pointLight
        ref={spotlightRef}
        position={[WALL_CENTER_X, 3.1, 0.72]}
        color="#FFF2DC"
        intensity={0}
        distance={5.8}
        decay={1.8}
      />

      {/* Subtle warm top spotlight cone glow visible only during Scene 2 installation */}
      <mesh ref={haloMeshRef} position={[WALL_CENTER_X, 3.02, 0.02]} visible={false}>
        <planeGeometry args={[2.8, 1.3]} />
        <meshBasicMaterial color="#FFF6E2" transparent opacity={0.1} depthWrite={false} />
      </mesh>

      {artworks.slice(0, 3).map((artwork, idx) => (
        <group
          key={artwork.key}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          visible={false}
        >
          <CanvasFrame3D
            artworkUrl={artwork.imageUrl}
            fallbackUrl={artwork.fallbackUrl}
            widthMeters={artwork.dimensionsMeters[0]}
            heightMeters={artwork.dimensionsMeters[1]}
            frameTone={artwork.frameTone}
            castShadow={!lowPower}
          />
        </group>
      ))}
    </group>
  );
}
