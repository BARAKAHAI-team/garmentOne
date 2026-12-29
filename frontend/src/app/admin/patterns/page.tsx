'use client';

import { useEffect, useState } from 'react';
import { Check, Download, Minus, Pencil, Plus, Star, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { ImageGalleryManager } from '@/components/features/admin/ImageGalleryManager';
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
  adminDeletePattern,
  adminGetPatterns,
  adminSavePattern,
  adminSetPatternFeatured,
  deletePatternFile,
  getAdminSignedUrl,
  getPatternFiles,
  slugify,
  uploadPrivatePatternFile,
  uploadPublicAsset,
  type AdminPatternRow,
} from '@/lib/supabase/adminData';
import { formatFileSize, formatINR } from '@/lib/format';
import type {
  GarmentIllustrationType,
  PatternCategorySlug,
  PatternFileRecord,
} from '@/types';

import {
  ADULT_TOP_SIZE_OPTIONS,
  PATTERN_CATEGORY_SIZE_PRESETS,
  TROUSER_SIZE_OPTIONS,
  patternMatchesSizeFilter,
} from '@/lib/config';

const CATEGORY_OPTIONS = [
  { value: 'infants', label: 'Infants (0–18 months)' },
  { value: 'kids', label: 'Kids wear (2–16 years)' },
  { value: 'mens', label: 'Men (XXS to 4XL)' },
  { value: 'womens', label: 'Women (XXS to 4XL)' },
];

const ILLUSTRATION_OPTIONS = [
  { value: 'shirt', label: 'Shirt' },
  { value: 'kurta', label: 'Kurta / Dress' },
  { value: 'trousers', label: 'Trousers' },
  { value: 'tshirt', label: 'T-Shirt' },
  { value: 'kids', label: 'Kids Wear' },
  { value: 'activewear', label: 'Activewear' },
];

const STATUS_OPTIONS = [
  { value: 'approved', label: 'Approved (Live)' },
  { value: 'pending', label: 'Pending review' },
  { value: 'rejected', label: 'Rejected / Hidden' },
];

