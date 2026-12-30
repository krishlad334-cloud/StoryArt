'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImagePlus,
  Images,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { resolveImageUrl } from '@/lib/utils';
import { useStoryArtStore } from '@/store/useStore';
import { HomepageSection, HomepageSectionContent } from '@/types';

const CONTENT_EDITOR_TYPES = new Set([
  'announcement',
  'hero',
  'featured_collections',
  'wall_art',
  'custom_frame_promo',
  'auction_highlight',
  'why_choose_us',
  'testimonials',
  'social_gallery',
  'newsletter',
]);

export default function AdminHomepagePage() {
  const [sections, setSections] = useState<HomepageSection[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [newSection, setNewSection] = useState({
    sectionKey: '',
    sectionType: 'hero',
    title: '',
    subtitle: '',
    displayOrder: 0,
    isVisible: true,
  });
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = useCallback(() => {
    apiFetch<HomepageSection[]>('/admin/homepage')
      .then((res) => setSections(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load homepage sections',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateLocal = (id: string, patch: Partial<HomepageSection>) => {
    setSections((prev) => prev.map((s) => (s._id === id ? { ...s, ...patch } : s)));
  };

  const updateContent = (id: string, contentPatch: Partial<HomepageSectionContent>) => {
    setSections((prev) =>
      prev.map((s) =>
        s._id === id ? { ...s, content: { ...(s.content || {}), ...contentPatch } } : s
      )
    );
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleImageUpload = async (
    file: File | undefined,
    uploadToken: string,
    onUrlReady: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingKey(uploadToken);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch<{ url: string }>('/uploads/admin-media', {
        method: 'POST',
        body: fd,
      });
      onUrlReady(res.data.url);
      pushToast({ title: 'Homepage image uploaded', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Image upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async (sec: HomepageSection) => {
    setSavingId(sec._id);
    try {
      await apiFetch(`/admin/homepage/${sec._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: sec.title,
          subtitle: sec.subtitle,
          displayOrder: Number(sec.displayOrder),
          isVisible: sec.isVisible,
          content: sec.content,
        }),
      });
      pushToast({ title: `Updated "${sec.sectionKey}" on live storefront`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSection.sectionKey.trim()) return;
    setCreating(true);
    try {
      await apiFetch('/admin/homepage', {
        method: 'POST',
        body: JSON.stringify({
          sectionKey: newSection.sectionKey.trim(),
          sectionType: newSection.sectionType,
          title: newSection.title.trim(),
          subtitle: newSection.subtitle.trim(),
          displayOrder: Number(newSection.displayOrder) || 0,
          isVisible: newSection.isVisible,
        }),
      });
      setNewSection({
        sectionKey: '',
        sectionType: 'hero',
        title: '',
        subtitle: '',
        displayOrder: sections.length + 1,
        isVisible: true,
      });
      load();
      pushToast({ title: 'Homepage section created', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Create failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteSection = async (sec: HomepageSection) => {
    if (!window.confirm(`Delete homepage section "${sec.sectionKey}"?`)) return;
    try {
      await apiFetch(`/admin/homepage/${sec._id}`, { method: 'DELETE' });
      load();
      pushToast({ title: 'Section deleted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const visibleCount = sections.filter((s) => s.isVisible).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-brown-muted">
          <p className="font-semibold text-brown">
            Live Storefront CMS · {visibleCount} of {sections.length} section(s) visible
          </p>
          <p className="mt-0.5">
            Changes saved here immediately update headings, copy, imagery, visibility, and section order on the main website.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link href="/admin/gallery">
            <Button size="sm" variant="secondary" className="w-full sm:w-auto">
              <Images className="h-3.5 w-3.5" /> 3D Luxury Gallery Walls
            </Button>
          </Link>
          <Link href="/" target="_blank">
            <Button size="sm" variant="outline" className="w-full sm:w-auto">
              <ExternalLink className="h-3.5 w-3.5" /> Preview Storefront
            </Button>
          </Link>
        </div>
      </div>

      <form
        onSubmit={handleCreateSection}
        className="grid gap-3 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card sm:grid-cols-6 sm:items-end"
      >
        <div>
          <label className="mb-1 block font-medium text-brown">Section Key *</label>
          <Input
            required
            placeholder="e.g. final_gallery"
            value={newSection.sectionKey}
            onChange={(e) => setNewSection((p) => ({ ...p, sectionKey: e.target.value }))}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-brown">Type *</label>
          <Input
            required
            placeholder="hero / announcement"
            value={newSection.sectionType}
            onChange={(e) => setNewSection((p) => ({ ...p, sectionType: e.target.value }))}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-brown">Heading</label>
          <Input
            placeholder="Section heading"
            value={newSection.title}
            onChange={(e) => setNewSection((p) => ({ ...p, title: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block font-medium text-brown">Subtitle</label>
          <Input
            placeholder="Section subtitle"
            value={newSection.subtitle}
            onChange={(e) => setNewSection((p) => ({ ...p, subtitle: e.target.value }))}
          />
        </div>
        <Button type="submit" size="sm" disabled={creating}>
          <Plus className="h-3.5 w-3.5" /> {creating ? 'Adding...' : 'Add Section'}
        </Button>
      </form>

      {sections.map((sec) => {
        const hasContentEditor = CONTENT_EDITOR_TYPES.has(sec.sectionType);
        const isExpanded = Boolean(expandedIds[sec._id]);

        return (
          <div
            key={sec._id}
            className="space-y-4 rounded-[4px] border border-border bg-white p-4 text-xs shadow-card sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={sec.isVisible ? 'sage' : 'champagne'}>{sec.sectionKey}</Badge>
                <span className="text-brown-muted">Type: {sec.sectionType}</span>
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
                <label className="flex items-center gap-1.5 font-medium text-brown">
                  <input
                    type="checkbox"
                    checked={sec.isVisible}
                    onChange={(e) => updateLocal(sec._id, { isVisible: e.target.checked })}
                  />
                  Visible
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-brown-muted">Order:</span>
                  <input
                    type="number"
                    value={sec.displayOrder}
                    onChange={(e) =>
                      updateLocal(sec._id, { displayOrder: Number(e.target.value) })
                    }
                    className="h-8 w-16 rounded-[3px] border border-border px-2 text-center"
                  />
                </div>
                {hasContentEditor && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toggleExpanded(sec._id)}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" /> Hide Media &amp; CTA
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" /> Edit Media &amp; CTA
                      </>
                    )}
                  </Button>
                )}
                <Button
                  size="sm"
                  className="w-full sm:w-auto"
                  disabled={savingId === sec._id}
                  onClick={() => void handleSave(sec)}
                >
                  <Save className="h-3.5 w-3.5" /> {savingId === sec._id ? 'Saving...' : 'Save'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => void handleDeleteSection(sec)}
                  aria-label={`Delete ${sec.sectionKey}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-brown">Section Title</label>
                <Input
                  value={sec.title}
                  onChange={(e) => updateLocal(sec._id, { title: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-brown">Subtitle / Lead Copy</label>
                <Textarea
                  className="min-h-[44px]"
                  value={sec.subtitle || ''}
                  onChange={(e) => updateLocal(sec._id, { subtitle: e.target.value })}
                />
              </div>
            </div>

            {hasContentEditor && isExpanded && (
              <div className="space-y-4 rounded-[3px] border border-border/80 bg-ivory/60 p-4">
                {sec.sectionType === 'announcement' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-brown">CTA Button Label</label>
                      <Input
                        value={String(sec.content?.ctaText || '')}
                        onChange={(e) => updateContent(sec._id, { ctaText: e.target.value })}
                        placeholder="Enter Live Auction"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-brown">CTA Destination URL</label>
                      <Input
                        value={String(sec.content?.ctaLink || '')}
                        onChange={(e) => updateContent(sec._id, { ctaLink: e.target.value })}
                        placeholder="/auction"
                      />
                    </div>
                  </div>
                )}

                {sec.sectionType === 'hero' && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-medium text-brown">Eyebrow Label</label>
                        <Input
                          value={String(sec.content?.eyebrow || '')}
                          onChange={(e) => updateContent(sec._id, { eyebrow: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-brown">Primary CTA Label</label>
                        <Input
                          value={String(sec.content?.primaryCtaLabel || '')}
                          onChange={(e) =>
                            updateContent(sec._id, { primaryCtaLabel: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-brown">Primary CTA Link</label>
                        <Input
                          value={String(sec.content?.primaryCtaLink || '/shop')}
                          onChange={(e) =>
                            updateContent(sec._id, { primaryCtaLink: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-medium text-brown">Hero Feature Image URL</label>
                        <div className="flex gap-2">
                          <Input
                            value={String(sec.content?.heroImage || '')}
                            onChange={(e) => updateContent(sec._id, { heroImage: e.target.value })}
                            placeholder="https://... or /uploads/..."
                          />
                          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[3px] border border-border bg-white px-3 text-xs font-medium text-brown hover:bg-champagne/40">
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>{uploadingKey === `hero-${sec._id}` ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                void handleImageUpload(
                                  e.target.files?.[0],
                                  `hero-${sec._id}`,
                                  (url) => updateContent(sec._id, { heroImage: url })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-brown">Hero Caption</label>
                        <Input
                          value={String(sec.content?.heroCaption || '')}
                          onChange={(e) => updateContent(sec._id, { heroCaption: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {(sec.sectionType === 'wall_art' || sec.sectionType === 'custom_frame_promo') && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-medium text-brown">Feature Image URL</label>
                        <div className="flex gap-2">
                          <Input
                            value={String(sec.content?.image || sec.content?.highlightImage || '')}
                            onChange={(e) =>
                              updateContent(sec._id, {
                                image: e.target.value,
                                highlightImage: e.target.value,
                              })
                            }
                          />
                          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[3px] border border-border bg-white px-3 text-xs font-medium text-brown hover:bg-champagne/40">
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>{uploadingKey === `feature-${sec._id}` ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                void handleImageUpload(
                                  e.target.files?.[0],
                                  `feature-${sec._id}`,
                                  (url) =>
                                    updateContent(sec._id, { image: url, highlightImage: url })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                      <div className="flex items-end">
                        {(sec.content?.image || sec.content?.highlightImage) && (
                          <SafeImage
                            src={resolveImageUrl(
                              String(sec.content?.image || sec.content?.highlightImage),
                              sec.sectionKey
                            )}
                            fallbackSeed={sec.sectionKey}
                            alt={sec.title}
                            className="h-12 w-20 rounded-[3px] border border-border object-cover"
                          />
                        )}
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-medium text-brown">CTA Label</label>
                        <Input
                          value={String(sec.content?.ctaLabel || '')}
                          onChange={(e) => updateContent(sec._id, { ctaLabel: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-brown">CTA Link</label>
                        <Input
                          value={String(sec.content?.ctaLink || '')}
                          onChange={(e) => updateContent(sec._id, { ctaLink: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {sec.sectionType === 'auction_highlight' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-brown">CTA Label</label>
                      <Input
                        value={String(sec.content?.ctaLabel || '')}
                        onChange={(e) => updateContent(sec._id, { ctaLabel: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-brown">CTA Link</label>
                      <Input
                        value={String(sec.content?.ctaLink || '/auction')}
                        onChange={(e) => updateContent(sec._id, { ctaLink: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {sec.sectionType === 'newsletter' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-brown">Input Placeholder</label>
                      <Input
                        value={String(sec.content?.placeholder || '')}
                        onChange={(e) => updateContent(sec._id, { placeholder: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-brown">Subscribe Button Label</label>
                      <Input
                        value={String(sec.content?.buttonLabel || '')}
                        onChange={(e) => updateContent(sec._id, { buttonLabel: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {sec.sectionType === 'featured_collections' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-brown">Collection Feature Cards</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateContent(sec._id, {
                            items: [
                              ...(sec.content?.items || []),
                              {
                                title: 'New Curated Series',
                                description: 'Explore bespoke unframed canvases.',
                                image: '/images/canvas-earth-horizon.jpg',
                                href: '/shop?category=canvas-art',
                              },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Card
                      </Button>
                    </div>
                    {(sec.content?.items || []).map((item, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2.5 rounded-[3px] border border-border bg-white p-3 sm:grid-cols-2"
                      >
                        <Input
                          placeholder="Card Title"
                          value={item.title}
                          onChange={(e) => {
                            const next = [...(sec.content?.items || [])];
                            next[idx] = { ...item, title: e.target.value };
                            updateContent(sec._id, { items: next });
                          }}
                        />
                        <Input
                          placeholder="Destination Link (/shop?...)"
                          value={item.href}
                          onChange={(e) => {
                            const next = [...(sec.content?.items || [])];
                            next[idx] = { ...item, href: e.target.value };
                            updateContent(sec._id, { items: next });
                          }}
                        />
                        <Input
                          placeholder="Image URL"
                          value={item.image}
                          onChange={(e) => {
                            const next = [...(sec.content?.items || [])];
                            next[idx] = { ...item, image: e.target.value };
                            updateContent(sec._id, { items: next });
                          }}
                        />
                        <div className="flex gap-2">
                          <Input
                            placeholder="Description"
                            value={item.description}
                            onChange={(e) => {
                              const next = [...(sec.content?.items || [])];
                              next[idx] = { ...item, description: e.target.value };
                              updateContent(sec._id, { items: next });
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              const next = (sec.content?.items || []).filter((_, i) => i !== idx);
                              updateContent(sec._id, { items: next });
                            }}
                            aria-label="Remove collection card"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {sec.sectionType === 'why_choose_us' && (
                  <div className="space-y-3">
                    <span className="block font-semibold text-brown">Atelier Pillars (01–04)</span>
                    {(sec.content?.pillars || []).map((pillar, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2.5 rounded-[3px] border border-border bg-white p-3 sm:grid-cols-2"
                      >
                        <Input
                          placeholder="Pillar Title"
                          value={pillar.title}
                          onChange={(e) => {
                            const next = [...(sec.content?.pillars || [])];
                            next[idx] = { ...pillar, title: e.target.value };
                            updateContent(sec._id, { pillars: next });
                          }}
                        />
                        <Input
                          placeholder="Pillar Description"
                          value={pillar.description}
                          onChange={(e) => {
                            const next = [...(sec.content?.pillars || [])];
                            next[idx] = { ...pillar, description: e.target.value };
                            updateContent(sec._id, { pillars: next });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {sec.sectionType === 'testimonials' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-brown">Collector Quotes</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateContent(sec._id, {
                            quotes: [
                              ...(sec.content?.quotes || []),
                              { quote: '', author: 'Collector', location: 'India' },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Quote
                      </Button>
                    </div>
                    {(sec.content?.quotes || []).map((q, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2.5 rounded-[3px] border border-border bg-white p-3 sm:grid-cols-12"
                      >
                        <div className="sm:col-span-6">
                          <Input
                            placeholder="Testimonial Quote"
                            value={q.quote}
                            onChange={(e) => {
                              const next = [...(sec.content?.quotes || [])];
                              next[idx] = { ...q, quote: e.target.value };
                              updateContent(sec._id, { quotes: next });
                            }}
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <Input
                            placeholder="Author"
                            value={q.author}
                            onChange={(e) => {
                              const next = [...(sec.content?.quotes || [])];
                              next[idx] = { ...q, author: e.target.value };
                              updateContent(sec._id, { quotes: next });
                            }}
                          />
                        </div>
                        <div className="flex gap-2 sm:col-span-3">
                          <Input
                            placeholder="City"
                            value={q.location}
                            onChange={(e) => {
                              const next = [...(sec.content?.quotes || [])];
                              next[idx] = { ...q, location: e.target.value };
                              updateContent(sec._id, { quotes: next });
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              const next = (sec.content?.quotes || []).filter((_, i) => i !== idx);
                              updateContent(sec._id, { quotes: next });
                            }}
                            aria-label="Remove testimonial"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {sec.sectionType === 'social_gallery' && (
                  <div className="space-y-3">
                    <span className="block font-semibold text-brown">Collector Spaces Gallery Images</span>
                    {(sec.content?.images || []).map((img, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2.5 rounded-[3px] border border-border bg-white p-3 sm:grid-cols-2"
                      >
                        <Input
                          placeholder="Image URL"
                          value={img.src}
                          onChange={(e) => {
                            const next = [...(sec.content?.images || [])];
                            next[idx] = { ...img, src: e.target.value };
                            updateContent(sec._id, { images: next });
                          }}
                        />
                        <Input
                          placeholder="Caption"
                          value={img.caption}
                          onChange={(e) => {
                            const next = [...(sec.content?.images || [])];
                            next[idx] = { ...img, caption: e.target.value };
                            updateContent(sec._id, { images: next });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
