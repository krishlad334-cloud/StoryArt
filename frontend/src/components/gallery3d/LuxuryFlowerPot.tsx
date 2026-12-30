'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getBotanicalLeafTextures, getPlasterWallTextures } from './proceduralTextures';

interface LuxuryFlowerPotProps {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
  bloomPalette?: 'blush-ivory' | 'champagne-cream';
  lowPower?: boolean;
}

interface FlowerGeoBundle {
  stoneGeo: THREE.BufferGeometry;
  brassGeo: THREE.BufferGeometry;
  soilGeo: THREE.BufferGeometry;
  stemsGeo: THREE.BufferGeometry;
  leavesGeo: THREE.BufferGeometry;
  petalGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  centersGeo: THREE.BufferGeometry;
}

let cachedBundle: FlowerGeoBundle | null = null;

function createCuppedPetalGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.062, 0.088, 6, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / 0.031;
    const ny = (y + 0.044) / 0.088;
    const widthCurve = Math.sin(Math.pow(ny, 0.65) * Math.PI * 0.92);
    const cupZ = (1 - nx * nx) * Math.sin(ny * Math.PI) * 0.016 - ny * ny * 0.012;
    pos.setXYZ(i, x * (0.25 + 0.95 * widthCurve), y + 0.044, cupZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function mergeTransformed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i += 1) {
    if (normalized[i] !== parts[i]) normalized[i].dispose();
    parts[i].dispose();
  }
  return merged || new THREE.BufferGeometry();
}

const LEAF_PLACEMENTS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}> = [
  { pos: [-0.09, 0.62, 0.08], rot: [0.75, 0.3, 0.55], scale: 0.14 },
  { pos: [0.1, 0.64, 0.07], rot: [0.68, -0.4, -0.58], scale: 0.145 },
  { pos: [-0.14, 0.74, -0.04], rot: [-0.55, 0.5, 0.65], scale: 0.135 },
  { pos: [0.13, 0.76, -0.06], rot: [-0.5, -0.3, -0.62], scale: 0.14 },
  { pos: [0.0, 0.66, 0.12], rot: [0.95, 0.1, 0.08], scale: 0.15 },
  { pos: [-0.04, 0.72, -0.11], rot: [-0.85, -0.2, 0.25], scale: 0.14 },
  { pos: [-0.12, 0.83, 0.04], rot: [0.45, 0.4, 0.45], scale: 0.125 },
  { pos: [0.11, 0.85, -0.02], rot: [-0.35, -0.5, -0.45], scale: 0.13 },
  { pos: [0.03, 0.89, 0.07], rot: [0.5, -0.2, -0.15], scale: 0.135 },
  { pos: [-0.05, 0.94, -0.02], rot: [-0.35, 0.3, 0.2], scale: 0.125 },
  { pos: [0.08, 0.58, -0.09], rot: [-0.75, -0.6, -0.45], scale: 0.135 },
  { pos: [-0.07, 0.56, -0.08], rot: [-0.78, 0.5, 0.48], scale: 0.135 },
];

const BLOOM_PLACEMENTS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  toneIdx: 0 | 1 | 2;
}> = [
  { pos: [0.03, 1.09, 0.05], rot: [0.22, 0.1, -0.08], scale: 1.08, toneIdx: 0 },
  { pos: [-0.11, 0.92, 0.06], rot: [0.35, -0.25, 0.38], scale: 0.96, toneIdx: 1 },
  { pos: [0.13, 0.96, -0.05], rot: [-0.28, 0.35, -0.35], scale: 1.0, toneIdx: 2 },
  { pos: [-0.14, 0.84, -0.08], rot: [-0.42, 0.4, 0.45], scale: 0.88, toneIdx: 0 },
  { pos: [0.15, 0.82, 0.1], rot: [0.48, -0.3, -0.42], scale: 0.92, toneIdx: 1 },
  { pos: [-0.03, 0.87, 0.09], rot: [0.58, 0.12, 0.1], scale: 0.86, toneIdx: 2 },
  { pos: [0.04, 0.93, -0.07], rot: [-0.45, -0.2, -0.14], scale: 0.85, toneIdx: 0 },
];

const PETAL_ANGLES = [0, 1, 2, 3, 4].map((k) => (k * Math.PI * 2) / 5);

