'use client';

import React, { useState } from 'react';
import { Check, Share2, MessageCircle } from 'lucide-react';
import { useStoryArtStore } from '@/store/useStore';

interface ShareArtworkActionsProps {
  title: string;
  priceText?: string;
  path: string;
}

/** Provides one-click Copy Link and WhatsApp sharing for canvas artworks and live auction lots. */
export function ShareArtworkActions({ title, priceText, path }: ShareArtworkActionsProps) {
  const [copied, setCopied] = useState(false);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const buildShareUrl = () => {
    if (typeof window === 'undefined') return path;
    return `${window.location.origin}${path}`;
  };

  const handleCopyLink = async () => {
    const shareUrl = buildShareUrl();
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${title} — STORY ART`,
          text: priceText ? `${title} (${priceText}) on STORY ART` : `${title} on STORY ART`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fall back cleanly to clipboard copy when native share is dismissed or unsupported
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushToast({ title: 'Link copied to share', variant: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ title: 'Copy unavailable on this browser', variant: 'error' });
    }
  };

  const handleWhatsAppShare = () => {
    const shareUrl = buildShareUrl();
    const text = `Check out "${title}"${priceText ? ` (${priceText})` : ''} on STORY ART:\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        onClick={() => void handleCopyLink()}
        className="inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-border bg-white px-2.5 font-medium text-brown transition-colors hover:border-brown hover:bg-champagne/40"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-sage" /> : <Share2 className="h-3.5 w-3.5" />}
        <span>{copied ? 'Copied' : 'Share Link'}</span>
      </button>
      <button
        type="button"
        onClick={handleWhatsAppShare}
        className="inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-[#168F49]/35 bg-[#EBF9F0] px-2.5 font-medium text-[#166534] transition-colors hover:bg-[#DCF4E5]"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        <span>Share on WhatsApp</span>
      </button>
    </div>
  );
}
