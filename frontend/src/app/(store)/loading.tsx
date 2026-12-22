import React from 'react';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';

export default function StoreLoading() {
  return (
    <StoryArtLoader
      label="Loading Canvas Gallery..."
      sublabel="Fetching artworks, editions, and live auctions"
    />
  );
}
