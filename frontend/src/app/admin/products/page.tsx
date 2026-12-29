'use client';

import { useEffect, useState } from 'react';
import { Download, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { ImageGalleryManager } from '@/components/features/admin/ImageGalleryManager';
import {
  ProductVariantsEditor,
  stockKey,
  type ProductColorDraft,
} from '@/components/features/admin/ProductVariantsEditor';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ProductImage } from '@/components/ui/ProductImage';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/StateViews';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/context/ToastProvider';
import {
  adminDeleteProduct,
  adminGetProducts,
  adminSaveProduct,
  getAdminSignedUrl,
  slugify,
  uploadPublicAsset,
  type AdminProductRow,
} from '@/lib/supabase/adminData';
import { formatFileSize, formatINR } from '@/lib/format';
import type {
  GarmentIllustrationType,
  ProductCategorySlug,
  ProductPrintFile,
  SizeChartRow,
} from '@/types';

const CATEGORY_OPTIONS: Array<{ value: ProductCategorySlug; label: string }> = [
  { value: 'mens', label: "Men's Wear" },
  { value: 'womens', label: "Women's Wear" },
  { value: 'essentials', label: 'Essentials' },
  { value: 'workwear', label: 'Studio Workwear' },
];

const PRODUCT_SIZE_OPTIONS = [
  'XXS',
  'XS',
  'S',
  'M',
  'L',
  'XL',
  '2XL',
  '3XL',
  '4XL',
  '28',
  '30',
  '32',
  '34',
  '36',
  '38',
  '40',
  '42',
  'Free Size',
];

const COLOR_PRESETS: Array<{ label: string; token: string }> = [
  { label: 'Black', token: 'ink' },
  { label: 'White', token: 'white' },
  { label: 'Charcoal', token: 'on-dark-line' },
  { label: 'Ecru', token: 'placeholder' },
  { label: 'Ochre', token: 'gold-deep' },
  { label: 'Khaki', token: 'gold-text' },
  { label: 'Maroon', token: 'error' },
];

const ILLUSTRATION_OPTIONS = [
  { value: 'tshirt', label: 'T-Shirt' },
  { value: 'shirt', label: 'Shirt' },
  { value: 'kurta', label: 'Kurta' },
  { value: 'trousers', label: 'Trousers' },
  { value: 'activewear', label: 'Activewear' },
];

interface VariantDraft {
  size: string;
  color: string;
  colorHex: string;
  stock: string;
  sku: string;
}

