'use client';

import React, { useMemo } from 'react';
import {
  getCanvasWeaveTextures,
  getFlutedWoodTexture,
  getMarbleTextures,
} from './proceduralTextures';

interface SofaModelProps {
  lowPower?: boolean;
}

const THROW_PILLOWS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  tone: string;
  scale?: [number, number, number];
}> = [
  // Back wall pillows behind center section
  { pos: [-1.4, 0.68, 1.54], rot: [0.22, 0.26, -0.06], tone: '#F2EADE' },
  { pos: [-0.82, 0.7, 1.5], rot: [0.24, 0.08, 0.04], tone: '#E8DDCC' },
  { pos: [-0.15, 0.68, 1.5], rot: [0.22, -0.06, -0.04], tone: '#EFE5D6' },
  { pos: [0.55, 0.7, 1.5], rot: [0.2, 0.04, 0.05], tone: '#F3ECE1' },
  { pos: [1.32, 0.7, 1.5], rot: [0.22, -0.05, -0.04], tone: '#E8DECE' },
  { pos: [2.05, 0.69, 1.5], rot: [0.24, -0.1, 0.04], tone: '#F2EAE0' },
  { pos: [2.72, 0.68, 1.55], rot: [0.22, -0.28, 0.06], tone: '#E9DFD0' },
  // Left wing inner cushions facing center table
  { pos: [-1.85, 0.67, 2.08], rot: [0.16, Math.PI / 2 - 0.14, 0.14], tone: '#EAE0D0' },
  { pos: [-1.86, 0.67, 2.68], rot: [0.12, Math.PI / 2 + 0.08, 0.18], tone: '#F3ECE0' },
  // Right wing inner cushions facing center table
  { pos: [3.22, 0.67, 2.08], rot: [0.16, -Math.PI / 2 + 0.16, -0.14], tone: '#EFE6D7' },
  { pos: [3.22, 0.67, 2.74], rot: [0.12, -Math.PI / 2 - 0.1, -0.18], tone: '#F2EADE' },
];

/**
 * Tailored cream bouclé L / U-shaped modular sectional sofa arranged cleanly
 * in front of the central living room wall alongside the signature round wooden-base
 * marble-top coffee table.
 */
