'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import { GallerySelect } from '@/components/ui/GallerySelect';
import { Button, Input, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { BRAND_INFO } from '@/lib/siteConfig';
import { useStoryArtStore } from '@/store/useStore';

export default function ContactPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [inquiryType, setInquiryType] = useState('general');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const user = useStoryArtStore((s) => s.user);
  const pushToast = useStoryArtStore((s) => s.pushToast);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast({
        title: 'Sign in required',
        description: 'Please sign in to send an inquiry to our gallery curators.',
        variant: 'default',
      });
      router.push('/login?redirect=%2Fcontact');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, inquiryType, subject, message }),
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      pushToast({ title: 'Message received by our gallery curators', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Submission failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gallery-container py-12 sm:py-16">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-terracotta">
            Gallery Concierge
          </p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-brown sm:text-5xl">
            Get in Touch
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-brown-muted sm:text-base">
            Need help choosing a canvas, understanding product details, or tracking an order? Our
            team is here to help.
          </p>

          <div className="mt-8 space-y-5 text-sm text-brown">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-terracotta" />
              <div>
                <div className="font-semibold">STORY ART Flagship Atelier</div>
                <div className="text-brown-muted">
                  18 Rope Walk Lane, Kala Ghoda, Fort, Mumbai 400001
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 text-terracotta" />
              <div>
                <div className="font-semibold">Email</div>
                <div className="text-brown-muted">{BRAND_INFO.email}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 text-terracotta" />
              <div>
                <div className="font-semibold">Atelier Telephone</div>
                <div className="text-brown-muted">{BRAND_INFO.phone} (WhatsApp)</div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {submitted ? (
            <div className="rounded-[4px] border border-sage bg-white p-10 text-center shadow-card">
              <CheckCircle2 className="mx-auto h-10 w-10 text-terracotta" />
              <h2 className="mt-4 font-serif text-3xl text-brown">Thank You for Writing to Us</h2>
              <p className="mt-2 text-sm text-brown-muted">
                Your inquiry has been logged and assigned to a STORY ART curator. Expect a personal
                response within one business day.
              </p>
              <Button onClick={() => setSubmitted(false)} variant="outline" className="mt-6">
                Send Another Inquiry
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-[4px] border border-border bg-white p-6 shadow-card sm:p-8"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-brown">Full Name *</label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-brown">Email *</label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-brown">Phone</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-brown">Inquiry Type</label>
                  <GallerySelect
                    value={inquiryType}
                    onChange={(val) => setInquiryType(val)}
                    ariaLabel="Inquiry Type"
                    options={[
                      { value: 'general', label: 'General Curatorial Inquiry' },
                      { value: 'order_support', label: 'Order Support' },
                      { value: 'wholesale', label: 'Interior Designer Trade Program' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-brown">Subject *</label>
                <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-brown">Message *</label>
                <Textarea
                  required
                  minLength={10}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your space, artwork dimensions, or inquiry..."
                />
              </div>

              <Button type="submit" disabled={submitting} size="lg" className="w-full sm:w-auto">
                {submitting ? 'Sending...' : 'Send Message'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
