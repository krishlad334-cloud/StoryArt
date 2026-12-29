'use client';

import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  getBotanicalLeafTextures,
  getCoveGlowTexture,
  getOutdoorFoliageTexture,
  getPlasterWallTextures,
  getRugWeaveTextures,
  getSheerCurtainTexture,
  getSoftSunPoolTexture,
  getWoodPlankTextures,
} from './proceduralTextures';

interface RoomEnvironmentProps {
  lowPower?: boolean;
}

/**
 * Generates an organic pleated floor-to-ceiling curtain mesh with smooth
 * undulating vertical folds and gentle hem flare near the floor.
 */
function createWaveCurtainGeometry(
  spanWidth: number,
  height: number,
  folds: number,
  foldDepth: number,
  segW = 64,
  segH = 12
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(spanWidth, height, segW, segH);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / spanWidth + 0.5;
    const v = 0.5 - y / height;

    const wave =
      Math.sin(u * Math.PI * 2 * folds) * foldDepth * (0.8 + 0.25 * v) +
      Math.sin(u * Math.PI * 2 * folds * 0.5 + 0.8) * (foldDepth * 0.22);

    pos.setZ(i, wave);
  }

  geo.computeVertexNormals();
  return geo;
}

/** Creates a tall ceramic floor vase silhouette via LatheGeometry. */
function createFloorVaseGeometry(height = 0.66, maxRadius = 0.16): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(maxRadius * 0.72, 0.0),
    new THREE.Vector2(maxRadius * 0.96, height * 0.22),
    new THREE.Vector2(maxRadius, height * 0.48),
    new THREE.Vector2(maxRadius * 0.76, height * 0.74),
    new THREE.Vector2(maxRadius * 0.45, height * 0.92),
    new THREE.Vector2(maxRadius * 0.5, height),
    new THREE.Vector2(maxRadius * 0.42, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a wide architectural stoneware planter silhouette for the left plant. */
function createPlanterGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.21, 0.2),
    new THREE.Vector2(0.23, 0.42),
    new THREE.Vector2(0.22, 0.47),
    new THREE.Vector2(0.19, 0.47),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

const RIGHT_BRANCH_DEFS = [
  [
    new THREE.Vector3(0, 0.52, 0),
    new THREE.Vector3(-0.04, 0.92, 0.03),
    new THREE.Vector3(-0.15, 1.32, 0.05),
    new THREE.Vector3(-0.26, 1.64, 0.02),
  ],
  [
    new THREE.Vector3(0, 0.52, 0),
    new THREE.Vector3(0.03, 0.98, -0.02),
    new THREE.Vector3(0.13, 1.4, -0.06),
    new THREE.Vector3(0.25, 1.74, -0.08),
  ],
  [
    new THREE.Vector3(0, 0.52, 0),
    new THREE.Vector3(0.02, 1.04, 0.04),
    new THREE.Vector3(-0.02, 1.48, 0.08),
    new THREE.Vector3(0.04, 1.88, 0.1),
  ],
  [
    new THREE.Vector3(-0.1, 1.12, 0.04),
    new THREE.Vector3(-0.24, 1.28, 0.12),
    new THREE.Vector3(-0.36, 1.43, 0.17),
  ],
  [
    new THREE.Vector3(0.09, 1.18, -0.04),
    new THREE.Vector3(0.23, 1.35, 0.06),
    new THREE.Vector3(0.35, 1.5, 0.13),
  ],
  [
    new THREE.Vector3(-0.01, 1.36, 0.06),
    new THREE.Vector3(-0.11, 1.56, 0.14),
    new THREE.Vector3(-0.16, 1.72, 0.18),
  ],
];