export function SofaModel({ lowPower = false }: SofaModelProps) {
  const boucle = useMemo(() => getCanvasWeaveTextures('#EFE8DC', 14), []);
  const marble = useMemo(() => getMarbleTextures(2, 2), []);
  const flutedWood = useMemo(() => getFlutedWoodTexture(), []);

  return (
    <group name="living-room-sofa-ensemble">
      {/* Main Cream Sectional Envelope centered at x = 0.72, z = 1.25..4.1 */}
      <group position={[0.72, 0, 0]}>
        {/* Recessed Low Dark Architectural Plinth Feet */}
        {[
          [-2.62, 3.88],
          [-1.38, 3.88],
          [2.78, 3.88],
          [1.54, 3.88],
          [-2.62, 1.38],
          [2.78, 1.38],
        ].map(([fx, fz], idx) => (
          <mesh key={idx} position={[fx, 0.04, fz]} castShadow={!lowPower}>
            <boxGeometry args={[0.16, 0.08, 0.16]} />
            <meshStandardMaterial color="#1D1A18" roughness={0.65} />
          </mesh>
        ))}

        {/* Continuous Tailored Rear Frame + Lower Seat Platform (z = 1.2 .. 2.25) */}
        <mesh position={[0.08, 0.22, 1.74]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[5.68, 0.28, 1.1]} />
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.012}
            color="#EDE3D4"
            roughness={0.92}
          />
        </mesh>

        {/* Continuous Low Wrap Backrest Behind Central Wall Sofa */}
        <mesh position={[0.08, 0.56, 1.29]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[5.68, 0.58, 0.24]} />
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#E9DFCE"
            roughness={0.92}
          />
        </mesh>

        {/* Center Seat Cushions Facing Gallery Wall & Room Center */}
        {[-0.86, 0.08, 1.02].map((cx) => (
          <mesh key={cx} position={[cx, 0.42, 1.82]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.92, 0.16, 0.96]} />
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.014}
              color="#F2EAE0"
              roughness={0.93}
            />
          </mesh>
        ))}

        {/* Left Forward Chaise Wing (x = -2.76 .. -1.32, z = 1.2 .. 4.08) */}
        <group position={[-2.04, 0, 2.64]}>
          <mesh position={[0, 0.22, 0.4]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[1.44, 0.28, 2.08]} />
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.012}
              color="#EDE3D4"
              roughness={0.92}
            />
          </mesh>
          {/* Thick Sculpted Left Outer Track Armrest */}
          <mesh position={[-0.58, 0.42, 0.4]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.28, 0.42, 2.08]} />
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.012}
              color="#EAE0D0"
              roughness={0.92}
            />
          </mesh>
          {/* Left Chaise Cushions */}
          {[-0.1, 0.88].map((cz, idx) => (
            <mesh key={idx} position={[0.14, 0.42, cz]} castShadow={!lowPower} receiveShadow={!lowPower}>
              <boxGeometry args={[1.14, 0.16, 0.96]} />
              <meshStandardMaterial
                map={boucle.map}
                bumpMap={boucle.bumpMap}
                bumpScale={0.014}
                color="#F2EAE0"
                roughness={0.93}
              />
            </mesh>
          ))}
        </group>

        {/* Right Forward Chaise Wing Mirroring Reference (x = +1.48 .. +2.92, z = 1.2 .. 4.08) */}
        <group position={[2.2, 0, 2.64]}>
          <mesh position={[0, 0.22, 0.4]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[1.44, 0.28, 2.08]} />
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.012}
              color="#EDE3D4"
              roughness={0.92}
            />
          </mesh>
          {/* Thick Sculpted Right Outer Track Armrest Catching Window Sunbeams */}
          <mesh position={[0.58, 0.42, 0.4]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.28, 0.42, 2.08]} />
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.012}
              color="#EFE6D7"
              roughness={0.92}
            />
          </mesh>
          {[-0.1, 0.88].map((cz, idx) => (
            <mesh key={idx} position={[-0.14, 0.42, cz]} castShadow={!lowPower} receiveShadow={!lowPower}>
              <boxGeometry args={[1.14, 0.16, 0.96]} />
              <meshStandardMaterial
                map={boucle.map}
                bumpMap={boucle.bumpMap}
                bumpScale={0.014}
                color="#F4EDE2"
                roughness={0.93}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Layered Plush Linen & Bouclé Throw Pillows Across Sectional */}
      {THROW_PILLOWS.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={p.rot} castShadow={!lowPower}>
          <boxGeometry args={p.scale || [0.48, 0.42, 0.16]} />
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.01}
            color={p.tone}
            roughness={0.94}
          />
        </mesh>
      ))}

      {/* SIGNATURE ROUND WOODEN-BASE & HONED MARBLE-TOP COFFEE TABLE */}
      <group position={[0.8, 0, 3.05]}>
        {/* Vertical Fluted Warm Oak Cylindrical Drum Plinth */}
        <mesh position={[0, 0.145, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <cylinderGeometry args={[0.56, 0.56, 0.27, 36]} />
          <meshStandardMaterial
            map={flutedWood.map}
            bumpMap={flutedWood.bumpMap}
            bumpScale={0.012}
            roughness={0.58}
          />
        </mesh>
        {/* Overhanging Chamfered Calacatta Cream Marble Top */}
        <mesh position={[0, 0.305, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <cylinderGeometry args={[0.74, 0.72, 0.045, 42]} />
          <meshStandardMaterial
            map={marble.map}
            roughnessMap={marble.roughnessMap}
            color="#F5EFE4"
            roughness={0.28}
            metalness={0.05}
          />
        </mesh>

        {/* Minimal Decorative Monochrome Art Monograph Stack & Ceramic / Glass Vase */}
        <mesh position={[-0.12, 0.345, 0.1]} rotation={[0, 0.18, 0]} castShadow={!lowPower}>
          <boxGeometry args={[0.36, 0.036, 0.26]} />
          <meshStandardMaterial color="#1F2220" roughness={0.62} />
        </mesh>
        <mesh position={[-0.1, 0.376, 0.1]} rotation={[0, -0.05, 0]}>
          <boxGeometry args={[0.28, 0.022, 0.21]} />
          <meshStandardMaterial color="#ECE3D3" roughness={0.78} />
        </mesh>
        {/* Amber Smoke Glass Vase + Airy White Blossoms on Table */}
        <mesh position={[0.14, 0.44, -0.08]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.06, 0.085, 0.22, 20]} />
          <meshPhysicalMaterial
            color="#8F6E4C"
            transparent
            opacity={0.78}
            roughness={0.18}
            metalness={0.05}
          />
        </mesh>
        {[
          [0.14, 0.68, -0.08],
          [0.06, 0.74, -0.03],
          [0.21, 0.72, -0.14],
          [0.16, 0.79, -0.05],
          [0.08, 0.65, -0.13],
        ].map(([vx, vy, vz], idx) => (
          <mesh key={idx} position={[vx, vy, vz]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#5C7050' : '#F4F1E6'}
              roughness={0.88}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
