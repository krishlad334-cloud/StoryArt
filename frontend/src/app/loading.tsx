import React from 'react';
import { StoryArtLoader } from '@/components/ui/StoryArtLoader';

export default function RootLoading() {
  return (
    <StoryArtLoader
      fullScreen
      label="Opening STORY ART..."
      sublabel="Preparing canvas artworks and gallery collections"
    />
  );
}
