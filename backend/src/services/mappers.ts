const PATTERN_CATEGORY_LABELS: Record<string, string> = {
  mens: 'Menswear',
  womens: 'Womenswear',
  kids: 'Kidswear',
  activewear: 'Activewear',
  ethnic: 'Ethnic & Kurta',
  basics: 'Basics & Blocks',
};

export function mapPatternRow(row: Record<string, unknown>) {
  const category = String(row.category_slug ?? 'mens');
  const rawImage = (row.image_url as string | null) ?? null;
  const imageUrl = rawImage && !rawImage.startsWith('/images/cat-') ? rawImage : null;
  const galleryRaw = Array.isArray(row.gallery_urls)
    ? (row.gallery_urls as (string | null)[]).filter((u) => !u || !u.startsWith('/images/cat-'))
    : [];
  const rawSeam = String(row.seam_allowance_note ?? '');
  let parsedBrown: number | undefined;
  let parsedWhite: number | undefined;
  if (rawSeam.startsWith('sheet_prices:')) {
    try {
      const parsed = JSON.parse(rawSeam.slice('sheet_prices:'.length)) as {
        brown?: number;
        white?: number;
      };
      if (typeof parsed.brown === 'number' && parsed.brown > 0) parsedBrown = parsed.brown;
      if (typeof parsed.white === 'number' && parsed.white > 0) parsedWhite = parsed.white;
    } catch {
      // Ignore malformed sheet price metadata
    }
  }
  const basePrintPrice = row.print_price_inr != null ? Number(row.print_price_inr) : undefined;
  const brownSheetPrice = parsedBrown ?? basePrintPrice;
  const whiteSheetPrice = parsedWhite ?? brownSheetPrice;

  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    category,
    categoryLabel: PATTERN_CATEGORY_LABELS[category] ?? category,
    shortDescription: String(row.short_description ?? ''),
    description: String(row.description ?? ''),
    formats: Array.isArray(row.formats) ? (row.formats as string[]) : [],
    isFree: Boolean(row.is_free),
    price: Number(row.price_inr ?? 0),
    hasPrintOption: Boolean(row.has_print_option),
    printPrice: brownSheetPrice,
    brownSheetPrice,
    whiteSheetPrice,
    includedItems: Array.isArray(row.included_items) ? (row.included_items as string[]) : [],
    sizesCovered: String(row.sizes_covered ?? ''),
    seamAllowanceNote: rawSeam.startsWith('sheet_prices:') ? '' : rawSeam,
    licenseTerms: String(row.license_terms ?? ''),
    illustration: String(row.illustration ?? 'shirt'),
    image: imageUrl,
    gallery: galleryRaw.length > 0 ? galleryRaw : [imageUrl],
    featured: Boolean(row.featured),
  };
}

export function mapVariantRow(row: Record<string, unknown>) {
  const rawImg = (row.image_url as string | null) ?? null;
  const img = rawImg && !rawImg.startsWith('/images/cat-') ? rawImg : null;
  const galleryRaw = Array.isArray(row.gallery_urls)
    ? (row.gallery_urls as (string | null)[]).filter(
        (u): u is string => typeof u === 'string' && u.trim().length > 0 && !u.startsWith('/images/cat-')
      )
    : [];
  return {
    id: String(row.id),
    size: String(row.size),
    color: String(row.color),
    colorHex: String(row.color_token ?? 'ink'),
    stock: Number(row.stock ?? 0),
    image: img ?? galleryRaw[0] ?? null,
    gallery: galleryRaw.length > 0 ? galleryRaw : img ? [img] : [],
  };
}

export function mapProductRow(
  row: Record<string, unknown>,
  variantRows: Record<string, unknown>[] = []
) {
  const rawImage = (row.image_url as string | null) ?? null;
  const imageUrl = rawImage && !rawImage.startsWith('/images/cat-') ? rawImage : null;
  const galleryRaw = Array.isArray(row.gallery_urls)
    ? (row.gallery_urls as (string | null)[]).filter((u) => !u || !u.startsWith('/images/cat-'))
    : [];
  const rawVariants = Array.isArray(row.product_variants)
    ? (row.product_variants as Record<string, unknown>[])
    : variantRows;

  const rawChart = row.size_chart as {
    unit?: string;
    note?: string;
    rows?: unknown[];
    printFile?: unknown;
  } | null;

  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category ?? 'essentials'),
    categoryLabel: String(row.category_label ?? 'Essentials'),
    shortDescription: String(row.short_description ?? ''),
    description: String(row.description ?? ''),
    fabricDetails: String(row.fabric_details ?? ''),
    fitDetails: String(row.fit_details ?? ''),
    careInstructions: String(row.care_instructions ?? ''),
    price: Number(row.price_inr ?? 0),
    illustration: String(row.illustration ?? 'tshirt'),
    image: imageUrl,
    gallery: galleryRaw.length > 0 ? galleryRaw : [imageUrl],
    variants: rawVariants.map(mapVariantRow),
    sizeChart: rawChart
      ? {
          unit: rawChart.unit ?? 'inches',
          note: rawChart.note ?? '',
          rows: Array.isArray(rawChart.rows) ? rawChart.rows : [],
        }
      : {
          unit: 'inches',
          note: '',
          rows: [],
        },
    printFile: rawChart?.printFile ?? null,
    featured: Boolean(row.featured),
  };
}

