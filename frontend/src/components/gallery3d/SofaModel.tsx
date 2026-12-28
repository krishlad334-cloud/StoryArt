'use client';

import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  getBotanicalLeafTextures,
  getCanvasWeaveTextures,
  getFlutedWoodTexture,
  getWoodPlankTextures,
} from './proceduralTextures';

interface SofaModelProps {
  lowPower?: boolean;
}

/**
 * Generates a soft, tailored throw-pillow BufferGeometry with organic center crown
 * and pinched stitched edges.
 */
function createSculptedPillowGeometry(
  width = 0.48,
  height = 0.44,
  depth = 0.17
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, 14, 14, 6);
  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / hw;
    const ny = y / hh;
    const nz = z / hd;

    const dome = Math.max(
      0,
      Math.cos(nx * Math.PI * 0.48) * Math.cos(ny * Math.PI * 0.48)
    );
    const edgePinch = 1 - 0.12 * (nx * nx * 0.5 + ny * ny * 0.5);
    const cornerPull = 1 - 0.06 * (nx * nx * ny * ny);

    const newX = x * cornerPull;
    const newY = y * (1 - 0.045 * (nx * nx * ny * ny));
    const newZ = nz * hd * (0.28 + 0.94 * dome) * edgePinch;

    pos.setXYZ(i, newX, newY, newZ);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth bullnose round wooden tabletop using LatheGeometry,
 * remapping UVs planarly so wood planks run straight across the surface.
 */
function createRoundWoodTabletopGeometry(radius = 0.72, thickness = 0.048): THREE.BufferGeometry {
  const halfT = thickness * 0.5;
  const pts = [
    new THREE.Vector2(0.0, -halfT),
    new THREE.Vector2(radius - 0.024, -halfT),
    new THREE.Vector2(radius - 0.006, -halfT * 0.65),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius - 0.006, halfT * 0.65),
    new THREE.Vector2(radius - 0.022, halfT),
    new THREE.Vector2(0.0, halfT),
  ];
  const geo = new THREE.LatheGeometry(pts, 56);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const invSpan = 1 / (radius * 2);

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x * invSpan + 0.5, z * invSpan + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Creates a sculpted organic stoneware table vase silhouette. */
function createTableVaseGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.09, 0.055),
    new THREE.Vector2(0.096, 0.115),
    new THREE.Vector2(0.068, 0.18),
    new THREE.Vector2(0.042, 0.228),
    new THREE.Vector2(0.047, 0.248),
    new THREE.Vector2(0.036, 0.248),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

const THROW_PILLOWS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  tone: string;
  scale?: [number, number, number];
}> = [
  // Left corner layered cushions
  { pos: [-1.92, 0.64, 1.84], rot: [0.24, Math.PI * 0.34, 0.05], tone: '#DFD2BE', scale: [1.06, 1.0, 1.05] },
  { pos: [-1.62, 0.63, 1.56], rot: [0.28, 0.24, -0.05], tone: '#F2EAE0', scale: [1.0, 0.96, 1.0] },
  { pos: [-1.34, 0.61, 1.7], rot: [0.3, 0.32, 0.04], tone: '#D6C6B0', scale: [0.84, 0.82, 0.92] },
  // Center sofa backrest cushions
  { pos: [-0.94, 0.64, 1.52], rot: [0.27, 0.06, 0.03], tone: '#EAE0CE', scale: [1.04, 0.98, 1.04] },
  { pos: [-0.28, 0.64, 1.51], rot: [0.26, -0.07, -0.04], tone: '#F4EDE2', scale: [1.02, 1.0, 1.0] },
  { pos: [0.44, 0.64, 1.51], rot: [0.28, 0.04, 0.04], tone: '#E2D6C2', scale: [1.0, 0.97, 1.05] },
  { pos: [1.18, 0.64, 1.52], rot: [0.27, -0.06, -0.03], tone: '#F2E9DB', scale: [1.04, 0.98, 1.0] },
  // Right sofa end cushions layered neatly against armrest
  { pos: [1.86, 0.64, 1.55], rot: [0.26, -0.22, 0.04], tone: '#DDD0BC', scale: [1.02, 0.98, 1.02] },
  { pos: [2.22, 0.63, 1.9], rot: [0.22, -Math.PI * 0.4, -0.05], tone: '#EFE6D7', scale: [0.96, 0.94, 0.96] },
];

const TABLE_STEM_CURVES = [
  [
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(-0.03, 0.34, 0.02),
    new THREE.Vector3(-0.09, 0.46, 0.04),
  ],
  [
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(0.04, 0.36, -0.02),
    new THREE.Vector3(0.11, 0.49, -0.05),
  ],
  [
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(0.01, 0.39, 0.02),
    new THREE.Vector3(0.02, 0.54, 0.03),
  ],
];

