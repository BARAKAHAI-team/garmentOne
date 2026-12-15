'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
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
  slugify,
  uploadPublicAsset,
  type AdminProductRow,
} from '@/lib/supabase/adminData';
import { formatINR } from '@/lib/format';
import type {
  GarmentIllustrationType,
  ProductCategorySlug,
  SizeChartRow,
} from '@/types';

const CATEGORY_OPTIONS: Array<{ value: ProductCategorySlug; label: string }> = [
  { value: 'mens', label: "Men's Wear" },
  { value: 'womens', label: "Women's Wear" },
  { value: 'essentials', label: 'Essentials' },
  { value: 'workwear', label: 'Studio Workwear' },
];

const COLOR_TOKEN_OPTIONS = [
  { value: 'ink', label: 'Black (ink)' },
  { value: 'white', label: 'White' },
  { value: 'on-dark-line', label: 'Charcoal' },
  { value: 'placeholder', label: 'Ecru' },
  { value: 'gold-deep', label: 'Ochre' },
  { value: 'gold-text', label: 'Khaki' },
  { value: 'error', label: 'Maroon' },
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
  const [uploadingImage, setUploadingImage] = useState(false);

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

  const [variants, setVariants] = useState<VariantDraft[]>([
    { size: 'M', color: 'Black', colorHex: 'ink', stock: '10', sku: '' },
    { size: 'L', color: 'Black', colorHex: 'ink', stock: '10', sku: '' },
  ]);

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
    setVariants([
      { size: 'M', color: 'Black', colorHex: 'ink', stock: '10', sku: '' },
      { size: 'L', color: 'Black', colorHex: 'ink', stock: '10', sku: '' },
    ]);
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
    setVariants(
      p.variants.map((v) => ({
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        stock: String(v.stock),
        sku: '',
      }))
    );
    setChartUnit(p.sizeChart.unit);
    setChartNote(p.sizeChart.note);
    setChartRows(p.sizeChart.rows);
    setModalOpen(true);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadPublicAsset(file, 'products', slug || slugify(name));
      setImageUrl(url);
      showToast('Product image uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (slug || slugify(name)).trim();
    if (!name.trim() || !cleanSlug) {
      showToast('Product name and slug are required.');
      return;
    }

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
        imageUrl,
        sizeChart: {
          unit: chartUnit,
          note: chartNote.trim(),
          rows: chartRows.filter((r) => r.size.trim()),
        },
        variants: variants
          .filter((v) => v.size.trim() && v.color.trim())
          .map((v) => ({
            size: v.size.trim(),
            color: v.color.trim(),
            colorHex: v.colorHex,
            stock: Math.max(0, Number(v.stock) || 0),
            sku: v.sku.trim() || undefined,
          })),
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
        <div className="divide-y divide-line rounded-[6px] border border-line bg-white shadow-[var(--shadow-card)]">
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
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {p.categoryLabel} · <strong className="text-ink">{formatINR(p.price)}</strong> ·{' '}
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

          {/* Product image upload */}
          <div className="rounded-[6px] border border-line bg-cream p-4">
            <p className="mb-2 text-[13px] font-bold text-ink">Product image (public-assets)</p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-28 overflow-hidden rounded-[4px] border border-line bg-white">
                <ProductImage src={imageUrl} alt={name || 'Preview'} type={illustration} />
              </div>
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-input-border bg-white px-3 py-2 text-[13px] font-bold text-ink hover:border-ink">
                  <Upload className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  />
                </label>
                <Input
                  placeholder="Or paste image URL (e.g. /images/prod-tshirt.jpg)"
                  value={imageUrl ?? ''}
                  onChange={(e) => setImageUrl(e.target.value || null)}
                />
              </div>
            </div>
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

          {/* Variants builder */}
          <div className="rounded-[6px] border border-line p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-extrabold text-ink">Size &amp; colour variants</h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    { size: 'XL', color: 'Black', colorHex: 'ink', stock: '5', sku: '' },
                  ])
                }
              >
                + Add variant
              </Button>
            </div>
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <Input
                    placeholder="Size (e.g. M)"
                    value={v.size}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, size: e.target.value } : row))
                      )
                    }
                  />
                  <Input
                    placeholder="Colour"
                    value={v.color}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, color: e.target.value } : row))
                      )
                    }
                  />
                  <Select
                    value={v.colorHex}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, colorHex: e.target.value } : row
                        )
                      )
                    }
                    options={COLOR_TOKEN_OPTIONS}
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Stock"
                    value={v.stock}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, stock: e.target.value } : row))
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="danger-text"
                    size="sm"
                    onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>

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
            <div className="space-y-2">
              {chartRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  <Input
                    placeholder="Size"
                    value={row.size}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                      )
                    }
                  />
                  <Input
                    placeholder="Chest"
                    value={row.chest}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, chest: e.target.value } : r))
                      )
                    }
                  />
                  <Input
                    placeholder="Waist"
                    value={row.waist}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, waist: e.target.value } : r))
                      )
                    }
                  />
                  <Input
                    placeholder="Length"
                    value={row.length}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, length: e.target.value } : r))
                      )
                    }
                  />
                  <Input
                    placeholder="Shoulder"
                    value={row.shoulder ?? ''}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, shoulder: e.target.value } : r))
                      )
                    }
                  />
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
