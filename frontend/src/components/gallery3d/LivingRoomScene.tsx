'use client';

import React from 'react';
import { RoomEnvironment } from './RoomEnvironment';
import { SofaModel } from './SofaModel';

interface LivingRoomSceneProps {
  lowPower?: boolean;
}

/**
 * Scene 1: Sunlit Modern Luxury Living Room faithfully composing the architectural
 * RoomEnvironment and the foreground L / U-shaped cream SofaModel facing the open showcase wall.
 */
export function LivingRoomScene({ lowPower = false }: LivingRoomSceneProps) {
  return (
    <group name="luxury-living-room">
      <RoomEnvironment lowPower={lowPower} />
      <SofaModel lowPower={lowPower} />
    </group>
  );
}