const RIGHT_BRANCH_LEAVES: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}> = [
  { pos: [-0.12, 1.22, 0.05], rot: [0.5, 0.4, 0.65], scale: 0.1 },
  { pos: [-0.17, 1.36, 0.06], rot: [0.3, -0.2, 0.5], scale: 0.11 },
  { pos: [-0.22, 1.52, 0.04], rot: [0.2, -0.5, 0.45], scale: 0.1 },
  { pos: [-0.27, 1.65, 0.02], rot: [-0.3, 0.5, 0.3], scale: 0.095 },
  { pos: [-0.25, 1.3, 0.13], rot: [0.45, 0.8, 0.7], scale: 0.1 },
  { pos: [-0.33, 1.39, 0.16], rot: [0.2, 0.3, 0.55], scale: 0.095 },
  { pos: [-0.37, 1.45, 0.17], rot: [-0.2, 0.9, 0.4], scale: 0.085 },
  { pos: [0.1, 1.28, -0.04], rot: [-0.35, -0.2, -0.45], scale: 0.1 },
  { pos: [0.15, 1.43, -0.06], rot: [-0.4, -0.4, -0.55], scale: 0.11 },
  { pos: [0.21, 1.6, -0.07], rot: [0.3, 0.6, -0.45], scale: 0.1 },
  { pos: [0.26, 1.75, -0.08], rot: [-0.2, -0.5, -0.35], scale: 0.095 },
  { pos: [0.01, 1.5, 0.08], rot: [0.45, 0.2, -0.15], scale: 0.11 },
  { pos: [0.03, 1.66, 0.09], rot: [-0.3, -0.6, 0.2], scale: 0.1 },
  { pos: [0.05, 1.78, 0.1], rot: [-0.35, 0.7, 0.2], scale: 0.1 },
  { pos: [0.04, 1.9, 0.1], rot: [0.2, -0.3, 0.1], scale: 0.09 },
  { pos: [0.23, 1.36, 0.07], rot: [0.5, -0.8, -0.6], scale: 0.1 },
  { pos: [0.31, 1.45, 0.11], rot: [-0.25, 0.4, -0.5], scale: 0.095 },
  { pos: [0.36, 1.52, 0.13], rot: [0.3, -0.3, -0.4], scale: 0.085 },
  { pos: [-0.09, 1.53, 0.13], rot: [0.4, 0.5, 0.3], scale: 0.095 },
  { pos: [-0.15, 1.68, 0.17], rot: [-0.3, 0.2, 0.25], scale: 0.09 },
];

const LEFT_PLANT_STEMS = [
  [
    new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(-0.04, 0.78, 0.03),
    new THREE.Vector3(-0.14, 1.15, 0.06),
  ],
  [
    new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(0.05, 0.84, -0.03),
    new THREE.Vector3(0.15, 1.24, -0.05),
  ],
  [
    new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(0.01, 0.92, 0.02),
    new THREE.Vector3(0.03, 1.44, 0.04),
  ],
];

const LEFT_PLANT_LEAVES: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}> = [
  { pos: [-0.08, 0.88, 0.06], rot: [0.85, 0.3, 0.5], scale: 0.22 },
  { pos: [-0.15, 1.08, 0.09], rot: [0.65, -0.4, 0.6], scale: 0.24 },
  { pos: [-0.18, 1.22, 0.05], rot: [0.45, 0.6, 0.4], scale: 0.21 },
  { pos: [0.09, 0.94, -0.04], rot: [-0.75, 0.4, -0.5], scale: 0.22 },
  { pos: [0.16, 1.16, -0.06], rot: [0.55, 1.1, -0.6], scale: 0.24 },
  { pos: [0.19, 1.32, -0.04], rot: [-0.4, -0.5, -0.4], scale: 0.2 },
  { pos: [-0.02, 1.1, 0.11], rot: [0.9, 0.1, 0.1], scale: 0.23 },
  { pos: [0.04, 1.28, 0.08], rot: [0.55, -0.3, -0.2], scale: 0.24 },
  { pos: [0.02, 1.46, 0.04], rot: [0.4, 0.5, 0.15], scale: 0.21 },
  { pos: [-0.06, 1.34, -0.07], rot: [-0.6, -0.7, 0.3], scale: 0.21 },
];

