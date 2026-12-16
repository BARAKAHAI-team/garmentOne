'use client';

import { useEffect, useState } from 'react';
import { Download, Pencil, Plus, Trash2, Upload } from 'lucide-react';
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
  adminDeletePattern,
  adminGetPatterns,
  adminSavePattern,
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
  PatternFormat,
} from '@/types';

const ALL_FORMATS: PatternFormat[] = ['PDF', 'AI', 'CDR', 'XLSX'];

const CATEGORY_OPTIONS = [
  { value: 'mens', label: "Men's Wear" },
  { value: 'womens', label: "Women's Wear" },
  { value: 'kids', label: 'Kids & Babywear' },
  { value: 'innerwear', label: 'Innerwear & Activewear' },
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
  const [isFree, setIsFree] = useState(false);
  const [price, setPrice] = useState('299');
  const [hasPrintOption, setHasPrintOption] = useState(false);
  const [printPrice, setPrintPrice] = useState('240');
  const [formats, setFormats] = useState<PatternFormat[]>(['PDF']);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [sizesCovered, setSizesCovered] = useState('S, M, L, XL, XXL');
  const [seamAllowanceNote, setSeamAllowanceNote] = useState('1 cm standard seam allowance.');
  const [includedText, setIncludedText] = useState('A0 plotter file\nA4 tiled printable sheets');
  const [licenseTerms, setLicenseTerms] = useState(
    'Single-user commercial license. Non-transferable.'
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Private pattern design files
  const [existingFiles, setExistingFiles] = useState<PatternFileRecord[]>([]);
  const [pendingFiles, setPendingFiles] = useState<Partial<Record<PatternFormat, File>>>({});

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
    setIsFree(false);
    setPrice('299');
    setHasPrintOption(false);
    setPrintPrice('240');
    setFormats(['PDF']);
    setShortDescription('');
    setDescription('');
    setSizesCovered('S, M, L, XL, XXL');
    setSeamAllowanceNote('1 cm standard seam allowance.');
    setIncludedText('A0 plotter file\nA4 tiled printable sheets');
    setLicenseTerms('Single-user commercial license. Non-transferable.');
    setImageUrl(null);
    setExistingFiles([]);
    setPendingFiles({});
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
    setPrintPrice(String(p.printPrice ?? 240));
    setFormats(p.formats);
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setSizesCovered(p.sizesCovered);
    setSeamAllowanceNote(p.seamAllowanceNote);
    setIncludedText(p.includedItems.join('\n'));
    setLicenseTerms(p.licenseTerms);
    setImageUrl(p.image);
    setPendingFiles({});
    setExistingFiles([]);
    setModalOpen(true);

    try {
      const files = await getPatternFiles(p.id);
      setExistingFiles(files);
    } catch {
      // ignore if pattern_files not readable yet
    }
  };

  const toggleFormat = (fmt: PatternFormat) => {
    setFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((f) => f !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await uploadPublicAsset(file, 'patterns', slug || slugify(title));
      setImageUrl(url);
      showToast('Thumbnail uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImage(false);
    }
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
        hasPrintOption: !isFree && hasPrintOption,
        printPrice: !isFree && hasPrintOption ? Math.max(1, Number(printPrice) || 0) : undefined,
        formats,
        shortDescription: shortDescription.trim(),
        description: description.trim() || shortDescription.trim(),
        sizesCovered: sizesCovered.trim(),
        seamAllowanceNote: seamAllowanceNote.trim(),
        includedItems: includedText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        licenseTerms: licenseTerms.trim(),
        imageUrl,
      });

      // Upload any attached design files to private pattern-files bucket
      const fileEntries = Object.entries(pendingFiles) as Array<[PatternFormat, File | undefined]>;
      for (const [fmt, file] of fileEntries) {
        if (file) {
          await uploadPrivatePatternFile(saved.id, fmt, file);
        }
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
      const url = await getAdminSignedUrl('pattern-files', file.storagePath);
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

  const filtered = patterns.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.title.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q);
  });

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

      <div className="max-w-sm">
        <Input
          placeholder="Search patterns..."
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
                    {p.categoryLabel}, {p.formats.join(', ')},{' '}
                    <strong className="text-ink">{p.isFree ? 'Free' : formatINR(p.price)}</strong>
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
              onChange={(e) => setCategory(e.target.value as PatternCategorySlug)}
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
              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ink">
                <input
                  type="checkbox"
                  checked={isFree}
                  onChange={(e) => setIsFree(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Free download
              </label>
            </div>
          </div>

          {!isFree && (
            <div className="grid grid-cols-1 gap-4 rounded-[6px] border border-line bg-cream p-4 sm:grid-cols-2">
              <Input
                label="Digital kit price (₹)"
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={hasPrintOption}
                    onChange={(e) => setHasPrintOption(e.target.checked)}
                    className="h-4 w-4 accent-ink"
                  />
                  Offer printed brown-sheet copy
                </label>
                {hasPrintOption && (
                  <Input
                    label="Brown-sheet print add-on price (₹)"
                    type="number"
                    min={1}
                    value={printPrice}
                    onChange={(e) => setPrintPrice(e.target.value)}
                  />
                )}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-[13px] font-bold text-ink">Supported formats</p>
            <div className="flex flex-wrap gap-3">
              {ALL_FORMATS.map((fmt) => (
                <label
                  key={fmt}
                  className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-line bg-white px-3 py-2 text-[13px] font-bold"
                >
                  <input
                    type="checkbox"
                    checked={formats.includes(fmt)}
                    onChange={() => toggleFormat(fmt)}
                    className="h-4 w-4 accent-ink"
                  />
                  {fmt}
                </label>
              ))}
            </div>
          </div>

          {/* Thumbnail image upload */}
          <div className="rounded-[6px] border border-line bg-cream p-4">
            <p className="mb-2 text-[13px] font-bold text-ink">Thumbnail image (public-assets)</p>
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-28 overflow-hidden rounded-[4px] border border-line bg-white">
                <ProductImage src={imageUrl} alt={title || 'Preview'} type={illustration} />
              </div>
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-input-border bg-white px-3 py-2 text-[13px] font-bold text-ink hover:border-ink">
                  <Upload className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload thumbnail'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleImageUpload(e.target.files?.[0])}
                  />
                </label>
                <Input
                  placeholder="Or paste image URL (e.g. /images/cat-mens.jpg)"
                  value={imageUrl ?? ''}
                  onChange={(e) => setImageUrl(e.target.value || null)}
                />
              </div>
            </div>
          </div>

          {/* Private downloadable design files */}
          <div className="rounded-[6px] border border-line bg-white p-4">
            <p className="text-[13px] font-bold text-ink">
              Design / pattern files (private `pattern-files` bucket)
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              Attach the actual downloadable file for each format. Files are stored privately and served only via signed URLs.
            </p>

            {existingFiles.length > 0 && (
              <ul className="mt-3 divide-y divide-line rounded-[4px] border border-line bg-cream">
                {existingFiles.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                    <span>
                      <strong>{f.format}</strong> — {f.fileName} ({formatFileSize(f.sizeBytes)})
                    </span>
                    <div className="flex items-center gap-2">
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

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {formats.map((fmt) => (
                <label
                  key={fmt}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-dashed border-input-border px-3 py-2 text-[12px]"
                >
                  <span className="font-bold text-ink">
                    {fmt}: {pendingFiles[fmt]?.name ?? 'Choose file'}
                  </span>
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const chosen = e.target.files?.[0];
                      if (chosen) {
                        setPendingFiles((prev) => ({ ...prev, [fmt]: chosen }));
                      }
                    }}
                  />
                  <span className="font-bold text-gold-text">Browse</span>
                </label>
              ))}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Sizes covered"
              value={sizesCovered}
              onChange={(e) => setSizesCovered(e.target.value)}
            />
            <Input
              label="Seam allowance note"
              value={seamAllowanceNote}
              onChange={(e) => setSeamAllowanceNote(e.target.value)}
            />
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
