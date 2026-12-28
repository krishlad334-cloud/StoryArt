'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FramedCanvas3D } from './FramedCanvas3D';
import type { ShowcaseArtwork } from './types';

interface CanvasProductShowcaseProps {
  artworks: ShowcaseArtwork[];
  progressRef: React.MutableRefObject<number>;
  lowPower?: boolean;
}

const WALL_CENTER_X = -0.3;
const WALL_CENTER_Y = 1.92;
const WALL_SURFACE_Z = 0.125;

// Scroll sub-windows within Scene 2 (overall progress 0.19 -> 0.57)
const SLOTS: Array<[number, number, number, number]> = [
  // [enterStart, settledStart, settledEnd, exitEnd]
  [0.18, 0.23, 0.30, 0.34],
  [0.31, 0.35, 0.43, 0.47],
  [0.44, 0.48, 0.56, 0.62],
];

function smoothStepRange(val: number, min: number, max: number): number {
  if (val <= min) return 0;
  if (val >= max) return 1;
  const x = (val - min) / (max - min);
  return x * x * (3 - 2 * x);
}

/**
 * Scene 2: Animates curated 3D canvas artworks sequentially into the living room feature wall.
 * Each frame arrives slightly forward in 3D space before gliding seamlessly flush onto the wall.
 */
export function CanvasProductShowcase({
  artworks,
  progressRef,
  lowPower = false,
}: CanvasProductShowcaseProps) {
  const itemRefs = useRef<Array<THREE.Group | null>>([]);
  const spotlightRef = useRef<THREE.PointLight | null>(null);

  useFrame(({ clock }) => {
    const p = progressRef.current;

    if (spotlightRef.current) {
      const showcasePresence =
        smoothStepRange(p, 0.16, 0.24) * (1 - smoothStepRange(p, 0.57, 0.64));
      spotlightRef.current.intensity = showcasePresence * 2.4;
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

      // Subtle breathing micro-motion only while mounted flush in focus
      const settledWeight = enterT * (1 - exitT);
      const idleFloat = Math.sin(clock.getElapsedTime() * 1.1 + idx) * 0.008 * settledWeight;

      // Non-slider 3D entrance: forward in Z -> settles flush on wall -> drifts gracefully aside
      const zOffset = (1 - enterT) * 0.82 + exitT * 0.42;
      const xOffset = (1 - enterT) * 0.45 - exitT * 1.45;
      const yOffset = (1 - enterT) * 0.22 + exitT * 0.26 + idleFloat;
      const rotY = (1 - enterT) * -0.22 + exitT * 0.28;
      const rotX = (1 - enterT) * 0.06;
      const scaleVal = THREE.MathUtils.clamp(
        (0.76 + 0.24 * enterT) * (1 - exitT * 0.35),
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
      {/* Architectural Picture Rail Bar mounted gracefully above showcase slot */}
      <mesh position={[WALL_CENTER_X, 3.08, WALL_SURFACE_Z + 0.04]} castShadow={!lowPower}>
        <boxGeometry args={[1.6, 0.035, 0.08]} />
        <meshStandardMaterial color="#B89B66" metalness={0.72} roughness={0.3} />
      </mesh>
      <pointLight
        ref={spotlightRef}
        position={[WALL_CENTER_X, 2.95, 0.65]}
        color="#FFF2DC"
        intensity={0}
        distance={5.5}
        decay={1.8}
      />

      {artworks.slice(0, 3).map((artwork, idx) => (
        <group
          key={artwork.key}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          visible={false}
          position={[WALL_CENTER_X, WALL_CENTER_Y, WALL_SURFACE_Z]}
        >
          <FramedCanvas3D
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