/**
 * Recreates the luxury sunlit living room architecture in real 3D:
 * wide cream plaster central wall, recessed linear ceiling cove LED lighting,
 * warm oak plank flooring, large beige woven carpet, left minimalist cabinetry & floor lamp,
 * large floor-to-ceiling windows on the right with undulating sheer & heavy curtains,
 * organic sculptural branches & indoor plants, and warm natural right-side daylight.
 */
export function RoomEnvironment({ lowPower = false }: RoomEnvironmentProps) {
  const oakFloor = useMemo(() => getWoodPlankTextures(6, 5), []);
  const wallPlaster = useMemo(() => getPlasterWallTextures(4, 2), []);
  const rugWeave = useMemo(() => getRugWeaveTextures(12, 9), []);
  const sheerTex = useMemo(() => getSheerCurtainTexture(), []);
  const coveGlowTex = useMemo(() => getCoveGlowTexture(), []);
  const sunPoolTex = useMemo(() => getSoftSunPoolTexture(), []);
  const outdoorTex = useMemo(() => getOutdoorFoliageTexture(), []);
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);

  const sheerCurtainGeo = useMemo(() => createWaveCurtainGeometry(6.4, 3.68, 30, 0.058, 96, 10), []);
  const drapeStackGeo = useMemo(() => createWaveCurtainGeometry(0.92, 3.68, 7, 0.06, 36, 10), []);
  const rightVaseGeo = useMemo(() => createFloorVaseGeometry(0.66, 0.155), []);
  const planterGeo = useMemo(() => createPlanterGeometry(), []);

  const rightBranchGeos = useMemo(
    () =>
      RIGHT_BRANCH_DEFS.map((pts, idx) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        return new THREE.TubeGeometry(curve, 14, idx < 3 ? 0.011 : 0.007, 7, false);
      }),
    []
  );

  const leftStemGeos = useMemo(
    () =>
      LEFT_PLANT_STEMS.map((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        return new THREE.TubeGeometry(curve, 12, 0.014, 7, false);
      }),
    []
  );

  useEffect(() => {
    return () => {
      sheerCurtainGeo.dispose();
      drapeStackGeo.dispose();
      rightVaseGeo.dispose();
      planterGeo.dispose();
      rightBranchGeos.forEach((g) => g.dispose());
      leftStemGeos.forEach((g) => g.dispose());
    };
  }, [sheerCurtainGeo, drapeStackGeo, rightVaseGeo, planterGeo, rightBranchGeos, leftStemGeos]);

  return (
    <group name="room-environment">
      {/* WIDE-PLANK NATURAL HONEY OAK FLOORING (Terminates cleanly at x=-4.00 beside gallery portal) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.3, 0, 4.9]}
        receiveShadow={!lowPower}
      >
        <planeGeometry args={[8.6, 13.5]} />
        <meshStandardMaterial
          map={oakFloor.map}
          bumpMap={oakFloor.bumpMap}
          bumpScale={0.006}
          roughnessMap={oakFloor.roughnessMap}
          roughness={0.46}
          metalness={0.04}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* LARGE BEIGE WOVEN AREA CARPET UNDER SECTIONAL & COFFEE TABLE */}
      <RoundedBox
        args={[5.65, 0.022, 4.05]}
        radius={0.009}
        smoothness={2}
        position={[0.42, 0.011, 2.74]}
        receiveShadow={!lowPower}
      >
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.016}
          color="#E7DEC9"
          roughness={0.96}
        />
      </RoundedBox>

      {/* LARGE CREAM / OFF-WHITE CENTRAL WALL (Flush Seal from Left Wall -4.06 to Right Window +4.38) */}
      <mesh position={[0.16, 1.89, -0.08]} receiveShadow={!lowPower}>
        <boxGeometry args={[8.44, 3.78, 0.18]} />
        <meshStandardMaterial
          map={wallPlaster.map}
          bumpMap={wallPlaster.bumpMap}
          bumpScale={0.004}
          color="#EFE7D9"
          roughness={0.9}
        />
      </mesh>

      {/* Subtle Architectural Baseboard Skirting Along Central Wall */}
      <mesh position={[0.16, 0.045, 0.015]} receiveShadow={!lowPower}>
        <boxGeometry args={[8.44, 0.09, 0.018]} />
        <meshStandardMaterial color="#E4DACB" roughness={0.72} />
      </mesh>

      {/* Soft Recessed Ceiling Cove LED Wash Down Top Edge of Central Wall */}
      <mesh position={[0.25, 3.24, 0.014]}>
        <planeGeometry args={[8.1, 0.92]} />
        <meshBasicMaterial map={coveGlowTex} transparent opacity={0.82} depthWrite={false} />
      </mesh>

      {/* Linear Emissive LED Cove Light Channel in Recessed Ceiling Perimeter */}
      <mesh position={[0.45, 3.71, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.5, 0.1]} />
        <meshBasicMaterial color="#FFF4DD" />
      </mesh>
      <mesh position={[4.02, 3.71, 3.5]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[6.6, 0.09]} />
        <meshBasicMaterial color="#FFF4DD" />
      </mesh>

      {/* Modern Drop Ceiling Architectural Bulkhead & Soft Recessed Spotlights */}
      <mesh position={[0.32, 3.7, 5.65]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.4, 11.0]} />
        <meshStandardMaterial color="#F1EAE0" roughness={0.92} />
      </mesh>
      {[-1.55, -0.2, 1.15, 2.5].map((lx, idx) => (
        <mesh key={idx} position={[lx, 3.69, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.042, 16]} />
          <meshBasicMaterial color="#FFF7E6" />
        </mesh>
      ))}

      {/* LEFT ARCHITECTURAL WALL, CABINETRY & GALLERY ARCHWAY PORTAL (z=6.15..9.65 opens into Luxury Gallery) */}
      <mesh position={[-3.95, 1.89, 2.925]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.2, 3.78, 6.45]} />
        <meshStandardMaterial color="#DDD0BE" roughness={0.82} />
      </mesh>
      {/* Archway Top Header Beam (z=6.15..9.65) */}
      <mesh position={[-3.95, 3.59, 7.9]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.22, 0.38, 3.5]} />
        <meshStandardMaterial color="#E6DCCA" roughness={0.8} />
      </mesh>
      {/* Rear Corner Wall Closure After Portal (z=9.65..10.45) */}
      <mesh position={[-3.95, 1.89, 10.05]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.22, 3.78, 0.8]} />
        <meshStandardMaterial color="#DDD0BE" roughness={0.82} />
      </mesh>
      {/* Travertine Portal Jamb Trim & Brushed Brass Threshold */}
      <mesh position={[-3.95, 1.7, 6.16]}>
        <boxGeometry args={[0.26, 3.42, 0.08]} />
        <meshStandardMaterial color="#EDE4D5" roughness={0.68} />
      </mesh>
      <mesh position={[-3.95, 1.7, 9.64]}>
        <boxGeometry args={[0.26, 3.42, 0.08]} />
        <meshStandardMaterial color="#EDE4D5" roughness={0.68} />
      </mesh>
      <mesh position={[-4.0, 0.005, 7.9]}>
        <boxGeometry args={[0.09, 0.01, 3.48]} />
        <meshStandardMaterial color="#B99C6B" metalness={0.78} roughness={0.28} />
      </mesh>
      {[1.0, 2.45, 3.9, 5.35].map((pz, idx) => (
        <group key={idx} position={[-3.82, 1.72, pz]}>
          <mesh receiveShadow={!lowPower}>
            <boxGeometry args={[0.045, 3.4, 1.39]} />
            <meshStandardMaterial color="#D5C7B3" roughness={0.72} />
          </mesh>
          <mesh position={[0.028, -0.22, idx % 2 === 0 ? 0.54 : -0.54]}>
            <boxGeometry args={[0.014, 0.24, 0.02]} />
            <meshStandardMaterial color="#232524" roughness={0.35} metalness={0.5} />
          </mesh>
        </group>
      ))}

      {/* RIGHT SIDE: LARGE FLOOR-TO-CEILING BLACK ALUMINUM WINDOWS & GLASS */}
      <mesh position={[4.22, 3.7, 3.9]}>
        <boxGeometry args={[0.1, 0.1, 7.8]} />
        <meshStandardMaterial color="#1D201E" metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[4.22, 0.025, 3.9]}>
        <boxGeometry args={[0.1, 0.05, 7.8]} />
        <meshStandardMaterial color="#1D201E" metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[4.22, 2.8, 3.9]}>
        <boxGeometry args={[0.07, 0.05, 7.8]} />
        <meshStandardMaterial color="#1D201E" metalness={0.65} roughness={0.32} />
      </mesh>
      {[0.25, 1.65, 3.05, 4.45, 5.85, 7.25].map((mz) => (
        <mesh key={mz} position={[4.22, 1.86, mz]}>
          <boxGeometry args={[0.075, 3.72, 0.065]} />
          <meshStandardMaterial color="#1D201E" metalness={0.65} roughness={0.32} />
        </mesh>
      ))}

      {/* Reflective Architectural Window Glass */}
      <mesh position={[4.22, 1.86, 3.9]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[7.4, 3.68]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.14}
          roughness={0.05}
          metalness={0.08}
          reflectivity={0.9}
          envMapIntensity={1.65}
          depthWrite={false}
        />
      </mesh>

      {/* Sunlit Exterior Terrace & Garden Foliage Outside the Right Windows */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6.5, -0.02, 3.9]}>
        <planeGeometry args={[4.6, 9.6]} />
        <meshStandardMaterial color="#CFC3AF" roughness={0.78} />
      </mesh>
      <mesh position={[7.4, 2.1, 3.9]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[10.5, 5.4]} />
        <meshBasicMaterial map={outdoorTex} />
      </mesh>

      {/* FLOOR-TO-CEILING TRANSPARENT SHEER CURTAINS (Visible Wave Folds Filtering Daylight) */}
      <mesh
        geometry={sheerCurtainGeo}
        position={[4.01, 1.85, 3.65]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <meshStandardMaterial
          map={sheerTex}
          color="#F7F1E6"
          emissive="#FFF2D6"
          emissiveIntensity={0.14}
          transparent
          opacity={0.58}
          roughness={0.92}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* HEAVY BEIGE LINEN SIDE DRAPES FLANKING WINDOW */}
      <mesh
        geometry={drapeStackGeo}
        position={[3.86, 1.85, 0.7]}
        rotation={[0, -Math.PI / 2, 0]}
        receiveShadow={!lowPower}
      >
        <meshStandardMaterial color="#C8B7A0" roughness={0.94} side={THREE.DoubleSide} />
      </mesh>
      <mesh
        geometry={drapeStackGeo}
        position={[3.86, 1.85, 5.75]}
        rotation={[0, -Math.PI / 2, 0]}
        receiveShadow={!lowPower}
      >
        <meshStandardMaterial color="#C8B7A0" roughness={0.94} side={THREE.DoubleSide} />
      </mesh>

      {/* NATURAL DAYLIGHT ENTERING FROM THE RIGHT + SOFT INTERIOR BOUNCE */}
      <directionalLight
        position={[9.6, 4.1, 4.8]}
        intensity={2.15}
        color="#FFF0D2"
        castShadow={!lowPower}
        shadow-mapSize={[lowPower ? 1024 : 2048, lowPower ? 1024 : 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-radius={6}
        shadow-camera-near={1}
        shadow-camera-far={18}
        shadow-camera-left={-5.2}
        shadow-camera-right={5.2}
        shadow-camera-top={4.0}
        shadow-camera-bottom={-1.8}
      />
      <directionalLight position={[5.6, 2.2, 3.0]} intensity={0.78} color="#FFFBF2" />

      {/* Soft Feathered Sunlight Glow Pool on Oak Floor & Right Rug Edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.65, 0.025, 3.15]}>
        <planeGeometry args={[3.8, 4.8]} />
        <meshBasicMaterial map={sunPoolTex} transparent opacity={0.48} depthWrite={false} />
      </mesh>
      {/* Subtle Feathered Daylight Bounce on Right Side of Central Wall */}
      <mesh position={[2.75, 1.55, 0.014]}>
        <planeGeometry args={[3.5, 2.8]} />
        <meshBasicMaterial map={sunPoolTex} transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {/* FLOOR LAMP ON LEFT SIDE BEHIND L-SECTIONAL */}
      <group position={[-2.62, 0, 0.9]}>
        <mesh position={[0, 0.02, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <cylinderGeometry args={[0.16, 0.175, 0.036, 28]} />
          <meshStandardMaterial color="#A3885A" metalness={0.78} roughness={0.28} envMapIntensity={1.3} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.015, 0.016, 1.82, 16]} />
          <meshStandardMaterial color="#BA9D6A" metalness={0.82} roughness={0.26} envMapIntensity={1.4} />
        </mesh>
        <mesh position={[0, 1.8, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.24, 0.27, 0.31, 32]} />
          <meshStandardMaterial
            color="#F5EBD7"
            emissive="#FFE1B0"
            emissiveIntensity={0.68}
            roughness={0.88}
          />
        </mesh>
        <pointLight
          position={[0, 1.76, 0.12]}
          color="#FFDCA6"
          intensity={1.35}
          distance={4.8}
          decay={2}
        />
      </group>

      {/* DECORATIVE BRANCHES IN SCULPTED CERAMIC VASE NEAR RIGHT WINDOW */}
      <group position={[3.32, 0, 0.88]}>
        <mesh geometry={rightVaseGeo} castShadow={!lowPower} receiveShadow={!lowPower}>
          <meshStandardMaterial color="#83705C" roughness={0.58} metalness={0.08} envMapIntensity={0.75} />
        </mesh>
        {rightBranchGeos.map((geo, idx) => (
          <mesh key={idx} geometry={geo} castShadow={!lowPower}>
            <meshStandardMaterial color="#4D3D30" roughness={0.88} />
          </mesh>
        ))}
        {RIGHT_BRANCH_LEAVES.map((leaf, idx) => (
          <mesh
            key={idx}
            position={leaf.pos}
            rotation={leaf.rot}
            scale={[leaf.scale, leaf.scale * 1.65, leaf.scale]}
            castShadow={!lowPower}
          >
            <planeGeometry args={[1, 1]} />
            <meshStandardMaterial
              map={leafTextures.map}
              alphaMap={leafTextures.alphaMap}
              transparent
              alphaTest={0.35}
              roughness={0.72}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* FOREGROUND LEFT INDOOR PLANT IN SCULPTED STONEWARE PLANTER */}
      <group position={[-2.78, 0, 2.15]}>
        <mesh geometry={planterGeo} castShadow={!lowPower} receiveShadow={!lowPower}>
          <meshStandardMaterial color="#DDD2C2" roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.19, 20]} />
          <meshStandardMaterial color="#3B2F25" roughness={0.95} />
        </mesh>
        {leftStemGeos.map((geo, idx) => (
          <mesh key={idx} geometry={geo} castShadow={!lowPower}>
            <meshStandardMaterial color="#594738" roughness={0.9} />
          </mesh>
        ))}
        {LEFT_PLANT_LEAVES.map((leaf, idx) => (
          <mesh
            key={idx}
            position={leaf.pos}
            rotation={leaf.rot}
            scale={[leaf.scale, leaf.scale * 1.45, leaf.scale]}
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
    </group>
  );
}