const TABLE_LEAF_OFFSETS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}> = [
  { pos: [-0.06, 0.38, 0.03], rot: [0.6, 0.4, 0.4], scale: 0.085 },
  { pos: [-0.1, 0.46, 0.04], rot: [0.35, -0.5, 0.7], scale: 0.078 },
  { pos: [0.07, 0.41, -0.03], rot: [-0.5, 0.8, -0.3], scale: 0.085 },
  { pos: [0.11, 0.49, -0.05], rot: [0.4, 1.2, -0.5], scale: 0.075 },
  { pos: [0.01, 0.45, 0.03], rot: [0.3, 0.1, 0.2], scale: 0.08 },
  { pos: [0.03, 0.54, 0.03], rot: [-0.25, -0.6, 0.15], scale: 0.07 },
];

/**
 * Tailored cream bouclé L-shaped modular sectional sofa with sculpted plush cushions,
 * paired with a signature round fluted-oak wooden coffee table and natural tabletop styling.
 */
export function SofaModel({ lowPower = false }: SofaModelProps) {
  const boucle = useMemo(() => getCanvasWeaveTextures('#EFE8DC', 14), []);
  const oakTop = useMemo(() => getWoodPlankTextures(2, 2), []);
  const flutedWood = useMemo(() => getFlutedWoodTexture(), []);
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);

  const pillowGeo = useMemo(() => createSculptedPillowGeometry(0.49, 0.43, 0.17), []);
  const tabletopGeo = useMemo(() => createRoundWoodTabletopGeometry(0.72, 0.048), []);
  const tableVaseGeo = useMemo(() => createTableVaseGeometry(), []);
  const stemGeos = useMemo(
    () =>
      TABLE_STEM_CURVES.map((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        return new THREE.TubeGeometry(curve, 12, 0.0045, 6, false);
      }),
    []
  );

  useEffect(() => {
    return () => {
      pillowGeo.dispose();
      tabletopGeo.dispose();
      tableVaseGeo.dispose();
      stemGeos.forEach((g) => g.dispose());
    };
  }, [pillowGeo, tabletopGeo, tableVaseGeo, stemGeos]);

  const smooth = lowPower ? 2 : 4;

  return (
    <group name="living-room-sofa-ensemble">
      {/* Main Cream L-Shaped Sectional Envelope centered cleanly in front of central wall */}
      <group position={[0.35, 0, 0]}>
        {/* Recessed Dark Walnut Legs Under Sectional Frame */}
        {[
          [-2.42, 3.68],
          [-1.28, 3.68],
          [-2.42, 1.32],
          [2.18, 1.32],
          [2.18, 2.26],
          [0.0, 2.26],
          [-1.18, 2.26],
        ].map(([fx, fz], idx) => (
          <mesh key={idx} position={[fx, 0.04, fz]} castShadow={!lowPower}>
            <cylinderGeometry args={[0.042, 0.034, 0.08, 12]} />
            <meshStandardMaterial color="#2A221C" roughness={0.55} />
          </mesh>
        ))}

        {/* Main Horizontal Sofa Lower Deck (x = -2.55 .. +2.35, z = 1.18 .. 2.34) */}
        <RoundedBox
          args={[4.92, 0.25, 1.16]}
          radius={0.04}
          smoothness={smooth}
          position={[-0.1, 0.2, 1.76]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#ECE2D2"
            roughness={0.92}
          />
        </RoundedBox>

        {/* Continuous Sculpted Rear Backrest */}
        <RoundedBox
          args={[4.92, 0.56, 0.26]}
          radius={0.06}
          smoothness={smooth}
          position={[-0.1, 0.54, 1.31]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#E8DECE"
            roughness={0.93}
          />
        </RoundedBox>

        {/* Right Side Sculpted Track Armrest */}
        <RoundedBox
          args={[0.26, 0.44, 1.16]}
          radius={0.06}
          smoothness={smooth}
          position={[2.23, 0.45, 1.76]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#EAE0D0"
            roughness={0.92}
          />
        </RoundedBox>

        {/* Left Forward L-Chaise Extension Deck (seamless overlap at z = 2.26) */}
        <RoundedBox
          args={[1.42, 0.25, 1.66]}
          radius={0.04}
          smoothness={smooth}
          position={[-1.85, 0.2, 3.02]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#ECE2D2"
            roughness={0.92}
          />
        </RoundedBox>

        {/* Left Outer Track Armrest Running Along Chaise */}
        <RoundedBox
          args={[0.26, 0.44, 2.66]}
          radius={0.06}
          smoothness={smooth}
          position={[-2.43, 0.45, 2.52]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.014}
            color="#EAE0D0"
            roughness={0.92}
          />
        </RoundedBox>

        {/* Plush Rounded Seat Cushions Across Main Sofa Span */}
        {[-1.72, -0.63, 0.46, 1.55].map((cx, idx) => (
          <RoundedBox
            key={cx}
            args={[1.07, 0.16, 0.94]}
            radius={0.048}
            smoothness={smooth}
            position={[cx, 0.395, 1.88]}
            castShadow={!lowPower}
            receiveShadow={!lowPower}
          >
            <meshStandardMaterial
              map={boucle.map}
              bumpMap={boucle.bumpMap}
              bumpScale={0.015}
              color={idx % 2 === 0 ? '#F3ECE0' : '#F1E9DC'}
              roughness={0.94}
            />
          </RoundedBox>
        ))}

        {/* Deep Left Chaise Plush Lounge Cushion */}
        <RoundedBox
          args={[1.14, 0.16, 1.48]}
          radius={0.05}
          smoothness={smooth}
          position={[-1.74, 0.395, 3.09]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.015}
            color="#F3ECE0"
            roughness={0.94}
          />
        </RoundedBox>
      </group>

      {/* Sculpted Soft Beige & Cream Throw Cushions */}
      {THROW_PILLOWS.map((p, idx) => (
        <mesh
          key={idx}
          geometry={pillowGeo}
          position={p.pos}
          rotation={p.rot}
          scale={p.scale || [1, 1, 1]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={boucle.map}
            bumpMap={boucle.bumpMap}
            bumpScale={0.012}
            color={p.tone}
            roughness={0.95}
          />
        </mesh>
      ))}

      {/* ROUND WOODEN COFFEE TABLE IN FOREGROUND */}
      <group position={[0.62, 0, 2.95]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 0.04, 32]} />
          <meshStandardMaterial color="#3A2A1C" roughness={0.75} />
        </mesh>

        {/* Vertical Fluted Warm Oak Drum Pedestal */}
        <mesh position={[0, 0.165, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <cylinderGeometry args={[0.5, 0.5, 0.25, 42]} />
          <meshStandardMaterial
            map={flutedWood.map}
            bumpMap={flutedWood.bumpMap}
            bumpScale={0.012}
            color="#D6B58E"
            roughness={0.52}
          />
        </mesh>

        {/* Sculpted Bullnose Round Solid Oak Tabletop (Planar Grain UVs) */}
        <mesh
          geometry={tabletopGeo}
          position={[0, 0.312, 0]}
          castShadow={!lowPower}
          receiveShadow={!lowPower}
        >
          <meshStandardMaterial
            map={oakTop.map}
            bumpMap={oakTop.bumpMap}
            bumpScale={0.005}
            roughnessMap={oakTop.roughnessMap}
            color="#DCBE96"
            roughness={0.42}
            metalness={0.04}
            envMapIntensity={1.15}
          />
        </mesh>

        {/* Hardcover Architectural Monograph Stack on Table */}
        <group position={[-0.16, 0.336, 0.12]} rotation={[0, 0.24, 0]}>
          <RoundedBox args={[0.34, 0.032, 0.25]} radius={0.006} smoothness={2} position={[0, 0.016, 0]} castShadow={!lowPower}>
            <meshStandardMaterial color="#232624" roughness={0.62} />
          </RoundedBox>
          <mesh position={[0.005, 0.016, 0.005]}>
            <boxGeometry args={[0.322, 0.024, 0.236]} />
            <meshStandardMaterial color="#F1EAD8" roughness={0.85} />
          </mesh>
          <RoundedBox args={[0.27, 0.022, 0.2]} radius={0.005} smoothness={2} position={[0.01, 0.043, -0.01]} rotation={[0, -0.14, 0]} castShadow={!lowPower}>
            <meshStandardMaterial color="#E7DEC9" roughness={0.76} />
          </RoundedBox>
        </group>

        {/* Sculpted Ceramic Table Vase & Delicate Botanical Sprigs */}
        <group position={[0.16, 0.336, -0.08]}>
          <mesh geometry={tableVaseGeo} castShadow={!lowPower} receiveShadow={!lowPower}>
            <meshStandardMaterial color="#D6CAB8" roughness={0.55} metalness={0.06} envMapIntensity={0.85} />
          </mesh>
          {stemGeos.map((geo, idx) => (
            <mesh key={idx} geometry={geo} castShadow={!lowPower}>
              <meshStandardMaterial color="#4B3D30" roughness={0.85} />
            </mesh>
          ))}
          {TABLE_LEAF_OFFSETS.map((leaf, idx) => (
            <mesh
              key={idx}
              position={leaf.pos}
              rotation={leaf.rot}
              scale={[leaf.scale, leaf.scale * 1.45, leaf.scale]}
            >
              <planeGeometry args={[1, 1]} />
              <meshStandardMaterial
                map={leafTextures.map}
                alphaMap={leafTextures.alphaMap}
                transparent
                alphaTest={0.35}
                roughness={0.7}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