const PALETTE_TONES: Record<NonNullable<LuxuryFlowerPotProps['bloomPalette']>, [string, string, string]> = {
  'blush-ivory': ['#FAF3E8', '#E9B9BD', '#F1D4C2'],
  'champagne-cream': ['#FCF7ED', '#EED3B3', '#E6B7B5'],
};

function getSharedFlowerGeoBundle(): FlowerGeoBundle {
  if (cachedBundle) return cachedBundle;

  // 1. Merged stone pad + sculpted urn
  const padGeo = new THREE.BoxGeometry(0.42, 0.014, 0.42);
  padGeo.translate(0, 0.009, 0);

  const urnPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.132, 0.0),
    new THREE.Vector2(0.162, 0.085),
    new THREE.Vector2(0.194, 0.22),
    new THREE.Vector2(0.188, 0.36),
    new THREE.Vector2(0.156, 0.445),
    new THREE.Vector2(0.17, 0.49),
    new THREE.Vector2(0.162, 0.505),
    new THREE.Vector2(0.136, 0.505),
    new THREE.Vector2(0.13, 0.46),
  ];
  const urnGeo = new THREE.LatheGeometry(urnPts, 28);
  urnGeo.translate(0, 0.016, 0);
  urnGeo.computeVertexNormals();
  const stoneGeo = mergeTransformed([padGeo, urnGeo]);

  // 2. Merged brass plinth reveal + base collar + neck ring
  const brassPad = new THREE.BoxGeometry(0.432, 0.006, 0.432);
  brassPad.translate(0, 0.003, 0);
  const brassBase = new THREE.CylinderGeometry(0.138, 0.142, 0.016, 24);
  brassBase.translate(0, 0.025, 0);
  const brassNeck = new THREE.TorusGeometry(0.16, 0.009, 10, 28);
  brassNeck.rotateX(Math.PI / 2);
  brassNeck.translate(0, 0.448, 0);
  const brassGeo = mergeTransformed([brassPad, brassBase, brassNeck]);

  // 3. Soil disc
  const soilGeo = new THREE.CircleGeometry(0.134, 20);
  soilGeo.rotateX(-Math.PI / 2);
  soilGeo.translate(0, 0.472, 0);

  // 4. Merged curved stems
  const stemDefs = [
    [new THREE.Vector3(0, 0.46, 0), new THREE.Vector3(-0.04, 0.68, 0.02), new THREE.Vector3(-0.11, 0.92, 0.06)],
    [new THREE.Vector3(0, 0.46, 0), new THREE.Vector3(0.05, 0.72, -0.03), new THREE.Vector3(0.13, 0.96, -0.05)],
    [new THREE.Vector3(0, 0.46, 0), new THREE.Vector3(0.01, 0.78, 0.04), new THREE.Vector3(0.03, 1.09, 0.05)],
    [new THREE.Vector3(0, 0.46, 0), new THREE.Vector3(-0.06, 0.66, -0.05), new THREE.Vector3(-0.14, 0.84, -0.08)],
    [new THREE.Vector3(0, 0.46, 0), new THREE.Vector3(0.06, 0.65, 0.06), new THREE.Vector3(0.15, 0.82, 0.1)],
  ];
  const stemsGeo = mergeTransformed(
    stemDefs.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0085, 6, false))
  );

  // 5. Merged alpha-cut botanical leaves
  const baseLeaf = new THREE.PlaneGeometry(1, 1);
  const dummyObj = new THREE.Object3D();
  const leafParts = LEAF_PLACEMENTS.map((l) => {
    dummyObj.position.set(l.pos[0], l.pos[1], l.pos[2]);
    dummyObj.rotation.set(l.rot[0], l.rot[1], l.rot[2]);
    dummyObj.scale.set(l.scale, l.scale * 1.48, l.scale);
    dummyObj.updateMatrix();
    const g = baseLeaf.clone();
    g.applyMatrix4(dummyObj.matrix);
    return g;
  });
  baseLeaf.dispose();
  const leavesGeo = mergeTransformed(leafParts);

  // 6 & 7. Merged petals per tone + merged golden centers (58 -> 9 draw calls per pot)
  const basePetal = createCuppedPetalGeometry();
  const baseCenter = new THREE.SphereGeometry(0.017, 10, 8);
  const petalBuckets: [THREE.BufferGeometry[], THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], [], []];
  const centerParts: THREE.BufferGeometry[] = [];

  const parentObj = new THREE.Object3D();
  const angleObj = new THREE.Object3D();
  const tiltObj = new THREE.Object3D();
  parentObj.add(angleObj);
  angleObj.add(tiltObj);

  for (const bloom of BLOOM_PLACEMENTS) {
    parentObj.position.set(bloom.pos[0], bloom.pos[1], bloom.pos[2]);
    parentObj.rotation.set(bloom.rot[0], bloom.rot[1], bloom.rot[2]);
    parentObj.scale.setScalar(bloom.scale);

    for (const angle of PETAL_ANGLES) {
      angleObj.rotation.set(0, angle, 0);
      tiltObj.position.set(0, 0, 0);
      tiltObj.rotation.set(0.92, 0, 0);
      parentObj.updateMatrixWorld(true);
      const p = basePetal.clone();
      p.applyMatrix4(tiltObj.matrixWorld);
      petalBuckets[bloom.toneIdx].push(p);
    }

    angleObj.rotation.set(0, 0, 0);
    tiltObj.position.set(0, 0.012, 0);
    tiltObj.rotation.set(0, 0, 0);
    parentObj.updateMatrixWorld(true);
    const c = baseCenter.clone();
    c.applyMatrix4(tiltObj.matrixWorld);
    centerParts.push(c);
  }
  basePetal.dispose();
  baseCenter.dispose();

  const petalGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] = [
    mergeTransformed(petalBuckets[0]),
    mergeTransformed(petalBuckets[1]),
    mergeTransformed(petalBuckets[2]),
  ];
  const centersGeo = mergeTransformed(centerParts);

  cachedBundle = { stoneGeo, brassGeo, soilGeo, stemsGeo, leavesGeo, petalGeos, centersGeo };
  return cachedBundle;
}