export function mapPostRow(row: Record<string, unknown>) {
  const rawCover = (row.image_url as string | null) ?? null;
  const coverImage = rawCover && !rawCover.startsWith('/images/cat-') ? rawCover : undefined;
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    excerpt: String(row.excerpt ?? ''),
    category: String(row.category ?? 'Production'),
    author: String(row.author ?? 'Garments One'),
    publishedAt: String(row.published_at ?? row.created_at ?? '').slice(0, 10),
    readTimeMinutes: Number(row.read_time_minutes ?? 4),
    illustration: String(row.illustration ?? 'shirt'),
    image: coverImage ?? null,
    coverImage,
    featured: Boolean(row.featured),
    body: Array.isArray(row.body) ? row.body : [],
  };
}

export function mapOrderRow(row: Record<string, unknown>) {
  const itemsRaw = Array.isArray(row.order_items)
    ? (row.order_items as Record<string, unknown>[])
    : [];
  const shipmentsRaw = Array.isArray(row.shipments)
    ? (row.shipments as Record<string, unknown>[])
    : row.shipments
      ? [row.shipments as Record<string, unknown>]
      : [];
  const ship = shipmentsRaw[0];

  const items = itemsRaw.map((i) => ({
    id: String(i.id),
    itemId: String(i.pattern_id ?? i.product_id ?? i.id),
    slug: String(i.slug ?? ''),
    title: String(i.title ?? ''),
    type: String(i.item_type),
    price: Number(i.unit_price_inr ?? 0),
    quantity: Number(i.quantity ?? 1),
    variantLabel: (i.variant_label as string | undefined) ?? undefined,
    formats: Array.isArray(i.formats) ? (i.formats as string[]) : undefined,
  }));

  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    createdAt: String(row.created_at ?? '').slice(0, 10),
    status: String(row.status ?? 'Placed'),
    subtotal: Number(row.subtotal_inr ?? 0),
    shipping: Number(row.shipping_inr ?? 0),
    total: Number(row.total_inr ?? 0),
    paymentMethod: String(row.payment_method ?? 'Razorpay'),
    paymentId: String(row.razorpay_payment_id ?? ''),
    items,
    shippingAddress: row.shipping_address ?? undefined,
    shipment: ship
      ? {
          carrier: String(ship.carrier ?? 'Shadowfax'),
          trackingNumber: String(ship.tracking_number ?? ''),
          trackingUrl: (ship.tracking_url as string | undefined) ?? undefined,
          estimatedDelivery: (ship.estimated_delivery as string | undefined) ?? undefined,
        }
      : undefined,
  };
}

export function mapJobOrderRow(row: Record<string, unknown>) {
  const attachmentsRaw = Array.isArray(row.job_attachments)
    ? (row.job_attachments as Record<string, unknown>[])
    : [];

  return {
    id: String(row.id),
    jobNumber: String(row.job_number),
    createdAt: String(row.created_at ?? '').slice(0, 10),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    service: String(row.service ?? 'Pattern making'),
    description: String(row.description ?? ''),
    attachments: attachmentsRaw.map((a) => {
      const storagePath = String(a.storage_path ?? '');
      const url = /^https?:\/\//i.test(storagePath) ? storagePath : undefined;
      return {
        name: String(a.file_name ?? a.name ?? ''),
        sizeBytes: Number(a.size_bytes ?? 0),
        mimeType: String(a.mime_type ?? 'application/octet-stream'),
        url,
      };
    }),
    status: String(row.status ?? 'Submitted'),
    notes: (row.notes as string | undefined) ?? undefined,
  };
}

export function mapEntitlementRow(row: Record<string, unknown>) {
  const pat = (row.patterns as Record<string, unknown> | null | undefined) ?? {};
  return {
    id: String(row.id),
    patternId: String(row.pattern_id),
    patternSlug: String(pat.slug ?? ''),
    category: String(pat.category_slug ?? 'mens'),
    title: String(pat.title ?? 'Pattern download'),
    formats: Array.isArray(pat.formats) ? (pat.formats as string[]) : ['PDF'],
    downloadsUsed: Number(row.downloads_used ?? 0),
    maxDownloads: Number(row.max_downloads ?? 5),
    acquiredAt: String(row.acquired_at ?? '').slice(0, 10),
    source: String(row.source ?? 'free'),
  };
}
