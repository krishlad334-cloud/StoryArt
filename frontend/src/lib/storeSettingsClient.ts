'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from './api';
import { BRAND_INFO } from './siteConfig';

export interface PublicStoreSettings {
  brandName: string;
  brandTagline: string;
  legalName: string;
  gstin?: string;
  hsnCode?: string;
  whatsappNumber?: string;
  freeShippingThreshold: number;
  defaultShippingFee: number;
  codMaxOrderAmount: number;
}

const DEFAULT_PUBLIC_SETTINGS: PublicStoreSettings = {
  brandName: BRAND_INFO.shortName,
  brandTagline: 'Canvas Art For Your Home · Every Frame Tells a Story',
  legalName: BRAND_INFO.studioName,
  freeShippingThreshold: 2999,
  defaultShippingFee: 199,
  codMaxOrderAmount: 0,
};

let cachedSettings: PublicStoreSettings | null = null;
let cachedAt = 0;
let inflightSettings: Promise<PublicStoreSettings> | null = null;

export async function fetchPublicStoreSettings(): Promise<PublicStoreSettings> {
  if (cachedSettings && Date.now() - cachedAt < 30_000) {
    return cachedSettings;
  }
  if (inflightSettings) return inflightSettings;

  inflightSettings = apiFetch<{
    settings?: Array<{ key: string; value: unknown }>;
  }>('/settings')
    .then((res) => {
      const list = Array.isArray(res.data?.settings) ? res.data.settings : [];
      const map = new Map(list.map((item) => [item.key, item.value]));

      const rawGstin = String(map.get('studio_gstin') || '').trim().toUpperCase();
      const rawHsn = String(map.get('studio_hsn_code') || '').trim();
      const rawWhatsapp = String(map.get('whatsapp_number') || '').replace(/[^0-9]/g, '');
      const freeThresh = Number(map.get('free_shipping_threshold'));
      const shipFee = Number(map.get('default_shipping_fee'));
      const codCap = Number(map.get('cod_max_order_amount'));

      const parsed: PublicStoreSettings = {
        brandName: String(map.get('brand_name') || '').trim() || DEFAULT_PUBLIC_SETTINGS.brandName,
        brandTagline:
          String(map.get('brand_tagline') || '').trim() || DEFAULT_PUBLIC_SETTINGS.brandTagline,
        legalName:
          String(map.get('studio_legal_name') || '').trim() || DEFAULT_PUBLIC_SETTINGS.legalName,
        ...(rawGstin ? { gstin: rawGstin } : {}),
        ...(rawHsn ? { hsnCode: rawHsn } : {}),
        ...(rawWhatsapp ? { whatsappNumber: rawWhatsapp } : {}),
        freeShippingThreshold:
          Number.isFinite(freeThresh) && freeThresh >= 0
            ? freeThresh
            : DEFAULT_PUBLIC_SETTINGS.freeShippingThreshold,
        defaultShippingFee:
          Number.isFinite(shipFee) && shipFee >= 0
            ? shipFee
            : DEFAULT_PUBLIC_SETTINGS.defaultShippingFee,
        codMaxOrderAmount: Number.isFinite(codCap) && codCap > 0 ? Math.round(codCap) : 0,
      };
      cachedSettings = parsed;
      cachedAt = Date.now();
      return parsed;
    })
    .catch(() => DEFAULT_PUBLIC_SETTINGS)
    .finally(() => {
      inflightSettings = null;
    });

  return inflightSettings;
}

export function usePublicStoreSettings(): PublicStoreSettings {
  const [settings, setSettings] = useState<PublicStoreSettings>(
    () => cachedSettings || DEFAULT_PUBLIC_SETTINGS
  );

  useEffect(() => {
    let active = true;
    void fetchPublicStoreSettings().then((resolved) => {
      if (active) setSettings(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  return settings;
}
