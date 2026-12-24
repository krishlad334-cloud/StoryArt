import React from 'react';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';

export default function AdminLoading() {
  return (
    <StoryArtLoader
      fullScreen
      label="Loading Admin Studio..."
      sublabel="Synchronizing inventory, orders, and auction telemetry"
    />
  );
}
