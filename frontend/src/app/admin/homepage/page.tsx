'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useStoryArtStore } from '@/store/useStore';
import { HomepageSection } from '@/types';

export default function AdminHomepagePage() {
  const [sections, setSections] = useState<HomepageSection[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const load = () => {
    apiFetch<HomepageSection[]>('/admin/homepage')
      .then((res) => setSections(res.data))
      .catch((err) =>
        pushToast({
          title: 'Could not load homepage sections',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        })
      );
  };

  useEffect(() => {
    load();
  }, []);

  const updateLocal = (id: string, patch: Partial<HomepageSection>) => {
    setSections((prev) => prev.map((s) => (s._id === id ? { ...s, ...patch } : s)));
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
      pushToast({ title: `Updated "${sec.sectionKey}" on storefront`, variant: 'success' });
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

  return (
    <div className="space-y-4">
      <div className="rounded-[4px] border border-border bg-white p-4 text-xs text-brown-muted">
        Changes saved here immediately update the live public STORY ART homepage sections, titles,
        visibility, and section order without modifying source code.
      </div>

      {sections.map((sec) => (
        <div
          key={sec._id}
          className="space-y-4 rounded-[4px] border border-border bg-white p-4 shadow-card text-xs sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="champagne">{sec.sectionKey}</Badge>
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
              <Button
                size="sm"
                className="w-full sm:w-auto"
                disabled={savingId === sec._id}
                onClick={() => void handleSave(sec)}
              >
                <Save className="h-3.5 w-3.5" /> Save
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
        </div>
      ))}
    </div>
  );
}
