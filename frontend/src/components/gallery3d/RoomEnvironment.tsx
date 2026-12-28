'use client';

import React, { useMemo } from 'react';
import {
  getCanvasWeaveTextures,
  getCoveGlowTexture,
  getOutdoorFoliageTexture,
  getPlasterWallTextures,
  getSunlitWindowBeamTexture,
  getWoodPlankTextures,
} from './proceduralTextures';

interface RoomEnvironmentProps {
  lowPower?: boolean;
}

const CURTAIN_PLEATS = Array.from({ length: 18 }, (_, i) => i);
const SHEER_PANELS = Array.from({ length: 24 }, (_, i) => i);
const CLOSET_PANELS = [-0.65, -2.15, -3.65, -5.15];

/**
 * Recreates the exact modern luxury living room envelope from the primary visual reference:
 * wide cream plaster central wall, linear recessed ceiling cove LED lighting, left hallway
 * corridor with flush matte cabinetry panels, full-height black aluminum sliding windows on
 * the right with layered heavy beige drapes + floor-to-ceiling transparent sheer curtains,
 * golden afternoon window sunlight & shadow streaks, natural oak planks, brass linen drum floor
 * lamp on the left, tall sculptural branches on the right, and foreground indoor foliage.
 */
export function RoomEnvironment({ lowPower = false }: RoomEnvironmentProps) {
  const oakFloor = useMemo(() => getWoodPlankTextures(6, 5), []);
  const wallPlaster = useMemo(() => getPlasterWallTextures(5, 2), []);
  const rugWeave = useMemo(() => getCanvasWeaveTextures('#EBE3D4', 18), []);
  const sunBeamTexture = useMemo(() => getSunlitWindowBeamTexture(), []);
  const coveGlowTexture = useMemo(() => getCoveGlowTexture(), []);
  const outdoorTexture = useMemo(() => getOutdoorFoliageTexture(), []);

  return (
    <group name="room-environment">
      {/* Wide-Plank Natural Honey Oak Flooring across Living Room & Left Hallway */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.2, 0, 3.8]}
        receiveShadow={!lowPower}
      >
        <planeGeometry args={[12.8, 15.6]} />
        <meshStandardMaterial
          map={oakFloor.map}
          bumpMap={oakFloor.bumpMap}
          bumpScale={0.006}
          roughnessMap={oakFloor.roughnessMap}
          roughness={0.58}
          metalness={0.04}
        />
      </mesh>

      {/* Large Woven Cream / Oatmeal Rectangular Area Rug Under Sectional */}
      <mesh position={[0.78, 0.011, 2.75]} receiveShadow={!lowPower}>
        <boxGeometry args={[5.8, 0.02, 4.3]} />
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.018}
          color="#EAE1D1"
          roughness={0.96}
        />
      </mesh>

      {/* Primary Empty Central Feature Wall (x: -2.85 to +5.35, z = 0) */}
      <mesh position={[1.25, 1.88, -0.09]} receiveShadow={!lowPower}>
        <boxGeometry args={[8.25, 3.76, 0.18]} />
        <meshStandardMaterial
          map={wallPlaster.map}
          bumpMap={wallPlaster.bumpMap}
          bumpScale={0.005}
          color="#EFE6D8"
          roughness={0.9}
        />
      </mesh>

      {/* Architectural Diagonal Afternoon Window Sunlight & Subtle Foliage Shadows on Right Side of Central Wall */}
      <mesh position={[2.2, 1.85, 0.012]}>
        <planeGeometry args={[5.8, 3.55]} />
        <meshBasicMaterial
          map={sunBeamTexture}
          transparent
          opacity={0.82}
          depthWrite={false}
        />
      </mesh>

      {/* Soft Recessed LED Cove Down-Wash Glow Along Top Edge of Central Feature Wall */}
      <mesh position={[1.2, 3.22, 0.015]}>
        <planeGeometry args={[7.8, 0.92]} />
        <meshBasicMaterial map={coveGlowTexture} transparent opacity={0.86} depthWrite={false} />
      </mesh>

      {/* Linear Emissive LED Cove Light Channel in Recessed Ceiling Gap */}
      <mesh position={[1.2, 3.7, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.9, 0.1]} />
        <meshBasicMaterial color="#FFF3DC" />
      </mesh>
      <mesh position={[4.95, 3.7, 3.2]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[6.1, 0.09]} />
        <meshBasicMaterial color="#FFF3DC" />
      </mesh>

      {/* Drop Ceiling Architectural Bulkhead Stopping 0.18m Before Central & Window Walls for Cove Reveal */}
      <mesh position={[1.05, 3.69, 4.65]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.9, 8.95]} />
        <meshStandardMaterial color="#F3ECE0" roughness={0.92} />
      </mesh>
      {/* Left Corridor Drop Ceiling & Downlights */}
      <mesh position={[-4.05, 3.62, 1.4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, 13.8]} />
        <meshStandardMaterial color="#EDE4D5" roughness={0.92} />
      </mesh>
      {[-1.5, 0.8].map((dz) => (
        <mesh key={dz} position={[-3.8, 3.605, dz]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.065, 16]} />
          <meshBasicMaterial color="#FFF6E2" />
        </mesh>
      ))}
      {/* Subtle Living Room Ceiling Pinhole Spotlights */}
      {[
        [-0.35, 0.55],
        [1.2, 0.55],
        [2.75, 0.55],
        [4.15, 0.6],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, 3.682, lz]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.042, 14]} />
          <meshBasicMaterial color="#FFF8E8" />
        </mesh>
      ))}

      {/* LEFT SIDE ARCHITECTURE: Corridor Opening + Full-Height Flush Taupe-Beige Cabinetry Wall */}
      {/* Far left wall behind panels (x = -5.18) extending back into left gallery entrance */}
      <mesh position={[-5.18, 1.88, 1.4]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.18, 3.76, 15.8]} />
        <meshStandardMaterial color="#DFD3C1" roughness={0.78} />
      </mesh>
      {/* 4 Full-Height Flush Beige Closet Doors on Left Wall */}
      {CLOSET_PANELS.map((pz, idx) => (
        <group key={idx} position={[-5.07, 1.72, pz + 4.4]}>
          <mesh receiveShadow={!lowPower}>
            <boxGeometry args={[0.04, 3.38, 1.42]} />
            <meshStandardMaterial color="#D9CBB7" roughness={0.68} />
          </mesh>
          {/* Thin Black Minimal Vertical Door Handle Pull */}
          <mesh position={[0.028, -0.25, idx % 2 === 0 ? 0.56 : -0.56]}>
            <boxGeometry args={[0.014, 0.24, 0.022]} />
            <meshStandardMaterial color="#1E201F" roughness={0.4} metalness={0.4} />
          </mesh>
        </group>
      ))}
      {/* Slim Linear Ceiling HVAC Slot Diffuser Above Left Cabinetry */}
      <mesh position={[-4.82, 3.602, 2.2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.08, 4.8]} />
        <meshBasicMaterial color="#232220" />
      </mesh>

      {/* Recessed Hallway Return Wall Backing Living Room Left Side (x = -2.85, z: 0..-5.8) -> Connects into Art Gallery */}
      <mesh position={[-2.78, 1.88, -2.95]} receiveShadow={!lowPower}>
        <boxGeometry args={[0.18, 3.76, 5.9]} />
        <meshStandardMaterial
          map={wallPlaster.map}
          color="#E5DAC7"
          roughness={0.9}
        />
      </mesh>

      {/* RIGHT SIDE: Floor-to-Ceiling Black Aluminum Sliding Doors, Sheer Curtains & Sunny Exterior */}
      {/* Slim Dark Charcoal Mullion Frame Top/Bottom/Vertical Posts */}
      <mesh position={[5.28, 3.69, 4.8]}>
        <boxGeometry args={[0.08, 0.08, 9.6]} />
        <meshStandardMaterial color="#1F2220" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[5.28, 0.02, 4.8]}>
        <boxGeometry args={[0.08, 0.04, 9.6]} />
        <meshStandardMaterial color="#1F2220" metalness={0.6} roughness={0.35} />
      </mesh>
      {[0.08, 2.8, 5.6, 8.4].map((mz) => (
        <mesh key={mz} position={[5.28, 1.86, mz]}>
          <boxGeometry args={[0.06, 3.72, 0.065]} />
          <meshStandardMaterial color="#1E211F" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {/* Clear Architectural Window Glass */}
      <mesh position={[5.28, 1.86, 4.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[9.2, 3.68]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.14}
          roughness={0.08}
          reflectivity={0.65}
          depthWrite={false}
        />
      </mesh>

      {/* Sun-Washed Exterior Patio Deck & Sunny Foliage Trees Backdrop */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8.2, -0.02, 4.5]}>
        <planeGeometry args={[6.0, 12.0]} />
        <meshStandardMaterial color="#C8BCAA" roughness={0.75} />
      </mesh>
      <mesh position={[9.4, 2.2, 4.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[12.5, 5.6]} />
        <meshBasicMaterial map={outdoorTexture} />
      </mesh>

      {/* Outer Heavy Warm Taupe Linen Pleated Curtain Stack Along Right Back Wall */}
      <group position={[4.95, 1.86, 0.72]}>
        {CURTAIN_PLEATS.map((idx) => (
          <mesh
            key={idx}
            position={[Math.sin(idx * 0.9) * 0.035, 0, (idx - 8.5) * 0.062]}
            castShadow={!lowPower}
          >
            <cylinderGeometry args={[0.036, 0.038, 3.72, 8]} />
            <meshStandardMaterial color="#C7B69E" roughness={0.94} />
          </mesh>
        ))}
      </group>

      {/* Full-Height Semi-Transparent White Sheer Curtains Spanning Right Sliding Glass Doors */}
      <group position={[5.12, 1.86, 4.85]}>
        {SHEER_PANELS.map((idx) => (
          <mesh
            key={idx}
            position={[Math.sin(idx * 0.75) * 0.024, 0, (idx - 11.5) * 0.3]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.34, 3.72]} />
            <meshStandardMaterial
              color="#FFFDF8"
              emissive="#FFF8E8"
              emissiveIntensity={0.22}
              transparent
              opacity={0.46}
              roughness={0.96}
              side={2}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* RIGHT-SIDE SUNLIGHT CAST INTO THE LIVING ROOM */}
      <directionalLight
        position={[11.2, 4.6, 3.8]}
        intensity={1.95}
        color="#FFF0D2"
        castShadow={!lowPower}
        shadow-mapSize={[lowPower ? 512 : 1024, lowPower ? 512 : 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={5}
        shadow-camera-bottom={-3}
      />

      {/* Warm Sunlight Beam Falling on the Right Floor Plank Edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.6, 0.023, 3.4]}>
        <planeGeometry args={[3.4, 5.4]} />
        <meshBasicMaterial color="#FFF4DC" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* FLOOR LAMP ON LEFT SIDE BEHIND L-SECTIONAL CORNER (Slim Brass Pole + Cream Linen Drum Shade) */}
      <group position={[-2.18, 0, 0.78]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 0.036, 20]} />
          <meshStandardMaterial color="#8F7750" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 1.82, 12]} />
          <meshStandardMaterial color="#B59867" metalness={0.76} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.25, 0.27, 0.3, 24]} />
          <meshStandardMaterial
            color="#F5EBD7"
            emissive="#FFE1B2"
            emissiveIntensity={0.62}
            roughness={0.86}
          />
        </mesh>
        <pointLight
          position={[0, 1.78, 0.1]}
          color="#FFDCA8"
          intensity={1.15}
          distance={4.5}
          decay={2}
        />
      </group>

      {/* BACK RIGHT CORNER: Sculptural Natural Twigs & Foliage in Tall Ceramic Floor Vase */}
      <group position={[4.05, 0, 0.74]}>
        <mesh position={[0, 0.32, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.09, 0.14, 0.64, 18]} />
          <meshStandardMaterial color="#6F5B48" roughness={0.55} metalness={0.15} />
        </mesh>
        {[
          [0, 1.05, 0, 0.18, 0.14, 1.1],
          [-0.14, 1.24, 0.06, -0.34, 0.26, 0.98],
          [0.18, 1.28, -0.05, 0.28, -0.32, 0.94],
          [-0.08, 1.48, -0.08, 0.2, 0.42, 0.76],
          [0.24, 1.46, 0.1, -0.22, -0.4, 0.74],
        ].map(([bx, by, bz, rx, rz, len], idx) => (
          <group key={idx} position={[bx, by, bz]} rotation={[rx, 0, rz]}>
            <mesh>
              <cylinderGeometry args={[0.008, 0.015, len, 7]} />
              <meshStandardMaterial color="#4D3D30" roughness={0.85} />
            </mesh>
            <mesh position={[0, len * 0.4, 0]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshStandardMaterial color="#4E6248" roughness={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* FOREGROUND LEFT EDGE: Indoor Potted Leaf Plant by Wardrobe Corridor */}
      <group position={[-4.55, 0, 4.55]}>
        <mesh position={[0, 0.26, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.24, 0.19, 0.52, 18]} />
          <meshStandardMaterial color="#DDD2C2" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.025, 0.032, 0.72, 8]} />
          <meshStandardMaterial color="#594738" roughness={0.9} />
        </mesh>
        {[
          [0, 1.18, 0, 0.34],
          [-0.22, 1.36, 0.12, 0.26],
          [0.2, 1.45, -0.08, 0.28],
          [0.06, 1.66, 0.06, 0.24],
        ].map(([fx, fy, fz, rad], idx) => (
          <mesh key={idx} position={[fx, fy, fz]} castShadow={!lowPower}>
            <sphereGeometry args={[rad, 12, 10]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#3E5B42' : '#4C6C4D'}
              roughness={0.86}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