export default function AdminProductsPage() {
  const { showToast } = useToast();

  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProductRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPrintFile, setUploadingPrintFile] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<ProductCategorySlug>('essentials');
  const [price, setPrice] = useState('599');
  const [illustration, setIllustration] = useState<GarmentIllustrationType>('tshirt');
  const [featured, setFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [fabricDetails, setFabricDetails] = useState('100% combed cotton, 180 GSM.');
  const [fitDetails, setFitDetails] = useState('Regular studio fit.');
  const [careInstructions, setCareInstructions] = useState('Machine wash cold, dry in shade.');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [hasPrintFile, setHasPrintFile] = useState(false);
  const [printFile, setPrintFile] = useState<ProductPrintFile | null>(null);
  const [printPrice, setPrintPrice] = useState('0');

  const [variantColors, setVariantColors] = useState<ProductColorDraft[]>([
    { id: 'c-default-black', color: 'Black', colorHex: 'ink', gallery: [] },
  ]);
  const [variantSizes, setVariantSizes] = useState<string[]>(['M', 'L']);
  const [variantStockMap, setVariantStockMap] = useState<Record<string, string>>({
    'c-default-black::M': '10',
    'c-default-black::L': '10',
  });

  const [chartUnit, setChartUnit] = useState<'inches' | 'cm'>('inches');
  const [chartNote, setChartNote] = useState('Finished garment measurements.');
  const [chartRows, setChartRows] = useState<SizeChartRow[]>([
    { size: 'M', chest: '40', waist: '39', length: '28', shoulder: '18' },
    { size: 'L', chest: '42', waist: '41', length: '29', shoulder: '19' },
  ]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await adminGetProducts();
        if (!cancelled) setProducts(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load products.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setCategory('essentials');
    setPrice('599');
    setIllustration('tshirt');
    setFeatured(false);
    setIsActive(true);
    setShortDescription('');
    setDescription('');
    setFabricDetails('100% combed cotton, 180 GSM.');
    setFitDetails('Regular studio fit.');
    setCareInstructions('Machine wash cold, dry in shade.');
    setImageUrl(null);
    setGalleryUrls([]);
    setHasPrintFile(false);
    setPrintFile(null);
    setPrintPrice('0');
    setVariantColors([{ id: 'c-default-black', color: 'Black', colorHex: 'ink', gallery: [] }]);
    setVariantSizes(['M', 'L']);
    setVariantStockMap({
      'c-default-black::M': '10',
      'c-default-black::L': '10',
    });
    setChartUnit('inches');
    setChartNote('Finished garment measurements.');
    setChartRows([
      { size: 'M', chest: '40', waist: '39', length: '28', shoulder: '18' },
      { size: 'L', chest: '42', waist: '41', length: '29', shoulder: '19' },
    ]);
    setModalOpen(true);
  };

  const openEdit = (p: AdminProductRow) => {
    setEditing(p);
    setName(p.name);
    setSlug(p.slug);
    setCategory(p.category);
    setPrice(String(p.price));
    setIllustration(p.illustration);
    setFeatured(Boolean(p.featured));
    setIsActive(p.isActive);
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setFabricDetails(p.fabricDetails);
    setFitDetails(p.fitDetails);
    setCareInstructions(p.careInstructions);
    setImageUrl(p.image);
    const initialGallery = Array.from(
      new Set(
        [...(p.gallery ?? []), p.image].filter(
          (u): u is string => typeof u === 'string' && u.trim().length > 0
        )
      )
    );
    setGalleryUrls(initialGallery);
    setHasPrintFile(Boolean(p.printFile));
    setPrintFile(p.printFile ?? null);
    setPrintPrice(String(p.printFile?.priceInr ?? 0));
    // Group existing variants into Colors (with per-color gallery), Sizes, and Stock Matrix
    const colorMap = new Map<string, ProductColorDraft>();
    const sizeList: string[] = [];
    const nextStockMap: Record<string, string> = {};
    p.variants.forEach((v, idx) => {
      const key = v.color.trim().toLowerCase();
      let colorEntry = colorMap.get(key);
      if (!colorEntry) {
        colorEntry = {
          id: `c-${idx}-${key.replace(/[^a-z0-9]/g, '') || 'color'}`,
          color: v.color,
          colorHex: v.colorHex,
          gallery: [],
        };
        colorMap.set(key, colorEntry);
      }
      const imgs = [...(v.gallery ?? []), v.image ?? ''].filter(
        (u): u is string => typeof u === 'string' && u.trim().length > 0
      );
      if (imgs.length > 0) {
        colorEntry.gallery = Array.from(new Set([...colorEntry.gallery, ...imgs]));
      }
      if (!sizeList.includes(v.size)) sizeList.push(v.size);
      nextStockMap[stockKey(colorEntry.id, v.size)] = String(v.stock);
    });
    const parsedColors = Array.from(colorMap.values());
    setVariantColors(
      parsedColors.length > 0
        ? parsedColors
        : [{ id: 'c-default-black', color: 'Black', colorHex: 'ink', gallery: [] }]
    );
    setVariantSizes(sizeList.length > 0 ? sizeList : ['M', 'L']);
    setVariantStockMap(nextStockMap);
    setChartUnit(p.sizeChart.unit);
    setChartNote(p.sizeChart.note);
    setChartRows(p.sizeChart.rows);
    setModalOpen(true);
  };

  const handleUploadGalleryFile = async (file: File): Promise<string> => {
    const url = await uploadPublicAsset(file, 'products', slug || slugify(name));
    showToast('Product image uploaded to Cloudinary.');
    return url;
  };

  const handleUploadColorImage = async (file: File, colorName: string): Promise<string> => {
    const colorSlug = slugify(`${slug || slugify(name) || 'product'}-${colorName}`);
    const url = await uploadPublicAsset(file, 'products', colorSlug);
    showToast(`${colorName} image uploaded to Cloudinary.`);
    return url;
  };

  const handleTestPrintFile = async (rawUrl: string) => {
    try {
      if (rawUrl.startsWith('r2://')) {
        const key = rawUrl.slice('r2://'.length);
        const signed = await getAdminSignedUrl('r2', key);
        window.open(signed, '_blank', 'noopener,noreferrer');
        return;
      }
      window.open(rawUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open print file.');
    }
  };

  const handlePrintFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPrintFile(true);
    try {
      const url = await uploadPublicAsset(
        file,
        'product-prints',
        slug || slugify(name) || 'tshirt-print'
      );
      setHasPrintFile(true);
      setPrintFile({
        fileName: file.name,
        url,
        sizeBytes: file.size,
        priceInr: Math.max(0, Number(printPrice) || 0),
      });
      showToast('Print file uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Print file upload failed.');
    } finally {
      setUploadingPrintFile(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (slug || slugify(name)).trim();
    if (!name.trim() || !cleanSlug) {
      showToast('Product name and slug are required.');
      return;
    }

    // Validate duplicate color names
    const validColors = variantColors.filter((c) => c.color.trim().length > 0);
    const seenColorNames = new Set<string>();
    for (const c of validColors) {
      const lower = c.color.trim().toLowerCase();
      if (seenColorNames.has(lower)) {
        showToast(`Duplicate colour "${c.color}". Please merge or rename it.`);
        return;
      }
      seenColorNames.add(lower);
    }

    const flattenedVariants = validColors.flatMap((c) =>
      variantSizes
        .filter((sz) => sz.trim().length > 0)
        .map((sz) => ({
          size: sz.trim(),
          color: c.color.trim(),
          colorHex: c.colorHex,
          stock: Math.max(0, Number(variantStockMap[stockKey(c.id, sz)] ?? 0) || 0),
          imageUrl: c.gallery[0] ?? null,
          galleryUrls: c.gallery,
        }))
    );

    const categoryLabel =
      CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? 'Essentials';

    setSaving(true);
    try {
      await adminSaveProduct({
        id: editing?.id,
        name: name.trim(),
        slug: cleanSlug,
        category,
        categoryLabel,
        price: Math.max(1, Number(price) || 1),
        illustration,
        featured,
        isActive,
        shortDescription: shortDescription.trim(),
        description: description.trim() || shortDescription.trim(),
        fabricDetails: fabricDetails.trim(),
        fitDetails: fitDetails.trim(),
        careInstructions: careInstructions.trim(),
        imageUrl: galleryUrls[0] ?? imageUrl ?? null,
        galleryUrls,
        printFile:
          hasPrintFile && printFile
            ? {
                ...printFile,
                priceInr: Math.max(0, Number(printPrice) || 0),
              }
            : null,
        sizeChart: {
          unit: chartUnit,
          note: chartNote.trim(),
          rows: chartRows.filter((r) => r.size.trim()),
        },
        variants: flattenedVariants,
      });

      showToast(editing ? 'Product updated.' : 'Product created.');
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: AdminProductRow) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await adminDeleteProduct(p.id);
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      showToast('Product deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const filtered = products.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
            Products &amp; Variants
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Manage apparel listings, product photos, size/colour stock and size charts.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          New product
        </Button>
      </div>

      <div className="max-w-sm">
        <Input
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Add a new garment product or import starter data from Admin Overview."
          actionLabel="Add product"
          onAction={openNew}
        />
      ) : (
        <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
          {filtered.map((p) => {
            const totalStock = p.variants.reduce((sum, v) => sum + v.stock, 0);
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <div className="w-20 shrink-0 overflow-hidden rounded-[4px] border border-line">
                    <ProductImage src={p.image} alt={p.name} type={p.illustration} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-extrabold text-ink">{p.name}</h2>
                      <Badge variant={p.isActive ? 'success' : 'outline'}>
                        {p.isActive ? 'Active' : 'Hidden'}
                      </Badge>
                      {p.printFile && <Badge variant="gold">Print file</Badge>}
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                      {p.categoryLabel}, <strong className="text-ink">{formatINR(p.price)}</strong>,{' '}
                      {p.variants.length} variants ({totalStock} pcs in stock)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                    Edit
                  </Button>
                  <Button variant="danger-text" size="sm" onClick={() => handleDelete(p)}>
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit: ${editing.name}` : 'Add new product'}
        maxWidthClassName="max-w-[780px]"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Product name *"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!editing) setSlug(slugify(e.target.value));
              }}
              required
            />
            <Input
              label="URL slug *"
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              required
            />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategorySlug)}
              options={CATEGORY_OPTIONS}
            />
            <Input
              label="Price (₹) *"
              type="number"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            <Select
              label="Fallback illustration"
              value={illustration}
              onChange={(e) => setIllustration(e.target.value as GarmentIllustrationType)}
              options={ILLUSTRATION_OPTIONS}
            />
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Visible in store
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Featured on home page
              </label>
            </div>
          </div>

          {/* Product gallery images (Cloudinary) with preview & inline crop */}
          <ImageGalleryManager
            images={galleryUrls}
            onChange={(next) => {
              setGalleryUrls(next);
              setImageUrl(next[0] ?? null);
            }}
            onUploadFile={handleUploadGalleryFile}
            label="Product images (Cloudinary)"
            helperText="Upload one or multiple product photos. The first image is the cover thumbnail."
          />

          {/* T-shirt Print File upload (Cloudflare R2 private storage) */}
          <div className="rounded-[6px] border border-line bg-cream p-4">
            <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
              <input
                type="checkbox"
                checked={hasPrintFile}
                onChange={(e) => setHasPrintFile(e.target.checked)}
                className="h-4 w-4 accent-ink"
              />
              Offer printable artwork / print file (private Cloudflare R2)
            </label>
            <p className="mt-1 text-[12px] text-muted">
              Upload any file type (ZIP, CDR, PDF, AI, PNG, SVG, etc.). Stored privately in R2 and served via one-time 60-second anti-share links.
            </p>

            {hasPrintFile && (
              <div className="mt-3 space-y-3 border-t border-line pt-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-input-border bg-white px-3 py-2 text-[13px] font-bold text-ink hover:border-ink">
                    <Upload className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    <span>{uploadingPrintFile ? 'Uploading...' : 'Upload print file'}</span>
                    <input
                      type="file"
                      className="sr-only"
                      onChange={(e) => handlePrintFileUpload(e.target.files?.[0])}
                    />
                  </label>

                  {printFile && (
                    <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-line bg-paper px-3 py-1.5 text-[12px]">
                      <span className="font-semibold text-ink">{printFile.fileName}</span>
                      {printFile.sizeBytes ? (
                        <span className="text-muted">({formatFileSize(printFile.sizeBytes)})</span>
                      ) : null}
                      {printFile.url.startsWith('r2://') && (
                        <Badge variant="cream">R2 Private</Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTestPrintFile(printFile.url)}
                        className="inline-flex items-center gap-1 font-bold text-gold-text hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintFile(null)}
                        className="font-medium text-error hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                <Input
                  placeholder="Or paste print file URL (https://... or /prints/...)"
                  value={printFile?.url ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    if (!val) {
                      setPrintFile(null);
                    } else {
                      setPrintFile({
                        fileName: printFile?.fileName || val.split('/').pop() || 'tshirt-print.pdf',
                        url: val,
                        sizeBytes: printFile?.sizeBytes,
                        priceInr: Math.max(0, Number(printPrice) || 0),
                      });
                    }
                  }}
                />

                <div className="max-w-xs space-y-1">
                  <span className="block text-[13px] font-bold text-ink">
                    Print file price (₹) — 0 for Free
                  </span>
                  <div className="flex h-10 items-center overflow-hidden rounded-[6px] border border-input-border bg-paper focus-within:border-ink">
                    <span className="flex h-full items-center border-r border-line bg-cream px-3 text-[13px] font-semibold text-muted">
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={printPrice}
                      onChange={(e) => setPrintPrice(e.target.value.replace(/\D/g, ''))}
                      className="h-full w-full bg-transparent px-3 text-[14px] font-semibold text-ink focus:outline-none"
                      aria-label="Print file price in rupees"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <Input
            label="Short description *"
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            required
          />
          <Textarea
            label="Full description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Fabric details"
              value={fabricDetails}
              onChange={(e) => setFabricDetails(e.target.value)}
            />
            <Input
              label="Fit details"
              value={fitDetails}
              onChange={(e) => setFitDetails(e.target.value)}
            />
            <Input
              label="Care instructions"
              value={careInstructions}
              onChange={(e) => setCareInstructions(e.target.value)}
            />
          </div>

          {/* Variants: Colours + Per-colour images + Colour × Size stock matrix */}
          <ProductVariantsEditor
            colors={variantColors}
            onColorsChange={setVariantColors}
            sizes={variantSizes}
            onSizesChange={setVariantSizes}
            stockMap={variantStockMap}
            onStockMapChange={setVariantStockMap}
            onUploadColorImage={handleUploadColorImage}
          />

          {/* Size chart builder */}
          <div className="rounded-[6px] border border-line p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-extrabold text-ink">Size chart</h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setChartRows((prev) => [
                    ...prev,
                    { size: 'XL', chest: '44', waist: '43', length: '30', shoulder: '20' },
                  ])
                }
              >
                + Add row
              </Button>
            </div>
            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                label="Unit"
                value={chartUnit}
                onChange={(e) => setChartUnit(e.target.value as 'inches' | 'cm')}
                options={[
                  { value: 'inches', label: 'Inches' },
                  { value: 'cm', label: 'Centimetres (cm)' },
                ]}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Chart note"
                  value={chartNote}
                  onChange={(e) => setChartNote(e.target.value)}
                />
              </div>
            </div>
            <div className="mb-1.5 hidden grid-cols-6 gap-2 text-[12px] font-bold text-muted sm:grid">
              <span>Size</span>
              <span>Chest ({chartUnit === 'cm' ? 'cm' : 'in'})</span>
              <span>Waist ({chartUnit === 'cm' ? 'cm' : 'in'})</span>
              <span>Length ({chartUnit === 'cm' ? 'cm' : 'in'})</span>
              <span>Shoulder ({chartUnit === 'cm' ? 'cm' : 'in'})</span>
              <span />
            </div>
            <div className="space-y-2">
              {chartRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:items-end">
                  <div className="sm:hidden">
                    <Input
                      label="Size"
                      placeholder="Size"
                      aria-label={`Row ${idx + 1} size`}
                      value={row.size}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="hidden sm:block">
                    <Input
                      placeholder="Size"
                      aria-label={`Row ${idx + 1} size`}
                      value={row.size}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="sm:hidden">
                    <Input
                      label={`Chest (${chartUnit === 'cm' ? 'cm' : 'in'})`}
                      placeholder="Chest"
                      value={row.chest}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, chest: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="hidden sm:block">
                    <Input
                      placeholder="Chest"
                      aria-label={`Row ${idx + 1} chest`}
                      value={row.chest}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, chest: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="sm:hidden">
                    <Input
                      label={`Waist (${chartUnit === 'cm' ? 'cm' : 'in'})`}
                      placeholder="Waist"
                      value={row.waist}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, waist: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="hidden sm:block">
                    <Input
                      placeholder="Waist"
                      aria-label={`Row ${idx + 1} waist`}
                      value={row.waist}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, waist: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="sm:hidden">
                    <Input
                      label={`Length (${chartUnit === 'cm' ? 'cm' : 'in'})`}
                      placeholder="Length"
                      value={row.length}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, length: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="hidden sm:block">
                    <Input
                      placeholder="Length"
                      aria-label={`Row ${idx + 1} length`}
                      value={row.length}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, length: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="sm:hidden">
                    <Input
                      label={`Shoulder (${chartUnit === 'cm' ? 'cm' : 'in'})`}
                      placeholder="Shoulder"
                      value={row.shoulder ?? ''}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, shoulder: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <div className="hidden sm:block">
                    <Input
                      placeholder="Shoulder"
                      aria-label={`Row ${idx + 1} shoulder`}
                      value={row.shoulder ?? ''}
                      onChange={(e) =>
                        setChartRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, shoulder: e.target.value } : r))
                        )
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="danger-text"
                    size="sm"
                    onClick={() => setChartRows((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create product'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
