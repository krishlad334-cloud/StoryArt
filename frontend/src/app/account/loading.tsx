import React from 'react';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';

export default function AccountLoading() {
  return (
    <StoryArtLoader
      fullScreen
      label="Loading Collector Account..."
      sublabel="Fetching your orders, auctions, and saved artworks"
    />
  );
}
