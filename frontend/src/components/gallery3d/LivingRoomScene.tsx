'use client';

import React, { useMemo } from 'react';
import {
  getCanvasWeaveTextures,
  getMarbleTextures,
  getPlasterWallTextures,
  getWoodPlankTextures,
} from './proceduralTextures';

/**
 * Scene 1 Architectural Environment: Sunlit Luxury Living Room
 * Focal empty cream plaster wall sits at z=0 (x: -4.4..+2.6),
 * bordered by a wide travertine portal (x: +2.6..+5.8) opening cleanly into the Gallery wing.
 */
export function LivingRoomScene({ lowPower = false }: { lowPower?: boolean }) {
  const wood = useMemo(() => getWoodPlankTextures(5, 5), []);
  const plaster = useMemo(() => getPlasterWallTextures(3, 2), []);
  const marble = useMemo(() => getMarbleTextures(2, 2), []);
  const sofaWeave = useMemo(() => getCanvasWeaveTextures('#EDE5D7', 8), []);
  const rugWeave = useMemo(() => getCanvasWeaveTextures('#DED4C3', 14), []);

  return (
    <group name="living-room-environment">
      {/* Main French Oak Living Room Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 5.2]} receiveShadow={!lowPower}>
        <planeGeometry args={[14.5, 11.2]} />
        <meshStandardMaterial
          map={wood.map}
          bumpMap={wood.bumpMap}
          bumpScale={0.012}
          roughnessMap={wood.roughnessMap}
          roughness={0.58}
          metalness={0.04}
        />
      </mesh>

      {/* Ceiling & Architectural Cove Over Living Room */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.65, 5.2]}>
        <planeGeometry args={[14.5, 11.2]} />
        <meshStandardMaterial color="#F8F4EC" roughness={0.95} />
      </mesh>

      {/* Primary Focal Empty Cream Wall (Left of Gallery Portal: x = -6.8 to +2.6, y = 0..4.65, z = 0) */}
      <mesh position={[-2.1, 2.325, 0]} receiveShadow={!lowPower}>
        <boxGeometry args={[9.4, 4.65, 0.24]} />
        <meshStandardMaterial
          map={plaster.map}
          bumpMap={plaster.bumpMap}
          bumpScale={0.006}
          color="#F5EFE3"
          roughness={0.92}
        />
      </mesh>

      {/* Subtle Architectural Oak Skirting & Wall Reveal Molding on Main Wall */}
      <mesh position={[-2.1, 0.08, 0.13]}>
        <boxGeometry args={[9.4, 0.16, 0.03]} />
        <meshStandardMaterial color="#D6C6AE" roughness={0.62} />
      </mesh>

      {/* Upper Lintel Header above the Open Travertine Gallery Portal (x: +2.6..+6.2) */}
      <mesh position={[4.4, 4.1, 0]}>
        <boxGeometry args={[3.6, 1.1, 0.28]} />
        <meshStandardMaterial
          map={plaster.map}
          color="#EFE7D8"
          roughness={0.9}
        />
      </mesh>

      {/* Travertine Portal Frame Pillars welcoming into Scene 3 Gallery */}
      <mesh position={[2.68, 1.85, 0]} castShadow receiveShadow={!lowPower}>
        <boxGeometry args={[0.18, 3.7, 0.34]} />
        <meshStandardMaterial map={marble.map} color="#E6DDD0" roughness={0.35} />
      </mesh>
      <mesh position={[5.95, 2.325, 0]}>
        <boxGeometry args={[2.2, 4.65, 0.28]} />
        <meshStandardMaterial map={plaster.map} color="#F3ECE0" roughness={0.92} />
      </mesh>

      {/* Right Perimeter Wall */}
      <mesh position={[7.0, 2.325, 5.2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow={!lowPower}>
        <planeGeometry args={[11.2, 4.65]} />
        <meshStandardMaterial map={plaster.map} color="#F1EAD9" roughness={0.92} />
      </mesh>

      {/* Back Enclosure Behind Camera Starting View */}
      <mesh position={[0, 2.325, 10.7]}>
        <planeGeometry args={[14.5, 4.65]} />
        <meshStandardMaterial color="#EFE8D9" roughness={0.95} />
      </mesh>

      {/* Left Sunlit Window Wall (Piers + Large Floor-to-Ceiling Daylight Window Opening) */}
      <group position={[-6.8, 0, 5.2]} rotation={[0, Math.PI / 2, 0]}>
        {/* Lower Window Sill / Apron */}
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[11.2, 0.5, 0.25]} />
          <meshStandardMaterial color="#F2EADF" roughness={0.9} />
        </mesh>
        {/* Front & Rear Window Piers */}
        <mesh position={[-4.2, 2.325, 0]}>
          <boxGeometry args={[2.8, 4.65, 0.26]} />
          <meshStandardMaterial map={plaster.map} color="#F2EADF" roughness={0.92} />
        </mesh>
        <mesh position={[4.2, 2.325, 0]}>
          <boxGeometry args={[2.8, 4.65, 0.26]} />
          <meshStandardMaterial map={plaster.map} color="#F2EADF" roughness={0.92} />
        </mesh>
        {/* Upper Header */}
        <mesh position={[0, 4.35, 0]}>
          <boxGeometry args={[6.0, 0.65, 0.26]} />
          <meshStandardMaterial color="#F2EADF" roughness={0.92} />
        </mesh>

        {/* Sunlit Exterior Sky Glow Plane */}
        <mesh position={[0, 2.3, -0.35]}>
          <planeGeometry args={[6.4, 3.8]} />
          <meshBasicMaterial color="#FFFDF7" />
        </mesh>

        {/* Slim Charcoal Architectural Window Mullions */}
        {[-1.5, 0, 1.5].map((mx) => (
          <mesh key={mx} position={[mx, 2.3, 0.02]}>
            <boxGeometry args={[0.045, 3.65, 0.06]} />
            <meshStandardMaterial color="#2A2F2C" roughness={0.45} metalness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 2.95, 0.02]}>
          <boxGeometry args={[5.8, 0.045, 0.06]} />
          <meshStandardMaterial color="#2A2F2C" roughness={0.45} metalness={0.35} />
        </mesh>
      </group>

      {/* Soft Sunlit Window Light Patches Cast Across the Cream Wall & Oak Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.2, 0.004, 4.4]}>
        <planeGeometry args={[5.2, 3.4]} />
        <meshBasicMaterial color="#FFF4DC" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Large Woven Cream Area Rug */}
      <mesh position={[-0.35, 0.012, 4.85]} receiveShadow={!lowPower}>
        <boxGeometry args={[4.4, 0.022, 3.2]} />
        <meshStandardMaterial
          map={rugWeave.map}
          bumpMap={rugWeave.bumpMap}
          bumpScale={0.018}
          color="#E5DCCB"
          roughness={0.95}
        />
      </mesh>

      {/* Modern Minimalist Luxury Bouclé Sofa (Facing Empty Showcase Wall at z=0) */}
      <group position={[-0.35, 0, 5.75]}>
        {/* Sculpted Walnut Recessed Plinth */}
        <mesh position={[0, 0.09, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[3.15, 0.14, 1.02]} />
          <meshStandardMaterial color="#4A3524" roughness={0.55} />
        </mesh>
        {/* Main Upholstered Base Deck */}
        <mesh position={[0, 0.28, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[3.28, 0.26, 1.08]} />
          <meshStandardMaterial
            map={sofaWeave.map}
            bumpMap={sofaWeave.bumpMap}
            bumpScale={0.012}
            color="#EFE7D8"
            roughness={0.92}
          />
        </mesh>
        {/* Two Wide Seat Cushions */}
        {[-0.78, 0.78].map((cx) => (
          <mesh key={cx} position={[cx, 0.46, -0.05]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[1.52, 0.16, 0.92]} />
            <meshStandardMaterial
              map={sofaWeave.map}
              bumpMap={sofaWeave.bumpMap}
              bumpScale={0.012}
              color="#F4EDE0"
              roughness={0.92}
            />
          </mesh>
        ))}
        {/* Low Architectural Backrest Facing Camera Opening View */}
        <mesh position={[0, 0.62, 0.44]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[3.28, 0.48, 0.22]} />
          <meshStandardMaterial
            map={sofaWeave.map}
            bumpMap={sofaWeave.bumpMap}
            bumpScale={0.012}
            color="#ECE3D3"
            roughness={0.92}
          />
        </mesh>
        {/* Wide Track Armrests */}
        {[-1.53, 1.53].map((ax) => (
          <mesh key={ax} position={[ax, 0.52, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
            <boxGeometry args={[0.24, 0.36, 1.08]} />
            <meshStandardMaterial
              map={sofaWeave.map}
              color="#EAE0CF"
              roughness={0.92}
            />
          </mesh>
        ))}
        {/* Accent Sage & Clay Throw Pillows */}
        <mesh position={[-1.22, 0.66, 0.22]} rotation={[0.18, 0.25, -0.15]} castShadow={!lowPower}>
          <boxGeometry args={[0.42, 0.38, 0.14]} />
          <meshStandardMaterial color="#8FA89B" roughness={0.92} />
        </mesh>
        <mesh position={[1.22, 0.66, 0.22]} rotation={[0.18, -0.25, 0.15]} castShadow={!lowPower}>
          <boxGeometry args={[0.42, 0.38, 0.14]} />
          <meshStandardMaterial color="#B89070" roughness={0.92} />
        </mesh>
      </group>

      {/* Low Sculptural Travertine & Oak Coffee Table */}
      <group position={[-0.35, 0, 4.15]}>
        <mesh position={[0, 0.34, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[1.45, 0.06, 0.78]} />
          <meshStandardMaterial map={marble.map} color="#ECE4D6" roughness={0.42} />
        </mesh>
        {[-0.45, 0.45].map((lx) => (
          <mesh key={lx} position={[lx, 0.17, 0]} castShadow={!lowPower}>
            <cylinderGeometry args={[0.14, 0.16, 0.32, 20]} />
            <meshStandardMaterial map={marble.map} color="#E2D8C8" roughness={0.48} />
          </mesh>
        ))}
        {/* Coffee Table Stacked Art Monograph & Minimal Ceramic Vessel */}
        <mesh position={[-0.32, 0.39, 0.04]} rotation={[0, 0.12, 0]}>
          <boxGeometry args={[0.34, 0.035, 0.25]} />
          <meshStandardMaterial color="#183D34" roughness={0.7} />
        </mesh>
        <mesh position={[-0.31, 0.422, 0.04]} rotation={[0, 0.04, 0]}>
          <boxGeometry args={[0.3, 0.025, 0.22]} />
          <meshStandardMaterial color="#F7F2E7" roughness={0.8} />
        </mesh>
        <mesh position={[0.28, 0.46, -0.06]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.065, 0.095, 0.2, 20]} />
          <meshStandardMaterial color="#C8B9A6" roughness={0.62} />
        </mesh>
      </group>

      {/* Minimalist Architectural Console Credenza Beneath the Showcase Wall (z=0.32) */}
      <group position={[-0.3, 0, 0.34]}>
        <mesh position={[0, 0.56, 0]} castShadow={!lowPower} receiveShadow={!lowPower}>
          <boxGeometry args={[2.55, 0.34, 0.42]} />
          <meshStandardMaterial color="#4A3525" roughness={0.5} />
        </mesh>
        {/* Slim Matte Brass Credenza Legs */}
        {[
          [-1.12, -0.14],
          [1.12, -0.14],
          [-1.12, 0.14],
          [1.12, 0.14],
        ].map(([lx, lz], idx) => (
          <mesh key={idx} position={[lx, 0.195, lz]}>
            <cylinderGeometry args={[0.016, 0.016, 0.39, 12]} />
            <meshStandardMaterial color="#B89B66" metalness={0.72} roughness={0.32} />
          </mesh>
        ))}
        {/* Minimalist Sculptural Stone Vase on Left Edge */}
        <mesh position={[-0.95, 0.84, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.055, 0.085, 0.22, 18]} />
          <meshStandardMaterial color="#E5DCCB" roughness={0.65} />
        </mesh>
      </group>

      {/* Minimalist Brushed Brass Arc Floor Lamp near Sofa Corner */}
      <group position={[1.9, 0, 5.2]}>
        <mesh position={[0, 0.025, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.05, 24]} />
          <meshStandardMaterial color="#232220" roughness={0.4} metalness={0.4} />
        </mesh>
        {/* Vertical stem meeting brass elbow cleanly at y = 1.78 */}
        <mesh position={[0, 0.91, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 1.74, 12]} />
          <meshStandardMaterial color="#B89B66" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Solid brass elbow joint */}
        <mesh position={[0, 1.78, 0]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshStandardMaterial color="#B89B66" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Cantilevered arm flush between [0, 1.78, 0] and [-0.318, 2.022, 0] */}
        <mesh position={[-0.159, 1.901, 0]} rotation={[0, 0, 0.92]}>
          <cylinderGeometry args={[0.015, 0.015, 0.4, 12]} />
          <meshStandardMaterial color="#B89B66" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Pendant stem suspending linen shade cleanly from cantilevered tip */}
        <mesh position={[-0.318, 1.961, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.122, 10]} />
          <meshStandardMaterial color="#B89B66" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[-0.318, 1.84, 0]}>
          <cylinderGeometry args={[0.16, 0.22, 0.22, 24]} />
          <meshStandardMaterial
            color="#FBF6EA"
            emissive="#FFE7BE"
            emissiveIntensity={0.45}
            roughness={0.85}
          />
        </mesh>
      </group>

      {/* Potted Architectural Plant near Sunlit Window */}
      <group position={[-4.9, 0, 1.3]}>
        <mesh position={[0, 0.28, 0]} castShadow={!lowPower}>
          <cylinderGeometry args={[0.26, 0.2, 0.56, 20]} />
          <meshStandardMaterial color="#D8CCBA" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.95, 0]} castShadow={!lowPower}>
          <sphereGeometry args={[0.38, 16, 14]} />
          <meshStandardMaterial color="#2D4A3A" roughness={0.86} />
        </mesh>
        <mesh position={[0.2, 1.38, 0.08]} castShadow={!lowPower}>
          <sphereGeometry args={[0.28, 14, 12]} />
          <meshStandardMaterial color="#365745" roughness={0.86} />
        </mesh>
        <mesh position={[-0.18, 1.24, -0.1]} castShadow={!lowPower}>
          <sphereGeometry args={[0.24, 14, 12]} />
          <meshStandardMaterial color="#254031" roughness={0.86} />
        </mesh>
      </group>
    </group>
  );
}