/**
 * Luxury travertine & champagne-brass floral urn arrangement with merged GPU-efficient
 * geometry (9 draw calls per pot) flanking Living Room & Showroom Gallery sofas.
 */
export function LuxuryFlowerPot({
  position,
  scale = 1,
  rotationY = 0,
  bloomPalette = 'blush-ivory',
  lowPower = false,
}: LuxuryFlowerPotProps) {
  const bundle = useMemo(() => getSharedFlowerGeoBundle(), []);
  const plasterTex = useMemo(() => getPlasterWallTextures(1, 1), []);
  const leafTextures = useMemo(() => getBotanicalLeafTextures(), []);
  const tones = PALETTE_TONES[bloomPalette];

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={bundle.stoneGeo} castShadow={!lowPower} receiveShadow={!lowPower}>
        <meshStandardMaterial
          map={plasterTex.map}
          bumpMap={plasterTex.bumpMap}
          bumpScale={0.003}
          color="#EDE4D5"
          roughness={0.68}
          metalness={0.04}
        />
      </mesh>
      <mesh geometry={bundle.brassGeo}>
        <meshStandardMaterial
          color="#C9A65B"
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh geometry={bundle.soilGeo}>
        <meshStandardMaterial color="#2E231A" roughness={0.96} />
      </mesh>
      <mesh geometry={bundle.stemsGeo} castShadow={!lowPower}>
        <meshStandardMaterial color="#46583A" roughness={0.86} />
      </mesh>
      <mesh geometry={bundle.leavesGeo} castShadow={!lowPower}>
        <meshStandardMaterial
          map={leafTextures.map}
          alphaMap={leafTextures.alphaMap}
          transparent
          alphaTest={0.36}
          roughness={0.68}
          side={THREE.DoubleSide}
        />
      </mesh>
      {bundle.petalGeos.map((pGeo, idx) => (
        <mesh key={`petal-tone-${idx}`} geometry={pGeo} castShadow={!lowPower}>
          <meshStandardMaterial
            color={tones[idx]}
            emissive={tones[idx]}
            emissiveIntensity={0.07}
            roughness={0.58}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      <mesh geometry={bundle.centersGeo}>
        <meshStandardMaterial
          color="#E7B34B"
          emissive="#D99B30"
          emissiveIntensity={0.14}
          roughness={0.5}
        />
      </mesh>
    </group>
  );
}
