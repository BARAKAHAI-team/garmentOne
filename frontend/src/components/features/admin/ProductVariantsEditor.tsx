'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ImageGalleryManager } from './ImageGalleryManager';
import { cn } from '@/lib/cn';

export interface ProductColorDraft {
  id: string;
  color: string;
  colorHex: string;
  gallery: string[];
}

export interface ProductVariantSaveRow {
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  sku?: string;
  imageUrl?: string | null;
  galleryUrls?: string[];
}

export const PRODUCT_SIZE_PRESETS = [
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

export const COLOR_PRESETS: Array<{ label: string; token: string; previewHex: string }> = [
  { label: 'Black', token: 'ink', previewHex: '#171717' },
  { label: 'White', token: 'white', previewHex: '#ffffff' },
  { label: 'Charcoal', token: 'on-dark-line', previewHex: '#34322d' },
  { label: 'Ecru', token: 'placeholder', previewHex: '#f4efe2' },
  { label: 'Ochre', token: 'gold-deep', previewHex: '#c99400' },
  { label: 'Khaki', token: 'gold-text', previewHex: '#7a5900' },
  { label: 'Maroon', token: 'error', previewHex: '#a00000' },
];

export function stockKey(colorId: string, size: string): string {
  return `${colorId}::${size}`;
}

export function buildSwatchStyle(colorHex: string): React.CSSProperties {
  if (/^#[0-9a-fA-F]{6}$/.test(colorHex)) return { backgroundColor: colorHex };
  const preset = COLOR_PRESETS.find((c) => c.token === colorHex);
  return { backgroundColor: preset?.previewHex ?? '#171717' };
}

interface ProductVariantsEditorProps {
  colors: ProductColorDraft[];
  onColorsChange: (next: ProductColorDraft[]) => void;
  sizes: string[];
  onSizesChange: (next: string[]) => void;
  stockMap: Record<string, string>;
  onStockMapChange: (next: Record<string, string>) => void;
  onUploadColorImage: (file: File, colorName: string) => Promise<string>;
}

export function ProductVariantsEditor({
  colors,
  onColorsChange,
  sizes,
  onSizesChange,
  stockMap,
  onStockMapChange,
  onUploadColorImage,
}: ProductVariantsEditorProps) {
  const [expandedColorId, setExpandedColorId] = useState<string | null>(null);
  const [customSize, setCustomSize] = useState('');
  const [bulkStockByColor, setBulkStockByColor] = useState<Record<string, string>>({});

  const addColor = () => {
    const unusedPreset = COLOR_PRESETS.find(
      (p) => !colors.some((c) => c.color.toLowerCase() === p.label.toLowerCase())
    );
    const id = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextColor: ProductColorDraft = {
      id,
      color: unusedPreset?.label ?? '',
      colorHex: unusedPreset?.token ?? '#1f2937',
      gallery: [],
    };
    onColorsChange([...colors, nextColor]);
    setExpandedColorId(id);
  };

  const updateColor = (id: string, patch: Partial<ProductColorDraft>) => {
    onColorsChange(colors.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeColor = (id: string) => {
    onColorsChange(colors.filter((c) => c.id !== id));
    if (expandedColorId === id) setExpandedColorId(null);
  };

  const toggleSize = (sz: string) => {
    onSizesChange(
      sizes.includes(sz) ? sizes.filter((s) => s !== sz) : [...sizes, sz]
    );
  };

  const addCustomSize = () => {
    const trimmed = customSize.trim();
    if (!trimmed) return;
    if (!sizes.includes(trimmed)) {
      onSizesChange([...sizes, trimmed]);
    }
    setCustomSize('');
  };

  const setCellStock = (colorId: string, size: string, value: string) => {
    onStockMapChange({
      ...stockMap,
      [stockKey(colorId, size)]: value.replace(/\D/g, ''),
    });
  };

  const applyBulkStock = (colorId: string) => {
    const raw = (bulkStockByColor[colorId] ?? '').replace(/\D/g, '');
    if (raw === '') return;
    const next = { ...stockMap };
    sizes.forEach((sz) => {
      next[stockKey(colorId, sz)] = raw;
    });
    onStockMapChange(next);
  };

  const allSizes = Array.from(new Set([...PRODUCT_SIZE_PRESETS, ...sizes]));

  return (
    <div className="space-y-5 rounded-[8px] border border-line bg-paper p-4">
      <div>
        <h3 className="text-[14px] font-extrabold text-ink">
          Variants: Colours, Images &amp; Stock Matrix
        </h3>
        <p className="mt-0.5 text-[12px] text-muted">
          Add colours with their own photos, pick sizes, then set stock for every colour &times; size pair.
        </p>
      </div>

      {/* 1. Colours & per-colour images */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-bold text-ink">1. Colours &amp; per-colour images</p>
          <Button type="button" variant="secondary" size="sm" onClick={addColor}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add colour
          </Button>
        </div>

        {colors.length === 0 ? (
          <p className="rounded-[6px] border border-dashed border-line bg-cream px-3 py-3 text-[13px] text-muted">
            No colours added yet. Click &ldquo;Add colour&rdquo; to start.
          </p>
        ) : (
          <div className="space-y-2.5">
            {colors.map((c) => {
              const isPreset = COLOR_PRESETS.some((p) => p.label === c.color);
              const selectVal = isPreset ? c.color : '__custom__';
              const isExpanded = expandedColorId === c.id;
              const pickerHex = /^#[0-9a-fA-F]{6}$/.test(c.colorHex) ? c.colorHex : '#171717';

              return (
                <div
                  key={c.id}
                  className="rounded-[6px] border border-line bg-cream/50 p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      aria-hidden="true"
                      style={buildSwatchStyle(c.colorHex)}
                      className="h-6 w-6 shrink-0 rounded-full border border-ink/25"
                    />
                    <div className="min-w-[140px] flex-1">
                      <Select
                        aria-label="Colour preset"
                        value={selectVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            updateColor(c.id, {
                              color: isPreset ? '' : c.color,
                              colorHex: /^#[0-9a-fA-F]{6}$/.test(c.colorHex)
                                ? c.colorHex
                                : '#2f4f4f',
                            });
                            return;
                          }
                          const chosen = COLOR_PRESETS.find((p) => p.label === val);
                          updateColor(c.id, {
                            color: val,
                            colorHex: chosen?.token ?? c.colorHex,
                          });
                        }}
                        options={[
                          ...COLOR_PRESETS.map((p) => ({ value: p.label, label: p.label })),
                          { value: '__custom__', label: '+ Custom colour...' },
                        ]}
                      />
                    </div>

                    {selectVal === '__custom__' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label="Custom colour swatch"
                          value={pickerHex}
                          onChange={(e) => updateColor(c.id, { colorHex: e.target.value })}
                          className="h-9 w-10 cursor-pointer rounded-[4px] border border-input-border bg-paper p-0.5"
                        />
                        <div className="w-[150px]">
                          <Input
                            placeholder="Colour name"
                            value={c.color}
                            onChange={(e) => updateColor(c.id, { color: e.target.value })}
                          />
                        </div>
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setExpandedColorId(isExpanded ? null : c.id)}
                    >
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      Images ({c.gallery.length})
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>

                    <button
                      type="button"
                      onClick={() => removeColor(c.id)}
                      aria-label={`Remove colour ${c.color || 'row'}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] text-muted hover:text-error cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {isExpanded && (
                    <ImageGalleryManager
                      images={c.gallery}
                      onChange={(nextGallery) => updateColor(c.id, { gallery: nextGallery })}
                      onUploadFile={(file) => onUploadColorImage(file, c.color || 'colour')}
                      label={`${c.color || 'Colour'} photos (Cloudinary)`}
                      helperText="Shown automatically on the product page when a customer picks this colour."
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Sizes */}
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-[13px] font-bold text-ink">2. Available sizes</p>
        <div className="flex flex-wrap gap-1.5">
          {allSizes.map((sz) => {
            const active = sizes.includes(sz);
            return (
              <button
                key={sz}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSize(sz)}
                className={cn(
                  'rounded-[5px] border px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-cream text-ink hover:border-ink'
                )}
              >
                {sz}
              </button>
            );
          })}
        </div>
        <div className="flex max-w-xs items-center gap-2 pt-1">
          <Input
            placeholder="Custom size (e.g. 5XL)"
            value={customSize}
            onChange={(e) => setCustomSize(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomSize();
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" onClick={addCustomSize}>
            Add
          </Button>
        </div>
      </div>

      {/* 3. Stock matrix (Colour × Size) */}
      {colors.length > 0 && sizes.length > 0 && (
        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-[13px] font-bold text-ink">3. Stock per colour &times; size</p>
          <div className="overflow-x-auto rounded-[6px] border border-line">
            <table className="w-full min-w-[420px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-cream text-[12px] font-bold text-muted">
                  <th className="px-3 py-2">Colour</th>
                  {sizes.map((sz) => (
                    <th key={sz} className="px-2 py-2 text-center">
                      {sz}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right">Set all</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-paper">
                {colors.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-semibold text-ink whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          style={buildSwatchStyle(c.colorHex)}
                          className="h-3.5 w-3.5 rounded-full border border-ink/25"
                        />
                        {c.color || 'Unnamed'}
                      </span>
                    </td>
                    {sizes.map((sz) => (
                      <td key={sz} className="px-1.5 py-2 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Stock for ${c.color || 'colour'} ${sz}`}
                          value={stockMap[stockKey(c.id, sz)] ?? '0'}
                          onChange={(e) => setCellStock(c.id, sz, e.target.value)}
                          className="h-9 w-16 rounded-[4px] border border-input-border bg-paper px-2 text-center text-[13px] font-semibold text-ink tabular-nums focus:border-ink focus:outline-none"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Qty"
                          aria-label={`Bulk stock for ${c.color || 'colour'}`}
                          value={bulkStockByColor[c.id] ?? ''}
                          onChange={(e) =>
                            setBulkStockByColor((prev) => ({
                              ...prev,
                              [c.id]: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          className="h-8 w-14 rounded-[4px] border border-input-border px-1.5 text-center text-[12px] tabular-nums focus:border-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => applyBulkStock(c.id)}
                          className="rounded-[4px] border border-line bg-cream px-2 py-1 text-[11px] font-bold text-ink hover:border-ink cursor-pointer"
                        >
                          Fill
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