export default function AdminPatternsPage() {
  const { showToast } = useToast();

  const [patterns, setPatterns] = useState<AdminPatternRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | PatternCategorySlug>('all');
  const [filterSize, setFilterSize] = useState<string>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPatternRow | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<PatternCategorySlug>('mens');
  const [illustration, setIllustration] = useState<GarmentIllustrationType>('shirt');
  const [status, setStatus] = useState<'approved' | 'pending' | 'rejected'>('approved');
  const [featured, setFeatured] = useState(false);
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState('299');
  const [hasPrintOption, setHasPrintOption] = useState(true);
  const [brownSheetPrice, setBrownSheetPrice] = useState('240');
  const [whiteSheetPrice, setWhiteSheetPrice] = useState('260');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [sizesCovered, setSizesCovered] = useState('XXS to 4XL');
  const [includedText, setIncludedText] = useState('A0 plotter file\nA4 tiled printable sheets');
  const [licenseTerms, setLicenseTerms] = useState(
    'Single-user commercial license. Non-transferable.'
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);

  // Private pattern design files (stored on Cloudflare R2)
  const [existingFiles, setExistingFiles] = useState<PatternFileRecord[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await adminGetPatterns();
        if (!cancelled) setPatterns(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load patterns.');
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
    setTitle('');
    setSlug('');
    setCategory('mens');
    setIllustration('shirt');
    setStatus('approved');
    setFeatured(false);
    setIsFree(true);
    setPrice('299');
    setHasPrintOption(true);
    setBrownSheetPrice('240');
    setWhiteSheetPrice('260');
    setShortDescription('');
    setDescription('');
    setSizesCovered('XXS to 4XL');
    setIncludedText('A0 plotter file\nA4 tiled printable sheets');
    setLicenseTerms('Single-user commercial license. Non-transferable.');
    setImageUrl(null);
    setGalleryUrls([]);
    setExistingFiles([]);
    setPendingFiles([]);
    setModalOpen(true);
  };

  const openEdit = async (p: AdminPatternRow) => {
    setEditing(p);
    setTitle(p.title);
    setSlug(p.slug);
    setCategory(p.category);
    setIllustration(p.illustration);
    setStatus(p.status);
    setFeatured(Boolean(p.featured));
    setIsFree(p.isFree);
    setPrice(String(p.price || 299));
    setHasPrintOption(p.hasPrintOption);
    const brown = p.brownSheetPrice ?? p.printPrice ?? 240;
    const white = p.whiteSheetPrice ?? brown;
    setBrownSheetPrice(String(brown));
    setWhiteSheetPrice(String(white));
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setSizesCovered(p.sizesCovered);
    setIncludedText(p.includedItems.join('\n'));
    setLicenseTerms(p.licenseTerms);
    setImageUrl(p.image);
    const initialGallery = Array.from(
      new Set(
        [...(p.gallery ?? []), p.image].filter(
          (u): u is string => typeof u === 'string' && u.trim().length > 0
        )
      )
    );
    setGalleryUrls(initialGallery);
    setPendingFiles([]);
    setExistingFiles([]);
    setModalOpen(true);

    try {
      const files = await getPatternFiles(p.id);
      setExistingFiles(files);
    } catch {
      // ignore if pattern_files not readable yet
    }
  };

  const handleUploadGalleryFile = async (file: File): Promise<string> => {
    const url = await uploadPublicAsset(file, 'patterns', slug || slugify(title));
    showToast('Image uploaded to Cloudinary.');
    return url;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = (slug || slugify(title)).trim();
    if (!title.trim() || !cleanSlug) {
      showToast('Pattern title and slug are required.');
      return;
    }

    setSaving(true);
    try {
      const saved = await adminSavePattern({
        id: editing?.id,
        title: title.trim(),
        slug: cleanSlug,
        category,
        illustration,
        status,
        featured,
        isFree,
        price: isFree ? 0 : Math.max(1, Number(price) || 0),
        hasPrintOption,
        printPrice: hasPrintOption ? Math.max(1, Number(brownSheetPrice) || 240) : undefined,
        brownSheetPrice: hasPrintOption ? Math.max(1, Number(brownSheetPrice) || 240) : undefined,
        whiteSheetPrice: hasPrintOption ? Math.max(1, Number(whiteSheetPrice) || 260) : undefined,
        formats: editing?.formats ?? [],
        shortDescription: shortDescription.trim(),
        description: description.trim() || shortDescription.trim(),
        sizesCovered: sizesCovered.trim(),
        seamAllowanceNote: '',
        includedItems: includedText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        licenseTerms: licenseTerms.trim(),
        imageUrl: galleryUrls[0] ?? imageUrl ?? null,
        galleryUrls,
      });

      // Upload any attached design files (ZIP, CDR, PDF, AI, DXF, XLSX, etc.) to Cloudflare R2
      for (const file of pendingFiles) {
        await uploadPrivatePatternFile(saved.id, file);
      }

      showToast(editing ? 'Pattern updated.' : 'Pattern created.');
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save pattern.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: AdminPatternRow) => {
    if (!window.confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try {
      await adminDeletePattern(p.id);
      setPatterns((prev) => prev.filter((item) => item.id !== p.id));
      showToast('Pattern deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete pattern.');
    }
  };

  const handleDownloadExisting = async (file: PatternFileRecord) => {
    try {
      const bucket = file.storageBucket === 'pattern-files' ? 'pattern-files' : 'r2';
      const url = await getAdminSignedUrl(bucket, file.storagePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not generate download link.');
    }
  };

  const handleDeleteExistingFile = async (file: PatternFileRecord) => {
    try {
      await deletePatternFile(file.id, file.storagePath);
      setExistingFiles((prev) => prev.filter((f) => f.id !== file.id));
      showToast(`Removed ${file.fileName}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove file.');
    }
  };

  const handleToggleFeatured = async (p: AdminPatternRow) => {
    const nextFeatured = !p.featured;
    setTogglingFeaturedId(p.id);
    try {
      await adminSetPatternFeatured(p.id, nextFeatured);
      setPatterns((prev) =>
        prev.map((item) => (item.id === p.id ? { ...item, featured: nextFeatured } : item))
      );
      showToast(
        nextFeatured
          ? `"${p.title}" is now featured on the home page.`
          : `"${p.title}" removed from home page featured.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update featured status.');
    } finally {
      setTogglingFeaturedId(null);
    }
  };

  const filtered = patterns.filter((p) => {
    if (featuredOnly && !p.featured) return false;
    if (filterCategory !== 'all' && p.category !== filterCategory) return false;
    if (filterSize !== 'all' && !patternMatchesSizeFilter(p.sizesCovered, filterSize)) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.title.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q);
  });

  const featuredCount = patterns.filter((p) => p.featured).length;

  const activeFilterPreset =
    filterCategory !== 'all' ? PATTERN_CATEGORY_SIZE_PRESETS[filterCategory] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
            Patterns &amp; Design Files
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Add pattern blocks, upload thumbnails and attach downloadable CAD/PDF/XLSX files.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          New pattern
        </Button>
      </div>

      <div className="space-y-3">
        <div className="max-w-sm">
          <Input
            placeholder="Search patterns..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Category chips */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: 'all' as const, label: 'All' },
            { value: 'infants' as const, label: 'Infants' },
            { value: 'kids' as const, label: 'Kids wear' },
            { value: 'mens' as const, label: 'Men' },
            { value: 'womens' as const, label: 'Women' },
          ].map((chip) => {
            const active = filterCategory === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => {
                  setFilterCategory(chip.value);
                  setFilterSize('all');
                }}
                className={`rounded-[6px] border px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-paper text-ink hover:border-ink'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFeaturedOnly((v) => !v)}
            aria-pressed={featuredOnly}
            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
              featuredOnly
                ? 'border-ink bg-gold text-ink font-semibold'
                : 'border-line bg-paper text-ink hover:border-ink'
            }`}
          >
            <Star
              className="h-3.5 w-3.5"
              strokeWidth={1.8}
              fill={featuredOnly ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            Featured ({featuredCount})
          </button>
        </div>

        {/* Size sub-category chips */}
        {activeFilterPreset && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] font-semibold text-muted">
              {activeFilterPreset.groupLabel}:
            </span>
            <button
              type="button"
              onClick={() => setFilterSize('all')}
              className={`rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                filterSize === 'all'
                  ? 'border-ink bg-gold text-ink font-semibold'
                  : 'border-line bg-cream text-muted hover:border-ink hover:text-ink'
              }`}
            >
              All sizes
            </button>
            {activeFilterPreset.options.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFilterSize(filterSize === sz ? 'all' : sz)}
                className={`rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                  filterSize === sz
                    ? 'border-ink bg-gold text-ink font-semibold'
                    : 'border-line bg-cream text-muted hover:border-ink hover:text-ink'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        )}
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
          title="No patterns found"
          description="Create your first pattern or import starter data from Admin Overview."
          actionLabel="Add pattern"
          onAction={openNew}
        />
      ) : (
        <div className="divide-y divide-line rounded-[10px] border border-line bg-paper">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <div className="w-20 shrink-0 overflow-hidden rounded-[4px] border border-line">
                  <ProductImage
                    src={p.image && p.image.startsWith('https://') ? p.image : null}
                    alt={p.title}
                    type={p.illustration}
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-extrabold text-ink">{p.title}</h2>
                    <Badge variant={p.status === 'approved' ? 'success' : p.status === 'pending' ? 'gold' : 'error'}>
                      {p.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                    {p.categoryLabel} &middot;{' '}
                    <strong className="text-ink">{p.isFree ? 'Free' : formatINR(p.price)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-ink select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(p.featured)}
                    disabled={togglingFeaturedId === p.id}
                    onChange={() => handleToggleFeatured(p)}
                    className="h-4 w-4 accent-ink cursor-pointer"
                  />
                  <span>Featured</span>
                </label>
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
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit: ${editing.title}` : 'Add new pattern'}
        maxWidthClassName="max-w-[740px]"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Pattern title *"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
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
              onChange={(e) => {
                const nextCat = e.target.value as PatternCategorySlug;
                setCategory(nextCat);
                if (!editing) {
                  setSizesCovered(PATTERN_CATEGORY_SIZE_PRESETS[nextCat].summary);
                }
              }}
              options={CATEGORY_OPTIONS}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'approved' | 'pending' | 'rejected')}
              options={STATUS_OPTIONS}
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
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Featured on home page
              </label>
            </div>
          </div>

          <div className="space-y-4 rounded-[8px] border border-line bg-cream p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-bold text-ink">1. Digital downloadable file</p>
                <p className="text-[12px] text-muted">
                  Choose whether the softcopy download is free or priced.
                </p>
              </div>
              <div className="inline-flex rounded-[6px] border border-line bg-paper p-0.5">
                <button
                  type="button"
                  onClick={() => setIsFree(true)}
                  className={`rounded-[5px] px-3 py-1.5 text-[13px] font-semibold cursor-pointer transition-colors ${
                    isFree ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                  }`}
                >
                  Free (₹0)
                </button>
                <button
                  type="button"
                  onClick={() => setIsFree(false)}
                  className={`rounded-[5px] px-3 py-1.5 text-[13px] font-semibold cursor-pointer transition-colors ${
                    !isFree ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
                  }`}
                >
                  Priced
                </button>
              </div>
            </div>

            {!isFree && (
              <div className="max-w-xs space-y-2">
                <span className="block text-[13px] font-bold text-ink">
                  Digital file price (₹)
                </span>
                <div className="flex h-10 items-center overflow-hidden rounded-[6px] border border-input-border bg-paper focus-within:border-ink">
                  <span className="flex h-full items-center border-r border-line bg-cream px-3 text-[13px] font-semibold text-muted">
                    ₹
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={price}
                    onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
                    className="h-full w-full bg-transparent px-3 text-[14px] font-semibold text-ink focus:outline-none"
                    aria-label="Digital file price in rupees"
                  />
                  <button
                    type="button"
                    onClick={() => setPrice(String(Math.max(1, (Number(price) || 0) - 50)))}
                    className="flex h-full items-center border-l border-line px-2.5 text-muted hover:bg-cream hover:text-ink cursor-pointer"
                    aria-label="Decrease digital price by 50"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrice(String((Number(price) || 0) + 50))}
                    className="flex h-full items-center border-l border-line px-2.5 text-muted hover:bg-cream hover:text-ink cursor-pointer"
                    aria-label="Increase digital price by 50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-line pt-4">
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={hasPrintOption}
                  onChange={(e) => setHasPrintOption(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                2. Physical sheets (Brown Sheet &amp; White Sheet)
              </label>
              {hasPrintOption && (
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    {
                      label: 'Brown Sheet price',
                      value: brownSheetPrice,
                      setValue: setBrownSheetPrice,
                      swatch: 'bg-[#c8a878]',
                    },
                    {
                      label: 'White Sheet price',
                      value: whiteSheetPrice,
                      setValue: setWhiteSheetPrice,
                      swatch: 'bg-white',
                    },
                  ].map((sheet) => (
                    <div key={sheet.label} className="space-y-1.5 rounded-[6px] border border-line bg-paper p-3">
                      <span className="flex items-center gap-2 text-[13px] font-bold text-ink">
                        <span
                          aria-hidden="true"
                          className={`h-3.5 w-3.5 rounded-[3px] border border-ink/25 ${sheet.swatch}`}
                        />
                        {sheet.label}
                      </span>
                      <div className="flex h-10 items-center overflow-hidden rounded-[6px] border border-input-border bg-paper focus-within:border-ink">
                        <span className="flex h-full items-center border-r border-line bg-cream px-3 text-[13px] font-semibold text-muted">
                          ₹
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={sheet.value}
                          onChange={(e) => sheet.setValue(e.target.value.replace(/\D/g, ''))}
                          className="h-full w-full bg-transparent px-3 text-[14px] font-semibold text-ink focus:outline-none"
                          aria-label={`${sheet.label} in rupees`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            sheet.setValue(String(Math.max(10, (Number(sheet.value) || 0) - 10)))
                          }
                          className="flex h-full items-center border-l border-line px-2.5 text-muted hover:bg-cream hover:text-ink cursor-pointer"
                          aria-label={`Decrease ${sheet.label} by 10`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sheet.setValue(String((Number(sheet.value) || 0) + 10))
                          }
                          className="flex h-full items-center border-l border-line px-2.5 text-muted hover:bg-cream hover:text-ink cursor-pointer"
                          aria-label={`Increase ${sheet.label} by 10`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Gallery images (Cloudinary) with preview & crop */}
          <ImageGalleryManager
            images={galleryUrls}
            onChange={(next) => {
              setGalleryUrls(next);
              setImageUrl(next[0] ?? null);
            }}
            onUploadFile={handleUploadGalleryFile}
            label="Pattern images (Cloudinary)"
            helperText="Upload one or more photos/drawings. Single uploads open the crop & preview tool. The first image is the cover thumbnail."
          />

          {/* Private downloadable design files (Cloudflare R2) */}
          <div className="rounded-[6px] border border-line bg-white p-4">
            <p className="text-[13px] font-bold text-ink">
              Pattern file(s) (private Cloudflare R2)
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              Upload any file type — ZIP, CDR, PDF, AI, DXF, XLSX, etc. Files stay private in R2 and customers receive a one-time 60-second download link.
            </p>

            {existingFiles.length > 0 && (
              <ul className="mt-3 divide-y divide-line rounded-[4px] border border-line bg-cream">
                {existingFiles.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                    <span className="min-w-0 truncate">
                      <strong>{f.fileName}</strong>{' '}
                      <span className="text-muted">({formatFileSize(f.sizeBytes)})</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadExisting(f)}
                        className="inline-flex items-center gap-1 font-bold text-gold-text hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExistingFile(f)}
                        className="font-medium text-error hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[4px] border border-dashed border-input-border bg-cream/40 px-3.5 py-3 text-[13px] transition-colors hover:border-ink">
                <span className="inline-flex items-center gap-2 font-medium text-ink">
                  <Upload className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
                  <span>Choose file(s) to upload (ZIP, CDR, PDF, AI, DXF, etc.)</span>
                </span>
                <input
                  type="file"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const chosen = Array.from(e.target.files ?? []);
                    if (chosen.length > 0) {
                      setPendingFiles((prev) => [...prev, ...chosen]);
                    }
                    e.target.value = '';
                  }}
                />
                <span className="shrink-0 font-bold text-gold-text">Browse</span>
              </label>

              {pendingFiles.length > 0 && (
                <ul className="divide-y divide-line rounded-[4px] border border-line bg-paper">
                  {pendingFiles.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]"
                    >
                      <span className="min-w-0 truncate text-ink">
                        <strong>{file.name}</strong>{' '}
                        <span className="text-muted">({formatFileSize(file.size)}) — queued</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="shrink-0 font-medium text-error hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
          <div className="space-y-3 rounded-[8px] border border-line bg-cream p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-bold text-ink">Sizes covered</p>
                <p className="text-[12px] text-muted">
                  {PATTERN_CATEGORY_SIZE_PRESETS[category].groupLabel}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[12px]">
                {category === 'mens' || category === 'womens' ? (
                  <>
                    {(() => {
                      const currentParts = sizesCovered
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const allAdultsSelected = ADULT_TOP_SIZE_OPTIONS.every((s) =>
                        currentParts.includes(s)
                      );
                      const allTrouserSelected = TROUSER_SIZE_OPTIONS.every((s) =>
                        currentParts.includes(s)
                      );
                      const toggleGroup = (groupSizes: readonly string[], isAllSelected: boolean) => {
                        if (isAllSelected) {
                          const next = currentParts.filter((s) => !groupSizes.includes(s));
                          setSizesCovered(next.join(', '));
                        } else {
                          const merged = Array.from(new Set([...currentParts, ...groupSizes]));
                          setSizesCovered(merged.join(', '));
                        }
                      };
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleGroup(ADULT_TOP_SIZE_OPTIONS, allAdultsSelected)}
                            aria-pressed={allAdultsSelected}
                            className={`font-semibold underline underline-offset-2 cursor-pointer ${
                              allAdultsSelected ? 'text-ink' : 'text-gold-text'
                            }`}
                          >
                            {allAdultsSelected ? '✓ All Adults (32–48)' : 'All Adults (32–48)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleGroup(TROUSER_SIZE_OPTIONS, allTrouserSelected)}
                            aria-pressed={allTrouserSelected}
                            className={`font-semibold underline underline-offset-2 cursor-pointer ${
                              allTrouserSelected ? 'text-ink' : 'text-gold-text'
                            }`}
                          >
                            {allTrouserSelected ? '✓ All Trouser (26–42)' : 'All Trouser (26–42)'}
                          </button>
                        </>
                      );
                    })()}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSizesCovered(PATTERN_CATEGORY_SIZE_PRESETS[category].summary)}
                    className="font-semibold text-gold-text underline underline-offset-2 cursor-pointer"
                  >
                    Select all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSizesCovered('')}
                  className="font-medium text-muted hover:text-ink cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {category === 'mens' || category === 'womens' ? (
              <div className="space-y-3">
                {[
                  { label: 'Adults (32–48)', options: ADULT_TOP_SIZE_OPTIONS },
                  { label: 'Trouser (26–42)', options: TROUSER_SIZE_OPTIONS },
                ].map((group) => (
                  <div key={group.label} className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-muted">{group.label}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.options.map((sz) => {
                        const currentParts = sizesCovered
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        const isIncluded = currentParts.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            aria-pressed={isIncluded}
                            onClick={() => {
                              const next = currentParts.includes(sz)
                                ? currentParts.filter((x) => x !== sz)
                                : [...currentParts, sz];
                              setSizesCovered(next.join(', '));
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                              isIncluded
                                ? 'border-ink bg-ink text-paper'
                                : 'border-line bg-paper text-ink hover:border-ink'
                            }`}
                          >
                            {isIncluded && (
                              <Check className="h-3 w-3 text-gold" strokeWidth={2.5} />
                            )}
                            <span>{sz}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {PATTERN_CATEGORY_SIZE_PRESETS[category].options.map((sz) => {
                  const currentParts = sizesCovered
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const isIncluded = currentParts.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      aria-pressed={isIncluded}
                      onClick={() => {
                        const next = currentParts.includes(sz)
                          ? currentParts.filter((x) => x !== sz)
                          : [...currentParts, sz];
                        setSizesCovered(next.join(', '));
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors duration-150 ${
                        isIncluded
                          ? 'border-ink bg-ink text-paper'
                          : 'border-line bg-paper text-ink hover:border-ink'
                      }`}
                    >
                      {isIncluded && (
                        <Check className="h-3.5 w-3.5 text-gold" strokeWidth={2.5} />
                      )}
                      <span>{sz}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <p className="border-t border-line pt-2.5 text-[12px] text-muted">
              Saved value:{' '}
              <span className="font-medium text-ink">
                {sizesCovered.trim() || 'No sizes selected'}
              </span>
            </p>
          </div>
          <Textarea
            label="Included items (one per line)"
            value={includedText}
            onChange={(e) => setIncludedText(e.target.value)}
          />
          <Input
            label="License terms"
            value={licenseTerms}
            onChange={(e) => setLicenseTerms(e.target.value)}
          />

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create pattern'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
