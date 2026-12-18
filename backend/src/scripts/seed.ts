import bcrypt from 'bcryptjs';
import fs from 'fs/promises';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { Address } from '../models/Address';
import { Auction } from '../models/Auction';
import { Bid } from '../models/Bid';
import { Category } from '../models/Category';
import { Coupon } from '../models/Coupon';
import { DigitalAsset } from '../models/DigitalAsset';
import { HomepageSection } from '../models/HomepageSection';
import { Order } from '../models/Order';
import { Payment } from '../models/Payment';
import { Product } from '../models/Product';
import { Review } from '../models/Review';
import { Setting } from '../models/Setting';
import { User } from '../models/User';
import { savePrivateDigitalFile } from '../services/digitalStorageService';

const createPrintableSvgMaster = (title: string, accentHex: string): Buffer => {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="3200" viewBox="0 0 2400 3200">
  <rect width="2400" height="3200" fill="#F8F4EC"/>
  <rect x="180" y="180" width="2040" height="2840" fill="none" stroke="#675548" stroke-width="6"/>
  <rect x="260" y="260" width="1880" height="2360" fill="#FFFFFF" stroke="#E8D8C5" stroke-width="4"/>
  <circle cx="1200" cy="1280" r="520" fill="${accentHex}" opacity="0.85"/>
  <path d="M520 2250 Q1200 1650 1880 2250 Z" fill="#675548" opacity="0.9"/>
  <text x="1200" y="2820" text-anchor="middle" font-family="Georgia, serif" font-size="68" fill="#675548" letter-spacing="10">STORY ART ARCHIVAL PRINT</text>
  <text x="1200" y="2910" text-anchor="middle" font-family="Arial, sans-serif" font-size="36" fill="#8C7B6E">${title}</text>
</svg>`;
  return Buffer.from(svg, 'utf-8');
};

export const seedDatabase = async (skipDisconnect = false) => {
  if (env.isProd) {
    throw new Error(
      'The demo seed is disabled in production. Create an administrator with the create-admin command and manage the catalog from the Admin Panel.'
    );
  }

  if (!skipDisconnect) {
    await connectDatabase();
  }

  console.log('[Seed] Initializing STORY ART curated catalog, auctions & users...');

  const adminPass = await bcrypt.hash('StoryArtAdmin!2026', env.bcryptRounds);
  const collectorPass = await bcrypt.hash('Collector!2026', env.bcryptRounds);

  const superAdmin = await User.findOneAndUpdate(
    { email: 'admin@storyart.gallery' },
    {
      $setOnInsert: {
        name: 'Aarav Mehta (Chief Curator)',
        email: 'admin@storyart.gallery',
        mobile: '+91 98200 11223',
        passwordHash: adminPass,
        role: 'super_admin',
        accountStatus: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { email: 'curator@storyart.gallery' },
    {
      $setOnInsert: {
        name: 'Rhea Kapoor (Product Curator)',
        email: 'curator@storyart.gallery',
        mobile: '+91 98200 22334',
        passwordHash: adminPass,
        role: 'product_manager',
        accountStatus: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  const collector1 = await User.findOneAndUpdate(
    { email: 'collector@storyart.gallery' },
    {
      $setOnInsert: {
        name: 'Meera Nair',
        email: 'collector@storyart.gallery',
        mobile: '+91 98111 44556',
        passwordHash: collectorPass,
        role: 'customer',
        accountStatus: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  const collector2 = await User.findOneAndUpdate(
    { email: 'ananya@storyart.gallery' },
    {
      $setOnInsert: {
        name: 'Ananya Deshmukh',
        email: 'ananya@storyart.gallery',
        mobile: '+91 98222 77889',
        passwordHash: collectorPass,
        role: 'customer',
        accountStatus: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  // Default Collector Address
  const addrCount = await Address.countDocuments({ user: collector1._id });
  if (addrCount === 0) {
    await Address.create({
      user: collector1._id,
      label: 'Studio Residence',
      fullName: 'Meera Nair',
      phone: '+91 98111 44556',
      line1: '14 Pali Hill Heritage Apartments',
      line2: 'Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400050',
      country: 'India',
      isDefaultShipping: true,
      isDefaultBilling: true,
    });
  }

  // Categories
  const categoryDefinitions = [
    { name: 'Wall Art', slug: 'wall-art', image: '/images/canvas-art/hero-room.svg', displayOrder: 1, description: 'Unframed, gallery-wrapped canvas art made to bring warmth and character to your walls.' },
    { name: 'Wooden Frames', slug: 'wooden-frames', image: '/images/impasto-terracotta-oak.jpg', displayOrder: 2, description: 'Hand-finished American walnut, white oak, and ash timber frames.' },
    { name: 'Metal Frames', slug: 'metal-frames', image: '/images/botanical-sage-brass.jpg', displayOrder: 3, description: 'Brushed champagne brass and architectural anodized aluminum profiles.' },
    { name: 'Acrylic Frames', slug: 'acrylic-frames', image: '/images/acrylic-geometric-brass.jpg', displayOrder: 4, description: 'Museum-grade optical crystal acrylic floating frames with brass standoffs.' },
    { name: 'Canvas Art', slug: 'canvas-art', image: '/images/canvas-art/abstract-earth.svg', displayOrder: 5, description: 'Gallery-wrapped canvas prints on a sturdy timber stretcher, with no external frame.' },
    { name: 'Abstract Canvas', slug: 'abstract-art', image: '/images/canvas-art/terracotta-horizon.svg', displayOrder: 6, description: 'Expressive abstract canvas art in earthy terracotta, raw umber, and warm ivory.' },
    { name: 'Nature Art', slug: 'nature-art', image: '/images/canvas-art/meadow.svg', displayOrder: 7, description: 'Botanical olive studies and tranquil mist-covered landscapes.' },
    { name: 'Vintage Art', slug: 'vintage-art', image: '/images/canvas-art/meadow.svg', displayOrder: 8, description: 'Quiet landscapes and nostalgic tones on gallery-wrapped canvas.' },
    { name: 'Modern Art', slug: 'modern-art', image: '/images/canvas-art/abstract-earth.svg', displayOrder: 9, description: 'Contemporary geometry, warm minimalism, and spatial forms on canvas.' },
    { name: 'Digital Templates', slug: 'digital-templates', image: '/images/digital-templates-flatlay.jpg', displayOrder: 10, description: 'Instant high-resolution 300 DPI printable gallery artworks and templates.' },
    { name: 'Personalized Frames', slug: 'personalized-frames', image: '/images/custom-frame-studio.jpg', displayOrder: 11, description: 'Upload your cherished memories and bespoke-frame them with museum mats.' },
    { name: 'Premium Collection', slug: 'premium-collection', image: '/images/canvas-art/terracotta-horizon.svg', displayOrder: 12, description: 'Flagship canvas artworks selected by our lead curators.' },
    { name: 'Limited Edition Collection', slug: 'limited-edition', image: '/images/canvas-art/botanical.svg', displayOrder: 13, description: 'Small-batch canvas artworks selected by our curators.' },
  ];

  const categoryMap = new Map<string, any>();
  for (const def of categoryDefinitions) {
    const cat = await Category.findOneAndUpdate(
      { slug: def.slug },
      { $set: def },
      { upsert: true, new: true }
    );
    categoryMap.set(def.slug, cat);
  }

  // Digital Master Files in Private Vault (disk + durable MongoDB inline backup)
  const existingAsset1 = await DigitalAsset.findOne({ title: 'Nordic Arch Minimalist Print Bundle' }).select('+inlineData');
  let asset1 = existingAsset1;
  if (!asset1) {
    const saved1 = await savePrivateDigitalFile(
      createPrintableSvgMaster('Nordic Arch Minimalist Triptych (300 DPI)', '#D8A878'),
      'nordic-arch-minimalist-triptych.svg'
    );
    asset1 = await DigitalAsset.create({
      title: 'Nordic Arch Minimalist Print Bundle',
      storageType: 'local_private',
      storageKey: saved1.storageKey,
      originalFilename: 'nordic-arch-minimalist-triptych.svg',
      mimeType: 'image/svg+xml',
      fileFormat: 'Scalable Vector SVG + Print-Ready Master (300 DPI)',
      dimensionsLabel: '24 × 36 in (Scalable Unlimited DPI)',
      fileSizeBytes: saved1.fileSizeBytes,
      inlineData: saved1.inlineData,
      licenseType: 'personal',
      defaultDownloadLimit: 5,
      defaultExpiryDays: 45,
      version: '2.0',
    });
  } else if (existingAsset1 && !existingAsset1.inlineData) {
    const saved1 = await savePrivateDigitalFile(
      createPrintableSvgMaster('Nordic Arch Minimalist Triptych (300 DPI)', '#D8A878'),
      'nordic-arch-minimalist-triptych.svg'
    );
    await DigitalAsset.updateOne(
      { _id: existingAsset1._id },
      { $set: { inlineData: saved1.inlineData, storageKey: saved1.storageKey, fileSizeBytes: saved1.fileSizeBytes } }
    );
  }

  const existingAsset2 = await DigitalAsset.findOne({ title: 'Sage Atelier Botanical Line Series' }).select('+inlineData');
  let asset2 = existingAsset2;
  if (!asset2) {
    const saved2 = await savePrivateDigitalFile(
      createPrintableSvgMaster('Sage Atelier Botanical Study (300 DPI)', '#A8B5A0'),
      'sage-atelier-botanical-study.svg'
    );
    asset2 = await DigitalAsset.create({
      title: 'Sage Atelier Botanical Line Series',
      storageType: 'local_private',
      storageKey: saved2.storageKey,
      originalFilename: 'sage-atelier-botanical-study.svg',
      mimeType: 'image/svg+xml',
      fileFormat: 'Scalable Vector SVG + Print-Ready Master (300 DPI)',
      dimensionsLabel: '18 × 24 in (Scalable Unlimited DPI)',
      fileSizeBytes: saved2.fileSizeBytes,
      inlineData: saved2.inlineData,
      licenseType: 'commercial_extended',
      licenseText:
        'Extended Studio License: Approved for residential, boutique hospitality, and interior staging print installations.',
      defaultDownloadLimit: 8,
      defaultExpiryDays: 90,
      version: '1.2',
    });
  } else if (existingAsset2 && !existingAsset2.inlineData) {
    const saved2 = await savePrivateDigitalFile(
      createPrintableSvgMaster('Sage Atelier Botanical Study (300 DPI)', '#A8B5A0'),
      'sage-atelier-botanical-study.svg'
    );
    await DigitalAsset.updateOne(
      { _id: existingAsset2._id },
      { $set: { inlineData: saved2.inlineData, storageKey: saved2.storageKey, fileSizeBytes: saved2.fileSizeBytes } }
    );
  }

  // Curated Products
  const productSeeds = [
    {
      title: 'Terracotta Horizon Impasto Canvas',
      slug: 'terracotta-horizon-impasto-canvas',
      shortDescription: 'Hand-textured terracotta and warm ivory impasto, printed on a gallery-wrapped canvas.',
      description:
        'Terracotta Horizon brings sculptural warmth to serene living spaces with layered mineral-pigment detail and a soft palette-knife texture. Printed on archival Belgian linen canvas, hand-stretched over a kiln-dried timber stretcher, and finished with clean wrapped edges. Supplied without an external picture frame.',
      productType: 'physical',
      category: categoryMap.get('abstract-art')._id,
      subcategory: categoryMap.get('canvas-art')._id,
      tags: ['impasto', 'terracotta', 'canvas', 'gallery wrap', 'bestseller'],
      images: [
        { url: '/images/canvas-art/terracotta-horizon.svg', alt: 'Unframed Terracotta Horizon impasto canvas artwork', isPrimary: true },
      ],
      basePrice: 6490,
      discountPrice: 5490,
      sku: 'SA-ABS-001',
      availableSizes: ['18x24 in', '24x36 in', '30x40 in'],
      materials: ['Belgian Linen Canvas', 'Kiln-dried timber stretcher'],
      colors: ['Terracotta', 'Warm Ivory'],
      orientation: 'square',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedEdition: false,
      soldCount: 42,
      ratingAvg: 4.9,
      ratingCount: 2,
      variants: [
        {
          sku: 'SA-ABS-001-1824-OAK',
          label: '18×24 in · Gallery Wrap',
          size: '18x24 in',
          color: 'Terracotta',
          material: 'Gallery-wrapped canvas',
          orientation: 'square',
          price: 6490,
          discountPrice: 5490,
          weightGrams: 1850,
          dimensionsCm: { length: 65, width: 50, height: 5 },
          totalStock: 18,
          availableStock: 14,
          reservedStock: 0,
          soldStock: 4,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-ABS-001-2436-OAK',
          label: '24×36 in · Gallery Wrap',
          size: '24x36 in',
          color: 'Terracotta',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 9200,
          discountPrice: 7990,
          weightGrams: 2900,
          dimensionsCm: { length: 95, width: 65, height: 5 },
          totalStock: 12,
          availableStock: 9,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 3,
          isActive: true,
        },
      ],
    },
    {
      title: 'Olive & Sage Botanical Giclée Print',
      slug: 'olive-sage-botanical-giclee-print',
      shortDescription: 'Archival cotton-rag botanical composition framed in brushed champagne brass with museum mat.',
      description:
        'Printed using twelve-color archival pigment inks on 310gsm Hahnemühle cotton rag. Finished with an acid-free 8-ply cream museum mat and an ultra-slim brushed champagne metal profile.',
      productType: 'physical',
      category: categoryMap.get('nature-art')._id,
      subcategory: categoryMap.get('metal-frames')._id,
      tags: ['botanical', 'sage green', 'champagne brass', 'metal frame'],
      images: [
        { url: '/images/botanical-sage-brass.jpg', alt: 'Olive and Sage Botanical Print in Champagne Metal Frame', isPrimary: true },
        { url: '/images/nature-misty-meadow.jpg', alt: 'Paired botanical gallery view' },
      ],
      basePrice: 4290,
      discountPrice: 3690,
      sku: 'SA-NAT-002',
      availableSizes: ['12x16 in', '18x24 in', '24x36 in'],
      materials: ['Brushed Champagne Metal', 'Cotton Rag Paper'],
      colors: ['Sage Green', 'Champagne Brass', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 38,
      ratingAvg: 4.8,
      ratingCount: 1,
      variants: [
        {
          sku: 'SA-NAT-002-1216-BRS',
          label: '12×16 in · Champagne Brass',
          size: '12x16 in',
          color: 'Champagne Brass',
          material: 'Brushed Champagne Metal',
          orientation: 'portrait',
          price: 4290,
          discountPrice: 3690,
          weightGrams: 1150,
          dimensionsCm: { length: 45, width: 35, height: 4 },
          totalStock: 24,
          availableStock: 20,
          reservedStock: 0,
          soldStock: 4,
          lowStockThreshold: 4,
          isActive: true,
        },
        {
          sku: 'SA-NAT-002-1824-BRS',
          label: '18×24 in · Champagne Brass',
          size: '18x24 in',
          color: 'Champagne Brass',
          material: 'Brushed Champagne Metal',
          orientation: 'portrait',
          price: 5890,
          discountPrice: 4990,
          weightGrams: 1650,
          dimensionsCm: { length: 65, width: 50, height: 4 },
          totalStock: 10,
          availableStock: 8,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 3,
          isActive: true,
        },
      ],
    },
    {
      title: 'Mediterranean Colonnade Vintage Etching',
      slug: 'mediterranean-colonnade-vintage-etching',
      shortDescription: 'Classical architectural ink study in a French-bevel mat and espresso walnut timber frame.',
      description:
        'Inspired by 19th-century European architectural folios, this finely cross-hatched colonnade study rests within a hand-cut French bevel cream mat and rich espresso-stained walnut molding.',
      productType: 'physical',
      category: categoryMap.get('vintage-art')._id,
      subcategory: categoryMap.get('wooden-frames')._id,
      tags: ['vintage', 'architecture', 'walnut frame', 'etching'],
      images: [
        { url: '/images/vintage-colonnade-walnut.jpg', alt: 'Vintage Mediterranean Colonnade in Dark Walnut Frame', isPrimary: true },
      ],
      basePrice: 5200,
      discountPrice: 4490,
      sku: 'SA-VIN-003',
      availableSizes: ['18x24 in', '24x36 in'],
      materials: ['American Walnut', 'Archival Cotton Rag'],
      colors: ['Espresso Walnut', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedEdition: false,
      soldCount: 29,
      variants: [
        {
          sku: 'SA-VIN-003-1824-WAL',
          label: '18×24 in · Espresso Walnut',
          size: '18x24 in',
          color: 'Espresso Walnut',
          material: 'American Walnut',
          orientation: 'portrait',
          price: 5200,
          discountPrice: 4490,
          weightGrams: 1750,
          dimensionsCm: { length: 64, width: 49, height: 4 },
          totalStock: 15,
          availableStock: 12,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 3,
          isActive: true,
        },
      ],
    },
    {
      title: 'Floating Acrylic Geometry — Ochre & Charcoal',
      slug: 'floating-acrylic-geometry-ochre-charcoal',
      shortDescription: 'Optical crystal-clear floating acrylic frame with solid brass corner standoffs.',
      description:
        'Museum-grade UV-filtering acrylic panels sandwich a warm contemporary gouache print, suspended cleanly off the wall with machined satin brass standoffs for effortless architectural clarity.',
      productType: 'physical',
      category: categoryMap.get('acrylic-frames')._id,
      subcategory: categoryMap.get('modern-art')._id,
      tags: ['acrylic', 'modern', 'brass standoffs', 'geometric'],
      images: [
        { url: '/images/acrylic-geometric-brass.jpg', alt: 'Floating Acrylic Geometric Frame with Brass Standoffs', isPrimary: true },
      ],
      basePrice: 5990,
      discountPrice: 5190,
      sku: 'SA-ACR-004',
      availableSizes: ['16x20 in', '24x30 in'],
      materials: ['Museum Clear Acrylic', 'Brushed Brass Hardware'],
      colors: ['Clear / Brass', 'Terracotta', 'Charcoal'],
      orientation: 'square',
      deliveryEstimateDays: '5-8 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 19,
      variants: [
        {
          sku: 'SA-ACR-004-1620-CLR',
          label: '16×20 in · Clear Acrylic & Brass',
          size: '16x20 in',
          color: 'Clear / Brass',
          material: 'Museum Clear Acrylic',
          orientation: 'square',
          price: 5990,
          discountPrice: 5190,
          weightGrams: 2100,
          dimensionsCm: { length: 55, width: 45, height: 3 },
          totalStock: 14,
          availableStock: 11,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Sovereign Gold-Leaf Silkscreen Edition (No. 14/50)',
      slug: 'sovereign-gold-leaf-silkscreen-limited',
      shortDescription: 'Signed & numbered limited edition silkscreen with genuine 24k gold-leaf accents in shadowbox oak.',
      description:
        'Strict edition of 50 prints worldwide. Hand-pulled silkscreen on deckle-edge Somerset cotton paper with applied 24k gold leaf, float-mounted inside a deep museum shadowbox white oak frame with signed provenance certificate.',
      productType: 'physical',
      category: categoryMap.get('limited-edition')._id,
      subcategory: categoryMap.get('premium-collection')._id,
      tags: ['limited edition', 'gold leaf', 'silkscreen', 'shadowbox'],
      images: [
        { url: '/images/limited-silkscreen-gold.jpg', alt: 'Limited Edition Gold Leaf Silkscreen in Oak Shadowbox', isPrimary: true },
      ],
      basePrice: 14900,
      discountPrice: 12900,
      sku: 'SA-LIM-005',
      availableSizes: ['24x32 in'],
      materials: ['Solid White Oak', '24k Gold Leaf & Cotton Rag'],
      colors: ['Natural Oak', 'Warm Gold', 'Charcoal'],
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days (Insured)',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: true,
      editionInfo: 'Signed & Hand-Numbered Edition of 50',
      soldCount: 14,
      variants: [
        {
          sku: 'SA-LIM-005-2432-OAK',
          label: '24×32 in · Signed Shadowbox Oak',
          size: '24x32 in',
          color: 'Natural Oak',
          material: 'Solid White Oak',
          orientation: 'portrait',
          price: 14900,
          discountPrice: 12900,
          weightGrams: 3100,
          dimensionsCm: { length: 86, width: 66, height: 6 },
          totalStock: 8,
          availableStock: 5,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Alpine Meadow Morning Landscape Print',
      slug: 'alpine-meadow-morning-landscape',
      shortDescription: 'Quiet morning mist over sage alpine hills framed in kiln-dried Nordic ash wood.',
      description:
        'A calming natural study printed at gallery resolution and housed in fine-grained Nordic ash wood behind anti-reflective museum glass.',
      productType: 'physical',
      category: categoryMap.get('nature-art')._id,
      subcategory: categoryMap.get('wall-art')._id,
      tags: ['nature', 'landscape', 'ash wood', 'sage'],
      images: [
        { url: '/images/nature-misty-meadow.jpg', alt: 'Alpine Meadow Print in Ash Wood Frame', isPrimary: true },
      ],
      basePrice: 4690,
      sku: 'SA-NAT-006',
      availableSizes: ['18x24 in', '24x36 in'],
      materials: ['Nordic Ash Wood', 'Museum Glass'],
      colors: ['Sage Green', 'Warm Ash', 'Morning Ivory'],
      orientation: 'landscape',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 25,
      variants: [
        {
          sku: 'SA-NAT-006-1824-ASH',
          label: '18×24 in · Nordic Ash',
          size: '18x24 in',
          color: 'Warm Ash',
          material: 'Nordic Ash Wood',
          orientation: 'landscape',
          price: 4690,
          weightGrams: 1700,
          dimensionsCm: { length: 64, width: 48, height: 4 },
          totalStock: 16,
          availableStock: 13,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 3,
          isActive: true,
        },
      ],
    },
    {
      title: 'Raw Linen & Sienna Earth Gallery Canvas',
      slug: 'raw-linen-sienna-earth-canvas',
      shortDescription: 'Minimalist raw linen texture with warm sienna relief on an unframed canvas.',
      description:
        'Woven linen texture meets warm sienna earth tones in this tactile modern statement. The archival print is gallery-wrapped over a kiln-dried timber stretcher, leaving the artwork clean and frame-free on every edge.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('wall-art')._id,
      tags: ['canvas', 'linen', 'sienna', 'minimalist'],
      images: [
        { url: '/images/canvas-art/abstract-earth.svg', alt: 'Unframed raw linen and sienna abstract canvas artwork', isPrimary: true },
      ],
      basePrice: 7490,
      discountPrice: 6490,
      sku: 'SA-CAN-007',
      availableSizes: ['24x30 in', '30x40 in'],
      materials: ['Raw Belgian Linen Canvas', 'Kiln-dried timber stretcher'],
      colors: ['Sienna', 'Warm Linen'],
      orientation: 'square',
      deliveryEstimateDays: '6-8 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 41,
      variants: [
        {
          sku: 'SA-CAN-007-2430-WAL',
          label: '24×30 in · Gallery Wrap',
          size: '24x30 in',
          color: 'Sienna',
          material: 'Gallery-wrapped canvas',
          orientation: 'square',
          price: 7490,
          discountPrice: 6490,
          weightGrams: 2450,
          dimensionsCm: { length: 80, width: 65, height: 5 },
          totalStock: 11,
          availableStock: 9,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Alpine Sunset Five-Panel Canvas Set',
      slug: 'alpine-sunset-five-panel-canvas',
      shortDescription: 'A golden sunset over alpine peaks and a still lake, presented as a five-panel canvas set.',
      description:
        'Bring the warmth of golden hour into your room with a panoramic mountain-and-lake landscape across five coordinated panels. Printed in rich colour on archival canvas and gallery-wrapped over kiln-dried timber stretcher bars. The supplied room image is styling inspiration; the canvas panels are delivered without external frames.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('wall-art')._id,
      tags: ['canvas', 'landscape', 'sunset', 'five-panel set', 'gallery wrap'],
      images: [
        {
          url: '/images/canvas-art/alpine-sunset-five-panel.jpeg',
          alt: 'Five-panel alpine sunset and lake canvas set displayed above a sofa',
          isPrimary: true,
        },
      ],
      basePrice: 14990,
      discountPrice: 12990,
      sku: 'SA-CAN-101',
      availableSizes: ['5-panel set · 48x24 in overall'],
      materials: ['Archival canvas', 'Kiln-dried timber stretcher bars'],
      colors: ['Sunset Gold', 'Alpine Blue', 'Forest Green'],
      orientation: 'landscape',
      deliveryEstimateDays: '6-8 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      status: 'published',
      variants: [
        {
          sku: 'SA-CAN-101-SET',
          label: 'Five-panel set · 48×24 in overall · gallery wrap',
          size: '5-panel set · 48x24 in overall',
          color: 'Sunset Gold',
          material: 'Gallery-wrapped canvas set',
          orientation: 'landscape',
          price: 14990,
          discountPrice: 12990,
          weightGrams: 6500,
          dimensionsCm: { length: 125, width: 65, height: 30 },
          totalStock: 10,
          availableStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Together at Golden Hour Canvas Duo',
      slug: 'together-golden-hour-canvas-duo',
      shortDescription: 'A warm, romantic pair of canvas photographs for a personal gallery wall.',
      description:
        'Two complementary golden-hour photographs bring a quiet, romantic feel to a bedroom or living space. Printed on archival canvas and gallery-wrapped over timber stretcher bars. The supplied room image is styling inspiration; the canvas panels are delivered without external frames.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('wall-art')._id,
      tags: ['canvas', 'photography', 'couple', 'two-panel set', 'gallery wrap'],
      images: [
        {
          url: '/images/canvas-art/golden-hour-canvas-duo.jpeg',
          alt: 'Two golden-hour couple photographs displayed as a canvas pair',
          isPrimary: true,
        },
      ],
      basePrice: 9990,
      discountPrice: 8490,
      sku: 'SA-CAN-102',
      availableSizes: ['2-panel set · 18x24 in each'],
      materials: ['Archival canvas', 'Kiln-dried timber stretcher bars'],
      colors: ['Warm Ivory', 'Soft Grey', 'Golden Brown'],
      orientation: 'landscape',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      status: 'published',
      variants: [
        {
          sku: 'SA-CAN-102-SET',
          label: 'Two-panel pair · 18×24 in each · gallery wrap',
          size: '2-panel set · 18x24 in each',
          color: 'Warm Ivory',
          material: 'Gallery-wrapped canvas set',
          orientation: 'landscape',
          price: 9990,
          discountPrice: 8490,
          weightGrams: 4200,
          dimensionsCm: { length: 105, width: 65, height: 14 },
          totalStock: 10,
          availableStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Soft Petal Abstract Canvas',
      slug: 'soft-petal-abstract-canvas',
      shortDescription: 'A gentle floral abstract in soft ivory, pale gold, and warm ochre.',
      description:
        'Oversized, softly layered petals and fine ochre lines create a calm statement piece for bedrooms, reading nooks, and light-filled living rooms. Printed on archival canvas and gallery-wrapped over a kiln-dried timber stretcher, with no external frame.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('nature-art')._id,
      tags: ['canvas', 'floral', 'abstract', 'soft neutral', 'gallery wrap'],
      images: [
        {
          url: '/images/canvas-art/soft-petal-abstract-canvas.jpeg',
          alt: 'Soft ivory and golden ochre abstract petal artwork on canvas',
          isPrimary: true,
        },
      ],
      basePrice: 7490,
      discountPrice: 6490,
      sku: 'SA-CAN-103',
      availableSizes: ['18x24 in'],
      materials: ['Archival canvas', 'Kiln-dried timber stretcher'],
      colors: ['Warm Ivory', 'Pale Gold', 'Ochre'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      status: 'published',
      variants: [
        {
          sku: 'SA-CAN-103-1824',
          label: '18×24 in · Gallery Wrap',
          size: '18x24 in',
          color: 'Warm Ivory',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 7490,
          discountPrice: 6490,
          weightGrams: 1850,
          dimensionsCm: { length: 65, width: 50, height: 5 },
          totalStock: 10,
          availableStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Family Moments Gallery Canvas Set',
      slug: 'family-moments-gallery-canvas-set',
      shortDescription: 'A coordinated family portrait gallery set printed as gallery-wrapped canvas panels.',
      description:
        'Create a warm, personal focal point with a coordinated selection of family portraits. Each image is printed on archival canvas and gallery-wrapped over a timber stretcher for a clean, frameless finish. The supplied room image is styling inspiration; external picture frames are not included.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('wall-art')._id,
      tags: ['canvas', 'family', 'photo gallery', 'multi-panel set', 'gallery wrap'],
      images: [
        {
          url: '/images/canvas-art/family-moments-gallery-canvas.jpeg',
          alt: 'Family portrait gallery displayed as a coordinated canvas wall set',
          isPrimary: true,
        },
      ],
      basePrice: 12990,
      discountPrice: 10990,
      sku: 'SA-CAN-104',
      availableSizes: ['4-panel gallery set · mixed sizes'],
      materials: ['Archival canvas', 'Kiln-dried timber stretcher bars'],
      colors: ['Warm Ivory', 'Soft Terracotta', 'Natural Beige'],
      orientation: 'landscape',
      deliveryEstimateDays: '6-8 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      status: 'published',
      variants: [
        {
          sku: 'SA-CAN-104-SET',
          label: 'Four-panel family gallery · mixed sizes · gallery wrap',
          size: '4-panel gallery set · mixed sizes',
          color: 'Warm Ivory',
          material: 'Gallery-wrapped canvas set',
          orientation: 'landscape',
          price: 12990,
          discountPrice: 10990,
          weightGrams: 6800,
          dimensionsCm: { length: 115, width: 90, height: 28 },
          totalStock: 10,
          availableStock: 10,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Bespoke Heirloom Personalized Picture Frame',
      slug: 'bespoke-heirloom-personalized-frame',
      shortDescription: 'Custom-crafted gallery frame tailored to your uploaded photograph, mat border, and molding.',
      description:
        'Upload your cherished portrait, travel photograph, or wedding print. Our Mumbai framing atelier prints on museum archival paper, cuts custom acid-free mats, and hand-joins your choice of white oak, walnut, brass, or clear acrylic.',
      productType: 'customizable',
      category: categoryMap.get('personalized-frames')._id,
      subcategory: categoryMap.get('wooden-frames')._id,
      tags: ['custom frame', 'personalized', 'photo upload', 'bespoke'],
      images: [
        { url: '/images/custom-frame-studio.jpg', alt: 'Custom Artisan Framing Bench Samples', isPrimary: true },
      ],
      basePrice: 2490,
      sku: 'SA-CUS-008',
      availableSizes: ['8x10 in', '12x16 in', '18x24 in', '24x36 in'],
      materials: ['Solid White Oak', 'American Walnut', 'Brushed Champagne Metal', 'Museum Clear Acrylic'],
      colors: ['Natural Oak', 'Espresso Walnut', 'Champagne Brass', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days (Custom Crafted)',
      customizerOptions: {
        allowPhotoUpload: true,
        supportedFrameDesigns: ['Gallery Minimal', 'Classic Bevel', 'Floating Shadowbox', 'Heritage Fillet'],
        supportedMaterials: ['Solid White Oak', 'American Walnut', 'Brushed Champagne Metal', 'Museum Clear Acrylic'],
        supportedColors: ['Natural Oak', 'Espresso Walnut', 'Champagne Brass', 'Matte Ivory'],
        supportedMatOptions: ['No Mat', 'Warm Ivory Museum Mat (2 in)', 'Deep Gallery Mat (3 in)', 'Float Mount Raised'],
        baseCustomizationFee: 0,
      },
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isLimitedEdition: false,
      soldCount: 61,
      variants: [
        {
          sku: 'SA-CUS-008-BASE',
          label: 'Custom Atelier Base Frame',
          size: '12x16 in',
          color: 'Natural Oak',
          material: 'Solid White Oak',
          orientation: 'portrait',
          price: 2490,
          weightGrams: 1400,
          dimensionsCm: { length: 50, width: 40, height: 4 },
          totalStock: 100,
          availableStock: 95,
          reservedStock: 0,
          soldStock: 5,
          lowStockThreshold: 10,
          isActive: true,
        },
      ],
    },
    {
      title: 'Nordic Arch Minimalist Printable Art Set',
      slug: 'nordic-arch-minimalist-printable-set',
      shortDescription: 'Instant-download 300 DPI archival printable template in warm terracotta & ivory tones.',
      description:
        'Ready for immediate home or local print-shop printing up to 24×36 inches. Includes layered scalable master artwork with personal home-framing license unlocked immediately upon verified payment.',
      productType: 'digital',
      category: categoryMap.get('digital-templates')._id,
      tags: ['digital template', 'printable', 'instant download', 'minimalist'],
      images: [
        { url: '/images/digital-templates-flatlay.jpg', alt: 'Nordic Arch Minimalist Digital Art Template Preview', isPrimary: true },
      ],
      basePrice: 890,
      discountPrice: 690,
      sku: 'SA-DIG-009',
      availableSizes: ['8x10 in', '16x20 in', '24x36 in (Scalable)'],
      materials: ['Digital Archival File'],
      colors: ['Terracotta', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: 'Instant Secure Download',
      digitalAsset: asset1._id,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 84,
      variants: [
        {
          sku: 'SA-DIG-009-STD',
          label: 'Personal Print License (Instant)',
          size: '24x36 in',
          color: 'Terracotta & Ivory',
          material: 'Digital Master',
          orientation: 'portrait',
          price: 890,
          discountPrice: 690,
          weightGrams: 0,
          totalStock: 999,
          availableStock: 999,
          reservedStock: 0,
          soldStock: 84,
          lowStockThreshold: 0,
          isActive: true,
        },
      ],
    },
    {
      title: 'Sage Atelier Botanical Line Studies (Digital License)',
      slug: 'sage-atelier-botanical-digital-license',
      shortDescription: 'Extended studio-licensed printable botanical fine art template for residences & boutiques.',
      description:
        'Designed for interior stylists, studios, and discerning homeowners. Includes crisp scalable master lines in muted sage green and warm brown.',
      productType: 'digital',
      category: categoryMap.get('digital-templates')._id,
      tags: ['digital', 'botanical', 'extended license', 'printable'],
      images: [
        { url: '/images/digital-templates-flatlay.jpg', alt: 'Sage Atelier Botanical Digital Download', isPrimary: true },
        { url: '/images/botanical-sage-brass.jpg', alt: 'Printed and framed example' },
      ],
      basePrice: 1490,
      sku: 'SA-DIG-010',
      availableSizes: ['18x24 in (Scalable)'],
      materials: ['Digital Archival File'],
      colors: ['Sage Green', 'Warm Brown'],
      orientation: 'portrait',
      deliveryEstimateDays: 'Instant Secure Download',
      digitalAsset: asset2._id,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 31,
      variants: [
        {
          sku: 'SA-DIG-010-EXT',
          label: 'Extended Studio License',
          size: '18x24 in',
          color: 'Sage Green',
          material: 'Digital Master',
          orientation: 'portrait',
          price: 1490,
          weightGrams: 0,
          totalStock: 999,
          availableStock: 999,
          reservedStock: 0,
          soldStock: 31,
          lowStockThreshold: 0,
          isActive: true,
        },
      ],
    },
    {
      title: 'Atelier Diptych Gallery Wall Suite',
      slug: 'atelier-diptych-gallery-wall-suite',
      shortDescription: 'Paired large-format framed canvases curated as an architectural living-room focal set.',
      description:
        'Our signature diptych pairing seen in editorial homes across Mumbai and Delhi. Two harmonized large-format works framed in white oak and brushed warm brass.',
      productType: 'physical',
      category: categoryMap.get('wall-art')._id,
      subcategory: categoryMap.get('premium-collection')._id,
      tags: ['diptych', 'wall art', 'premium', 'living room'],
      images: [
        { url: '/images/hero-gallery.jpg', alt: 'Atelier Diptych Gallery Wall Suite', isPrimary: true },
        { url: '/images/impasto-terracotta-oak.jpg', alt: 'Close-up impasto detail' },
      ],
      basePrice: 16900,
      discountPrice: 14900,
      sku: 'SA-WAL-011',
      availableSizes: ['Set of 2 · 24x36 in each'],
      materials: ['Solid White Oak', 'Belgian Linen'],
      colors: ['Natural Oak', 'Warm Ivory', 'Terracotta'],
      orientation: 'landscape',
      deliveryEstimateDays: '7-10 business days (White-Glove)',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: true,
      editionInfo: 'Curated Gallery Set',
      soldCount: 11,
      variants: [
        {
          sku: 'SA-WAL-011-SET',
          label: 'Pair of 24×36 in Framed Canvases',
          size: '24x36 in (x2)',
          color: 'Natural Oak',
          material: 'Solid White Oak',
          orientation: 'landscape',
          price: 16900,
          discountPrice: 14900,
          weightGrams: 5400,
          dimensionsCm: { length: 100, width: 70, height: 10 },
          totalStock: 6,
          availableStock: 4,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Sculpted Sandstone Arches Collector Print',
      slug: 'sculpted-sandstone-arches-collector-print',
      shortDescription: 'Warm terracotta and ochre light study framed in hand-patinated antique bronze.',
      description:
        'Sun-drenched Mediterranean geometry rendered in textured mineral tones and presented in an understated antique bronze timber frame.',
      productType: 'physical',
      category: categoryMap.get('modern-art')._id,
      subcategory: categoryMap.get('premium-collection')._id,
      tags: ['sandstone', 'terracotta', 'modern', 'bronze frame'],
      images: [
        { url: '/images/auction-sandstone-arches.jpg', alt: 'Sculpted Sandstone Arches Framed Artwork', isPrimary: true },
      ],
      basePrice: 8400,
      sku: 'SA-MOD-012',
      availableSizes: ['20x26 in', '24x32 in'],
      materials: ['Antique Bronze Wood', 'Cotton Rag Paper'],
      colors: ['Terracotta', 'Ochre', 'Antique Bronze'],
      orientation: 'square',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 9,
      variants: [
        {
          sku: 'SA-MOD-012-2026-BRZ',
          label: '20×26 in · Antique Bronze Frame',
          size: '20x26 in',
          color: 'Antique Bronze',
          material: 'Antique Bronze Wood',
          orientation: 'square',
          price: 8400,
          weightGrams: 2200,
          dimensionsCm: { length: 70, width: 58, height: 5 },
          totalStock: 10,
          availableStock: 8,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Coastal Horizon Tranquility Canvas',
      slug: 'coastal-horizon-tranquility-canvas',
      shortDescription: 'Soft morning cerulean sea mist, warm ivory surf, and terracotta dunes on gallery canvas.',
      description:
        'A serene layered coastal horizon printed on museum-grade 380 GSM Belgian linen canvas and hand-stretched over kiln-dried pine stretcher bars with wrapped edges.',
      productType: 'physical',
      category: categoryMap.get('canvas-art')._id,
      subcategory: categoryMap.get('nature-art')._id,
      tags: ['canvas', 'coastal', 'horizon', 'serene', 'new'],
      images: [
        {
          url: '/images/canvas-art/coastal-horizon-canvas.jpg',
          alt: 'Coastal Horizon Tranquility Canvas',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/seascape-bench-canvas.jpg',
          alt: 'Coastal Horizon Canvas in Gallery Room',
          isPrimary: false,
        },
      ],
      basePrice: 5800,
      discountPrice: 4950,
      sku: 'SA-CAN-105',
      availableSizes: ['18x24 in', '24x36 in', '30x40 in'],
      materials: ['Belgian Linen Canvas', 'Gallery-wrapped canvas'],
      colors: ['Cerulean', 'Warm Ivory', 'Terracotta'],
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 28,
      seo: {
        title: 'Coastal Horizon Tranquility Canvas | STORY ART',
        description: 'Gallery-wrapped coastal horizon painting on Belgian linen canvas.',
        keywords: ['coastal canvas', 'ocean canvas art', 'story art'],
      },
      variants: [
        {
          sku: 'SA-CAN-105-1824',
          label: '18×24 in · Gallery Wrap Canvas',
          size: '18x24 in',
          color: 'Cerulean',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 5800,
          discountPrice: 4950,
          weightGrams: 1650,
          dimensionsCm: { length: 61, width: 46, height: 4 },
          totalStock: 18,
          availableStock: 15,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-CAN-105-2436',
          label: '24×36 in · Gallery Wrap Canvas',
          size: '24x36 in',
          color: 'Warm Ivory',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 8200,
          discountPrice: 7200,
          weightGrams: 2600,
          dimensionsCm: { length: 91, width: 61, height: 4 },
          totalStock: 12,
          availableStock: 10,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
        {
          sku: 'SA-CAN-105-3040',
          label: '30×40 in · Statement Gallery Canvas',
          size: '30x40 in',
          color: 'Terracotta',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 11400,
          weightGrams: 3400,
          dimensionsCm: { length: 102, width: 76, height: 4.5 },
          totalStock: 8,
          availableStock: 6,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Botanical Eucalyptus Diptych Canvas Set',
      slug: 'botanical-eucalyptus-diptych-canvas',
      shortDescription: 'Matching two-panel eucalyptus botanical study on heavyweight stretched linen canvas.',
      description:
        'A calming two-canvas composition featuring expressive silver-dollar eucalyptus foliage in layered sage green and deep forest mineral tones on archival gallery canvas.',
      productType: 'physical',
      category: categoryMap.get('nature-art')._id,
      subcategory: categoryMap.get('canvas-art')._id,
      tags: ['canvas', 'botanical', 'diptych', 'eucalyptus', 'sage'],
      images: [
        {
          url: '/images/canvas-art/eucalyptus-diptych-canvas.jpg',
          alt: 'Botanical Eucalyptus Diptych Canvas Set',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/eucalyptus-detail-canvas.jpg',
          alt: 'Botanical Eucalyptus Canvas Brushstroke Study',
          isPrimary: false,
        },
      ],
      basePrice: 7400,
      discountPrice: 6490,
      sku: 'SA-CAN-106',
      availableSizes: ['18x24 in', '24x36 in'],
      materials: ['Belgian Linen Canvas', 'Gallery-wrapped canvas'],
      colors: ['Sage Green', 'Deep Forest', 'Olive'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 19,
      variants: [
        {
          sku: 'SA-CAN-106-1824',
          label: '18×24 in (Pair) · Gallery Wrap Canvas',
          size: '18x24 in',
          color: 'Sage Green',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 7400,
          discountPrice: 6490,
          weightGrams: 2200,
          dimensionsCm: { length: 61, width: 46, height: 4 },
          totalStock: 14,
          availableStock: 12,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-CAN-106-2436',
          label: '24×36 in (Pair) · Gallery Wrap Canvas',
          size: '24x36 in',
          color: 'Deep Forest',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 10800,
          weightGrams: 3500,
          dimensionsCm: { length: 91, width: 61, height: 4 },
          totalStock: 9,
          availableStock: 8,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Forest Emerald & Gold Ochre Impasto Canvas',
      slug: 'forest-emerald-gold-ochre-impasto-canvas',
      shortDescription: 'Tactile abstract knife-work uniting botanical emerald, sienna ochre, and warm cream canvas.',
      description:
        'An architectural statement piece combining lush forest emerald pigments with sun-baked terracotta ochre and warm gold-leaf strokes on deep gallery-wrapped cotton canvas.',
      productType: 'physical',
      category: categoryMap.get('abstract-art')._id,
      subcategory: categoryMap.get('premium-collection')._id,
      tags: ['canvas', 'abstract', 'impasto', 'emerald', 'ochre'],
      images: [
        {
          url: '/images/canvas-art/ochre-forest-abstract-canvas.jpg',
          alt: 'Forest Emerald and Gold Ochre Impasto Canvas',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/bauhaus-gallery-canvas.jpg',
          alt: 'Gallery Impasto Abstract Presentation',
          isPrimary: false,
        },
      ],
      basePrice: 6900,
      discountPrice: 5990,
      sku: 'SA-CAN-107',
      availableSizes: ['18x24 in', '24x36 in', '30x40 in'],
      materials: ['Cotton Canvas', 'Gallery-wrapped canvas'],
      colors: ['Deep Forest', 'Ochre', 'Terracotta'],
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days',
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 31,
      variants: [
        {
          sku: 'SA-CAN-107-1824',
          label: '18×24 in · Deep Edge Canvas',
          size: '18x24 in',
          color: 'Deep Forest',
          material: 'Cotton Canvas',
          orientation: 'portrait',
          price: 6900,
          discountPrice: 5990,
          weightGrams: 1800,
          dimensionsCm: { length: 61, width: 46, height: 4.5 },
          totalStock: 16,
          availableStock: 14,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-CAN-107-2436',
          label: '24×36 in · Deep Edge Canvas',
          size: '24x36 in',
          color: 'Ochre',
          material: 'Cotton Canvas',
          orientation: 'portrait',
          price: 9800,
          discountPrice: 8600,
          weightGrams: 2700,
          dimensionsCm: { length: 91, width: 61, height: 4.5 },
          totalStock: 10,
          availableStock: 8,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 2,
          isActive: true,
        },
        {
          sku: 'SA-CAN-107-3040',
          label: '30×40 in · Studio Master Canvas',
          size: '30x40 in',
          color: 'Terracotta',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 13200,
          weightGrams: 3600,
          dimensionsCm: { length: 102, width: 76, height: 5 },
          totalStock: 6,
          availableStock: 5,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Mediterranean Travertine Arches Canvas',
      slug: 'mediterranean-travertine-arches-canvas',
      shortDescription: 'Sculptural geometric arches and warm travertine sunlight geometry on gallery canvas.',
      description:
        'Inspired by Mediterranean limestone colonnades at dusk, bringing calm geometric cadence and warm stone textures on stretched cotton canvas.',
      productType: 'physical',
      category: categoryMap.get('modern-art')._id,
      subcategory: categoryMap.get('canvas-art')._id,
      tags: ['canvas', 'modern', 'minimalist', 'travertine', 'arches'],
      images: [
        {
          url: '/images/canvas-art/travertine-arches-canvas.jpg',
          alt: 'Mediterranean Travertine Arches Canvas',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/tuscan-triptych-canvas.jpg',
          alt: 'Mediterranean Warm Tones Canvas Presentation',
          isPrimary: false,
        },
      ],
      basePrice: 4600,
      discountPrice: 4100,
      sku: 'SA-CAN-108',
      availableSizes: ['12x16 in', '18x24 in', '24x36 in'],
      materials: ['Cotton Canvas', 'Gallery-wrapped canvas'],
      colors: ['Travertine', 'Warm Ivory', 'Terracotta'],
      orientation: 'portrait',
      deliveryEstimateDays: '4-6 business days',
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 22,
      variants: [
        {
          sku: 'SA-CAN-108-1216',
          label: '12×16 in · Studio Canvas',
          size: '12x16 in',
          color: 'Travertine',
          material: 'Cotton Canvas',
          orientation: 'portrait',
          price: 4600,
          discountPrice: 4100,
          weightGrams: 1100,
          dimensionsCm: { length: 41, width: 31, height: 3.5 },
          totalStock: 20,
          availableStock: 17,
          reservedStock: 0,
          soldStock: 3,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-CAN-108-1824',
          label: '18×24 in · Gallery Wrap Canvas',
          size: '18x24 in',
          color: 'Warm Ivory',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 6400,
          discountPrice: 5600,
          weightGrams: 1650,
          dimensionsCm: { length: 61, width: 46, height: 4 },
          totalStock: 14,
          availableStock: 12,
          reservedStock: 0,
          soldStock: 2,
          lowStockThreshold: 3,
          isActive: true,
        },
        {
          sku: 'SA-CAN-108-2436',
          label: '24×36 in · Gallery Wrap Canvas',
          size: '24x36 in',
          color: 'Terracotta',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 9100,
          weightGrams: 2550,
          dimensionsCm: { length: 91, width: 61, height: 4 },
          totalStock: 10,
          availableStock: 9,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Emerald Mist Alpine Valleys Canvas',
      slug: 'emerald-mist-alpine-valleys-canvas',
      shortDescription: 'Misty deep pine valleys and golden morning ridges printed on archival gallery canvas.',
      description:
        'An atmospheric northern landscape study capturing soft morning veil over deep evergreen valleys on archival heavy-weave gallery canvas.',
      productType: 'physical',
      category: categoryMap.get('nature-art')._id,
      subcategory: categoryMap.get('vintage-art')._id,
      tags: ['canvas', 'landscape', 'valley', 'pine', 'nature'],
      images: [
        {
          url: '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
          alt: 'Emerald Mist Alpine Valleys Canvas',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/wildflower-meadow-canvas.jpg',
          alt: 'Alpine Landscape Canvas Collection Companion',
          isPrimary: false,
        },
      ],
      basePrice: 6200,
      discountPrice: 5490,
      sku: 'SA-CAN-109',
      availableSizes: ['18x24 in', '24x36 in'],
      materials: ['Belgian Linen Canvas', 'Gallery-wrapped canvas'],
      colors: ['Deep Forest', 'Sage Green', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: false,
      soldCount: 15,
      variants: [
        {
          sku: 'SA-CAN-109-1824',
          label: '18×24 in · Gallery Wrap Canvas',
          size: '18x24 in',
          color: 'Deep Forest',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 6200,
          discountPrice: 5490,
          weightGrams: 1700,
          dimensionsCm: { length: 61, width: 46, height: 4 },
          totalStock: 12,
          availableStock: 11,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
        {
          sku: 'SA-CAN-109-2436',
          label: '24×36 in · Gallery Wrap Canvas',
          size: '24x36 in',
          color: 'Sage Green',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 8900,
          discountPrice: 7800,
          weightGrams: 2650,
          dimensionsCm: { length: 91, width: 61, height: 4 },
          totalStock: 9,
          availableStock: 8,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
      ],
    },
    {
      title: 'Sumi Espresso Minimalist Brushstroke Canvas',
      slug: 'sumi-espresso-minimalist-canvas',
      shortDescription: 'Numbered collector edition of organic espresso charcoal strokes on raw Belgian linen.',
      description:
        'A meditative Zen ink and impasto movement study hand-finished in small studio batches on museum-grade Belgian linen gallery canvas.',
      productType: 'physical',
      category: categoryMap.get('limited-edition')._id,
      subcategory: categoryMap.get('modern-art')._id,
      tags: ['canvas', 'minimalist', 'espresso', 'limited', 'linen'],
      images: [
        {
          url: '/images/canvas-art/ink-minimalist-canvas.jpg',
          alt: 'Sumi Espresso Minimalist Brushstroke Canvas',
          isPrimary: true,
        },
        {
          url: '/images/canvas-art/bauhaus-gallery-canvas.jpg',
          alt: 'Minimalist Canvas Gallery Hanging View',
          isPrimary: false,
        },
      ],
      basePrice: 7800,
      discountPrice: 6990,
      sku: 'SA-CAN-110',
      availableSizes: ['18x24 in', '24x36 in', '30x40 in'],
      materials: ['Belgian Linen Canvas', 'Gallery-wrapped canvas'],
      colors: ['Charcoal', 'Espresso', 'Warm Ivory'],
      orientation: 'portrait',
      deliveryEstimateDays: '5-7 business days',
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isLimitedEdition: true,
      editionInfo: 'Hand-numbered collector canvas edition · Series of 75',
      soldCount: 11,
      variants: [
        {
          sku: 'SA-CAN-110-1824',
          label: '18×24 in · Numbered Linen Canvas',
          size: '18x24 in',
          color: 'Espresso',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 7800,
          discountPrice: 6990,
          weightGrams: 1750,
          dimensionsCm: { length: 61, width: 46, height: 4 },
          totalStock: 10,
          availableStock: 9,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
        {
          sku: 'SA-CAN-110-2436',
          label: '24×36 in · Numbered Linen Canvas',
          size: '24x36 in',
          color: 'Charcoal',
          material: 'Belgian Linen Canvas',
          orientation: 'portrait',
          price: 11200,
          discountPrice: 9900,
          weightGrams: 2700,
          dimensionsCm: { length: 91, width: 61, height: 4 },
          totalStock: 7,
          availableStock: 6,
          reservedStock: 0,
          soldStock: 1,
          lowStockThreshold: 2,
          isActive: true,
        },
        {
          sku: 'SA-CAN-110-3040',
          label: '30×40 in · Collectors Master Canvas',
          size: '30x40 in',
          color: 'Warm Ivory',
          material: 'Gallery-wrapped canvas',
          orientation: 'portrait',
          price: 14900,
          weightGrams: 3500,
          dimensionsCm: { length: 102, width: 76, height: 5 },
          totalStock: 4,
          availableStock: 4,
          reservedStock: 0,
          soldStock: 0,
          lowStockThreshold: 1,
          isActive: true,
        },
      ],
    },
  ];

  const productMap = new Map<string, any>();
  for (const pSeed of productSeeds) {
    const existing = await Product.findOne({ slug: pSeed.slug });
    if (existing) {
      productMap.set(pSeed.slug, existing);
    } else {
      const created = await Product.create(pSeed);
      productMap.set(pSeed.slug, created);
    }
  }

  // Link digital assets back to their products
  if (productMap.get('nordic-arch-minimalist-printable-set')) {
    await DigitalAsset.findByIdAndUpdate(asset1._id, {
      $set: { product: productMap.get('nordic-arch-minimalist-printable-set')._id },
    });
  }
  if (productMap.get('sage-atelier-botanical-digital-license')) {
    await DigitalAsset.findByIdAndUpdate(asset2._id, {
      $set: { product: productMap.get('sage-atelier-botanical-digital-license')._id },
    });
  }

  // Auctions (1 Live Seven-Day Auction + 1 Scheduled Future Auction)
  const existingAuctionCount = await Auction.countDocuments();
  if (existingAuctionCount === 0) {
    const now = Date.now();
    const liveAuction = await Auction.create({
      title: 'Dusk Over Siena — Original Oil & Mineral Linen (1 of 1)',
      slug: 'dusk-over-siena-original-oil',
      description:
        'Created exclusively for the Story Art Seven Days Live Auction. Warm terracotta earth tones meet quiet sage cypress silhouettes in thick, luminous oil brushwork on deep gallery-wrapped stretched Belgian linen canvas.',
      artworkDetails: {
        artist: 'Devika Singhania',
        medium: 'Oil & Cold Wax on Stretched Belgian Linen Canvas',
        dimensions: '90 × 90 cm (Gallery Wrap Canvas)',
        yearCreated: '2026',
        editionInfo: 'Original 1 of 1 Signed Canvas',
        frameIncluded: 'Unframed gallery-wrapped deep timber stretcher ready to hang',
      },
      mainImage: '/images/auction-mediterranean-dusk.jpg',
      galleryImages: ['/images/auction-mediterranean-dusk.jpg', '/images/hero-gallery.jpg'],
      startingBid: 18000,
      currentHighestBid: 23000,
      currentHighestBidder: collector2._id,
      reservePrice: 20000,
      minimumIncrement: 1000,
      startTime: new Date(now - 2 * 24 * 60 * 60 * 1000),
      endTime: new Date(now + 5 * 24 * 60 * 60 * 1000),
      durationDays: 7,
      antiSnipingEnabled: true,
      antiSnipingExtensionSeconds: 120,
      status: 'live',
      totalBidsCount: 3,
      createdBy: superAdmin._id,
    });

    await Bid.create([
      {
        auction: liveAuction._id,
        bidder: collector1._id,
        amount: 18000,
        previousHighestBid: 0,
        serverTimestamp: new Date(now - 36 * 60 * 60 * 1000),
        status: 'outbid',
      },
      {
        auction: liveAuction._id,
        bidder: collector2._id,
        amount: 20000,
        previousHighestBid: 18000,
        serverTimestamp: new Date(now - 18 * 60 * 60 * 1000),
        status: 'outbid',
      },
      {
        auction: liveAuction._id,
        bidder: collector2._id,
        amount: 23000,
        previousHighestBid: 20000,
        serverTimestamp: new Date(now - 4 * 60 * 60 * 1000),
        status: 'accepted',
      },
    ]);

    await Auction.create({
      title: 'Morning Light on Sandstone Arches — Atelier Masterwork',
      slug: 'morning-light-sandstone-arches',
      description:
        'Scheduled for our upcoming seven-day collector event. Textured mineral pigments and warm terracotta impasto capture architectural serenity on an unframed gallery-wrapped canvas.',
      artworkDetails: {
        artist: 'Kabir Sen',
        medium: 'Mineral Pigment & Impasto Relief on Canvas',
        dimensions: '80 × 100 cm (Gallery Wrap Canvas)',
        yearCreated: '2026',
        editionInfo: 'Original 1 of 1 Signed Canvas',
        frameIncluded: 'Unframed gallery-wrapped deep timber stretcher ready to hang',
      },
      mainImage: '/images/auction-sandstone-arches.jpg',
      galleryImages: ['/images/auction-sandstone-arches.jpg'],
      startingBid: 22000,
      currentHighestBid: 0,
      reservePrice: 25000,
      minimumIncrement: 1500,
      startTime: new Date(now + 2 * 24 * 60 * 60 * 1000),
      endTime: new Date(now + 9 * 24 * 60 * 60 * 1000),
      durationDays: 7,
      antiSnipingEnabled: true,
      antiSnipingExtensionSeconds: 120,
      status: 'scheduled',
      totalBidsCount: 0,
      createdBy: superAdmin._id,
    });
  }

  const canvasPosterProduct = productMap.get('sumi-espresso-minimalist-canvas');
  if (canvasPosterProduct) {
    const posterNow = Date.now();
    await Auction.findOneAndUpdate(
      { slug: 'sumi-espresso-canvas-poster-auction' },
      {
        $setOnInsert: {
          product: canvasPosterProduct._id,
          title: 'Sumi Espresso Collector Canvas Poster — 7-Day Live Auction (Edition #01/75)',
          slug: 'sumi-espresso-canvas-poster-auction',
          description:
            'Signed and hand-numbered flagship canvas poster edition on 380 GSM Belgian linen with archival mineral pigments, open for live 7-day collector bidding.',
          artworkDetails: {
            artist: 'Story Art Atelier',
            medium: 'Archival Pigment on Belgian Linen Canvas',
            dimensions: '24 × 36 in (Gallery Wrap Canvas Poster)',
            yearCreated: '2026',
            editionInfo: 'Artist Proof #01 of 75 Collector Canvas Poster Series',
            frameIncluded: 'Gallery-wrapped deep timber stretcher ready to hang',
          },
          mainImage: '/images/canvas-art/ink-minimalist-canvas.jpg',
          galleryImages: [
            '/images/canvas-art/ink-minimalist-canvas.jpg',
            '/images/canvas-art/bauhaus-gallery-canvas.jpg',
          ],
          startingBid: 6500,
          currentHighestBid: 0,
          minimumIncrement: 500,
          startTime: new Date(posterNow - 1 * 24 * 60 * 60 * 1000),
          endTime: new Date(posterNow + 6 * 24 * 60 * 60 * 1000),
          durationDays: 7,
          antiSnipingEnabled: true,
          antiSnipingExtensionSeconds: 120,
          status: 'live',
          totalBidsCount: 0,
          createdBy: superAdmin._id,
        },
      },
      { upsert: true, new: true }
    );
  }

  // Coupons
  await Coupon.findOneAndUpdate(
    { code: 'STORY10' },
    {
      $setOnInsert: {
        code: 'STORY10',
        description: '10% collector privilege on orders above ₹2,000 (up to ₹1,500 off)',
        discountType: 'percentage',
        discountValue: 10,
        minCartValue: 2000,
        maxDiscountAmount: 1500,
        startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        perCustomerLimit: 5,
        firstOrderOnly: false,
        isActive: true,
      },
    },
    { upsert: true }
  );

  await Coupon.findOneAndUpdate(
    { code: 'FIRSTFRAME' },
    {
      $setOnInsert: {
        code: 'FIRSTFRAME',
        description: 'Flat ₹500 off your first STORY ART framing order above ₹2,500',
        discountType: 'fixed',
        discountValue: 500,
        minCartValue: 2500,
        startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        perCustomerLimit: 1,
        firstOrderOnly: true,
        isActive: true,
      },
    },
    { upsert: true }
  );

  // Sample Delivered Order & Verified Reviews
  const existingOrders = await Order.countDocuments();
  if (existingOrders === 0) {
    const prod1 = productMap.get('terracotta-horizon-impasto-canvas');
    const prod2 = productMap.get('olive-sage-botanical-giclee-print');
    if (prod1 && prod2) {
      const sampleOrder = await Order.create({
        orderNumber: 'SA-20261201-CURATED1',
        user: collector1._id,
        guestEmail: collector1.email,
        guestPhone: collector1.mobile,
        orderType: 'physical',
        items: [
          {
            product: prod1._id,
            variantId: prod1.variants[0]._id,
            title: prod1.title,
            slug: prod1.slug,
            sku: prod1.variants[0].sku,
            image: prod1.images[0].url,
            productType: 'physical',
            variantLabel: prod1.variants[0].label,
            quantity: 1,
            unitPrice: 6490,
            discountPrice: 5490,
            effectiveUnitPrice: 5490,
            lineTotal: 5490,
            weightGrams: 1850,
          },
          {
            product: prod2._id,
            variantId: prod2.variants[0]._id,
            title: prod2.title,
            slug: prod2.slug,
            sku: prod2.variants[0].sku,
            image: prod2.images[0].url,
            productType: 'physical',
            variantLabel: prod2.variants[0].label,
            quantity: 1,
            unitPrice: 4290,
            discountPrice: 3690,
            effectiveUnitPrice: 3690,
            lineTotal: 3690,
            weightGrams: 1150,
          },
        ],
        pricing: {
          subtotal: 9180,
          discountTotal: 0,
          shippingFee: 0,
          taxRatePercent: 12,
          taxTotal: 1102,
          grandTotal: 10282,
          currency: 'INR',
        },
        shippingAddressSnapshot: {
          fullName: 'Meera Nair',
          phone: '+91 98111 44556',
          email: collector1.email,
          line1: '14 Pali Hill Heritage Apartments',
          line2: 'Bandra West',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400050',
          country: 'India',
        },
        shippingMethod: 'standard',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        fulfillmentStatus: 'delivered',
        digitalFulfillmentStatus: 'not_applicable',
        inventoryReserved: false,
        inventoryFinalized: true,
        statusHistory: [
          { status: 'order_placed', note: 'Order placed', timestamp: new Date(Date.now() - 8 * 86400000) },
          { status: 'payment_confirmed', note: 'Payment verified', timestamp: new Date(Date.now() - 8 * 86400000) },
          { status: 'shipped', note: 'Dispatched via BlueDart Art Safe', timestamp: new Date(Date.now() - 5 * 86400000) },
          { status: 'delivered', note: 'Delivered safely', timestamp: new Date(Date.now() - 2 * 86400000) },
        ],
      });

      await Payment.create({
        order: sampleOrder._id,
        user: collector1._id,
        amount: 10282,
        currency: 'INR',
        paymentMethod: 'upi',
        gateway: 'razorpay',
        gatewayOrderId: 'order_seed_storyart_001',
        gatewayPaymentId: 'pay_seed_storyart_001',
        idempotencyKey: `seed-${sampleOrder.orderNumber}`,
        status: 'captured',
      });

      await Review.create([
        {
          product: prod1._id,
          user: collector1._id,
          order: sampleOrder._id,
          rating: 5,
          title: 'Warm gallery texture that transformed our dining room',
          comment:
            'The white oak floating frame joins are seamless and the impasto texture catches afternoon sunlight beautifully. Arrived double-crated with corner guards.',
          isVerifiedPurchase: true,
          moderationStatus: 'approved',
        },
        {
          product: prod2._id,
          user: collector1._id,
          order: sampleOrder._id,
          rating: 5,
          title: 'Muted sage tones & museum-grade champagne brass',
          comment:
            'The bevel mat feels genuinely museum-grade and the subtle brushed champagne metal pairs effortlessly with warm linen.',
          isVerifiedPurchase: true,
          moderationStatus: 'approved',
        },
      ]);
    }
  }

  // Homepage Dynamic Sections
  const homepageSeeds = [
    {
      sectionKey: 'announcement',
      sectionType: 'announcement',
      title: 'Complimentary Insured Pan-India Delivery on Orders Above ₹2,999 · Use Code STORY10 for 10% Off',
      subtitle: 'Seven Days Live Auction Now Open',
      content: { ctaText: 'Enter Live Auction', ctaLink: '/auction' },
      displayOrder: 1,
      isVisible: true,
    },
    {
      sectionKey: 'hero',
      sectionType: 'hero',
      title: 'Every Frame Tells a Story',
      subtitle:
        'Curated original canvas works, museum-grade solid wood and champagne brass framing, bespoke photo framing, and live seven-day collector auctions.',
      content: {
        eyebrow: 'The Curated World of Story Art',
        primaryCtaLabel: 'Step into the gallery',
        primaryCtaLink: '/shop',
        secondaryCtaLabel: 'Explore Collections',
        secondaryCtaLink: '/collections',
        heroImage: '/images/hero-gallery.jpg',
        heroCaption: 'Atelier Diptych in Natural White Oak & Brushed Brass',
      },
      displayOrder: 2,
      isVisible: true,
    },
    {
      sectionKey: 'featured_collections',
      sectionType: 'featured_collections',
      title: 'Curated Editorial Collections',
      subtitle: 'Thoughtfully paired frames and fine-art editions for warm architectural interiors.',
      content: {
        items: [
          {
            title: 'Warm Impasto & Oak',
            description: 'Tactile mineral compositions framed in kiln-dried American oak.',
            image: '/images/impasto-terracotta-oak.jpg',
            href: '/shop?category=abstract-art',
          },
          {
            title: 'Botanical & Champagne Brass',
            description: 'Archival cotton-rag prints in slender brushed metal profiles.',
            image: '/images/botanical-sage-brass.jpg',
            href: '/shop?category=nature-art',
          },
          {
            title: 'Architectural Heritage',
            description: 'Vintage ink folios nestled inside deep French-bevel mats.',
            image: '/images/vintage-colonnade-walnut.jpg',
            href: '/shop?category=vintage-art',
          },
        ],
      },
      displayOrder: 3,
      isVisible: true,
    },
    {
      sectionKey: 'categories',
      sectionType: 'categories',
      title: 'Shop by Category',
      subtitle: 'Explore handcrafted timber moldings, floating acrylics, and archival canvases.',
      content: {},
      displayOrder: 4,
      isVisible: true,
    },
    {
      sectionKey: 'bestsellers',
      sectionType: 'bestsellers',
      title: 'Best-Selling Frames',
      subtitle: 'Collector-favorite compositions crafted in our Mumbai framing studio.',
      content: {},
      displayOrder: 5,
      isVisible: true,
    },
    {
      sectionKey: 'new_arrivals',
      sectionType: 'new_arrivals',
      title: 'New Arrivals',
      subtitle: 'Fresh releases from our seasonal curation.',
      content: {},
      displayOrder: 6,
      isVisible: true,
    },
    {
      sectionKey: 'wall_art',
      sectionType: 'wall_art',
      title: 'The Wall Art Sanctuary',
      subtitle: 'Balanced scale, tactile materials, and gallery lighting harmony.',
      content: {
        highlightImage: '/images/canvas-earth-horizon.jpg',
        ctaLabel: 'Browse Wall Art',
        ctaLink: '/shop?category=wall-art',
      },
      displayOrder: 7,
      isVisible: true,
    },
    {
      sectionKey: 'custom_frame_promo',
      sectionType: 'custom_frame_promo',
      title: 'Bespoke Custom Frame Builder',
      subtitle:
        'Upload your personal artwork or photograph, preview museum mats and hardwood finishes in real time, and commission your custom frame.',
      content: {
        image: '/images/custom-frame-studio.jpg',
        ctaLabel: 'Launch Frame Builder',
        ctaLink: '/customize',
        highlights: [
          'Upload personal prints up to 300 DPI',
          'Real-time 2D mat & molding preview',
          'Archival UV-protective glazing included',
        ],
      },
      displayOrder: 8,
      isVisible: true,
    },
    {
      sectionKey: 'auction_highlight',
      sectionType: 'auction_highlight',
      title: 'Seven Days Live Auction',
      subtitle:
        'Every week our curators unveil rare one-of-one original works for transparent seven-day live bidding.',
      content: { ctaLabel: 'Enter Auction Room', ctaLink: '/auction' },
      displayOrder: 9,
      isVisible: true,
    },
    {
      sectionKey: 'limited_edition',
      sectionType: 'limited_edition',
      title: 'Limited Edition & Collector Works',
      subtitle: 'Signed, numbered editions accompanied by an embossed certificate of provenance.',
      content: {},
      displayOrder: 10,
      isVisible: true,
    },
    {
      sectionKey: 'why_choose_us',
      sectionType: 'why_choose_us',
      title: 'Why Collectors Choose Story Art',
      subtitle: 'Craftsmanship grounded in museum conservation standards.',
      content: {
        pillars: [
          {
            title: 'Museum Conservation Materials',
            description: 'Acid-free 8-ply cotton mats, kiln-dried oak & walnut, and archival pigment inks.',
          },
          {
            title: 'Tailored Indian Craftsmanship',
            description: 'Every mitered corner is hand-joined, sanded, and inspected in our atelier.',
          },
          {
            title: 'Insured Crated Transit',
            description: 'Custom shock-absorbing framing packaging delivered across 19,000+ Indian pin codes.',
          },
          {
            title: 'Instant Digital Masters',
            description: 'Encrypted high-resolution print licenses released securely upon verified payment.',
          },
        ],
      },
      displayOrder: 11,
      isVisible: true,
    },
    {
      sectionKey: 'testimonials',
      sectionType: 'testimonials',
      title: 'Collector Voices',
      subtitle: 'From private residences and boutique studios across India.',
      content: {
        quotes: [
          {
            quote:
              'The white oak floating frame around our terracotta impasto piece elevated the entire living room without overpowering the architecture.',
            author: 'Meera Nair',
            location: 'Bandra, Mumbai',
          },
          {
            quote:
              'Winning Dusk Over Siena during the Seven Days Live Auction felt thrilling, transparent, and effortless from final bid to white-glove delivery.',
            author: 'Rohan Malhotra',
            location: 'Jor Bagh, New Delhi',
          },
          {
            quote:
              'We framed twelve family travel photographs via the Custom Frame Builder—every French bevel mat arrived crisp and gallery-ready.',
            author: 'Shruti Iyer',
            location: 'Indiranagar, Bengaluru',
          },
        ],
      },
      displayOrder: 12,
      isVisible: true,
    },
    {
      sectionKey: 'social_gallery',
      sectionType: 'social_gallery',
      title: 'Inside Collector Spaces',
      subtitle: '@storyart.gallery — Share your wall stories with us.',
      content: {
        images: [
          { src: '/images/hero-gallery.jpg', caption: 'Sunlit Diptych · Mumbai Residence' },
          { src: '/images/impasto-terracotta-oak.jpg', caption: 'Impasto Study in White Oak' },
          { src: '/images/botanical-sage-brass.jpg', caption: 'Champagne Brass Botanical Pairing' },
          { src: '/images/custom-frame-studio.jpg', caption: 'Inside Our Framing Bench' },
        ],
      },
      displayOrder: 13,
      isVisible: true,
    },
    {
      sectionKey: 'newsletter',
      sectionType: 'newsletter',
      title: 'Join the Collector Journal',
      subtitle:
        'Receive private previews of upcoming Seven Days Live Auctions, limited edition releases, and interior framing notes.',
      content: { placeholder: 'Enter your email address', buttonLabel: 'Subscribe' },
      displayOrder: 14,
      isVisible: true,
    },
  ];

  for (const sec of homepageSeeds) {
    await HomepageSection.findOneAndUpdate(
      { sectionKey: sec.sectionKey },
      { $setOnInsert: sec },
      { upsert: true }
    );
  }

  // Platform Settings
  const settingSeeds = [
    { key: 'brand_name', group: 'general', value: 'STORY ART', description: 'Brand display title' },
    { key: 'brand_tagline', group: 'general', value: 'Every Frame Tells a Story.', description: 'Official tagline' },
    { key: 'tax_rate_percent', group: 'tax', value: 12, description: 'Default GST percentage' },
    { key: 'free_shipping_threshold', group: 'shipping', value: 2999, description: 'Free standard shipping threshold (INR)' },
    { key: 'default_shipping_fee', group: 'shipping', value: 199, description: 'Standard shipping fee (INR)' },
    { key: 'auction_payment_deadline_hours', group: 'auction', value: 24, description: 'Winner payment window hours' },
  ];

  for (const s of settingSeeds) {
    await Setting.findOneAndUpdate({ key: s.key }, { $setOnInsert: s }, { upsert: true });
  }

  // Ensure uploads dir exists
  await fs.mkdir(path.resolve(process.cwd(), 'uploads'), { recursive: true });

  console.log('[Seed] Completed successfully!');
  console.log('--- Demo Credentials ---');
  console.log('Super Admin: admin@storyart.gallery / StoryArtAdmin!2026');
  console.log('Product Mgr: curator@storyart.gallery / StoryArtAdmin!2026');
  console.log('Collector 1: collector@storyart.gallery / Collector!2026');
  console.log('Collector 2: ananya@storyart.gallery / Collector!2026');

  if (!skipDisconnect) {
    await disconnectDatabase();
  }
};

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('[Seed] Error:', err);
    process.exit(1);
  });
}
