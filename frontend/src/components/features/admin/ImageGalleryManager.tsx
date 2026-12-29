'use client';

import { useEffect, useRef, useState } from 'react';
import { Crop, ExternalLink, Star, Upload, X, ZoomIn } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/cn';

type AspectPreset = 'free' | '4:5' | '1:1' | '4:3';

const ASPECT_OPTIONS: Array<{ id: AspectPreset; label: string; ratio: number | null }> = [
  { id: 'free', label: 'Original', ratio: null },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
];

interface ImageGalleryManagerProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  onUploadFile: (file: File) => Promise<string>;
  label?: string;
  helperText?: string;
  maxImages?: number;
}

export function ImageGalleryManager({
  images,
  onChange,
  onUploadFile,
  label = 'Pattern images (Cloudinary)',
  helperText = 'Upload one or multiple images. The first image is the cover thumbnail.',
  maxImages = 8,
}: ImageGalleryManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [croppingIndex, setCroppingIndex] = useState<number | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      setUploadError(`Maximum ${maxImages} images allowed.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await onUploadFile(file);
        uploadedUrls.push(url);
      }
      onChange([...images, ...uploadedUrls]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleCroppedSave = async (index: number, croppedFile: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const uploadedUrl = await onUploadFile(croppedFile);
      const next = [...images];
      next[index] = uploadedUrl;
      onChange(next);
      setCroppingIndex(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not save cropped image.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setUploadError('Enter a valid https:// or / image URL.');
      return;
    }
    if (images.length >= maxImages) {
      setUploadError(`Maximum ${maxImages} images allowed.`);
      return;
    }
    if (!images.includes(trimmed)) {
      onChange([...images, trimmed]);
    }
    setUrlInput('');
    setUploadError(null);
  };

  const handleSetCover = (idx: number) => {
    if (idx === 0) return;
    const chosen = images[idx];
    onChange([chosen, ...images.filter((_, i) => i !== idx)]);
    setCroppingIndex(null);
  };

  const handleRemove = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
    if (croppingIndex === idx) setCroppingIndex(null);
  };

  return (
    <div className="space-y-3 rounded-[8px] border border-line bg-cream p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">{label}</p>
          <p className="mt-0.5 text-[12px] text-muted">{helperText}</p>
        </div>
        <span className="shrink-0 text-[12px] font-medium text-muted tabular-nums">
          {images.length} / {maxImages}
        </span>
      </div>

      {/* Gallery grid — object-contain so drawings/labels never get cropped */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((url, idx) => {
            const isCropping = croppingIndex === idx;
            return (
              <div
                key={`${url}-${idx}`}
                className={cn(
                  'overflow-hidden rounded-[6px] border bg-paper',
                  isCropping ? 'border-ink ring-1 ring-ink' : 'border-line'
                )}
              >
                <div className="relative aspect-[4/3] w-full bg-white p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Pattern image ${idx + 1}`}
                    className="h-full w-full object-contain"
                  />

                  {idx === 0 && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-[4px] bg-ink px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold">
                      <Star className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true" />
                      Cover
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    aria-label={`Remove image ${idx + 1}`}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink/80 text-paper transition-colors hover:bg-error cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-line bg-paper px-2 py-1.5 text-[11px] font-semibold">
                  <div className="flex items-center gap-1">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-ink hover:bg-cream"
                    >
                      <ExternalLink className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                      View
                    </a>
                    <button
                      type="button"
                      onClick={() => setCroppingIndex(isCropping ? null : idx)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 cursor-pointer',
                        isCropping ? 'bg-ink text-paper' : 'text-ink hover:bg-cream'
                      )}
                    >
                      <Crop className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                      Crop
                    </button>
                  </div>

                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetCover(idx)}
                      className="rounded-[4px] px-1.5 py-0.5 text-gold-text hover:bg-gold-tint cursor-pointer"
                    >
                      Set cover
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Simple inline cropper (no second popup modal!) */}
      {croppingIndex !== null && images[croppingIndex] && (
        <InlineCropPanel
          src={images[croppingIndex]}
          index={croppingIndex}
          uploading={uploading}
          onCancel={() => setCroppingIndex(null)}
          onSave={(file) => handleCroppedSave(croppingIndex, file)}
        />
      )}

      {/* Upload row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading || images.length >= maxImages}
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0"
        >
          <Upload className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          {uploading ? 'Uploading...' : images.length === 0 ? 'Upload image(s)' : 'Add more'}
        </Button>

        <div className="flex flex-1 items-center gap-2">
          <div className="flex-1">
            <Input
              placeholder="Or paste image URL"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddUrl();
                }
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!urlInput.trim() || images.length >= maxImages}
            onClick={handleAddUrl}
          >
            Add
          </Button>
        </div>
      </div>

      {uploadError && (
        <p role="alert" className="text-[12px] font-medium text-error">
          {uploadError}
        </p>
      )}
    </div>
  );
}

function InlineCropPanel({
  src,
  index,
  uploading,
  onCancel,
  onSave,
}: {
  src: string;
  index: number;
  uploading: boolean;
  onCancel: () => void;
  onSave: (file: File) => Promise<void>;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [aspect, setAspect] = useState<AspectPreset>('4:5');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [cropError, setCropError] = useState<string | null>(null);
  const [frameSize, setFrameSize] = useState({ w: 200, h: 250 });

  const aspectRatio = ASPECT_OPTIONS.find((a) => a.id === aspect)?.ratio ?? null;

  useEffect(() => {
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  }, [aspect, src]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspect, naturalSize]);

  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h)
      : 1;
  const effectiveScale = baseScale * zoom;
  const dispW = naturalSize.w * effectiveScale;
  const dispH = naturalSize.h * effectiveScale;

  const clampOffset = (nx: number, ny: number) => {
    const maxX = Math.max(0, (dispW - frameSize.w) / 2);
    const maxY = Math.max(0, (dispH - frameSize.h) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const handleSave = async () => {
    if (aspect === 'free') {
      onCancel();
      return;
    }
    setCropError(null);
    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load image for cropping.'));
        img.src = src;
      });

      const outW = 1200;
      const outH = Math.round(1200 / (aspectRatio ?? 1));
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);

      const clamped = clampOffset(offset.x, offset.y);
      const ratioOut = outW / frameSize.w;
      const drawW = dispW * ratioOut;
      const drawH = dispH * ratioOut;
      const drawX = (outW - drawW) / 2 + clamped.x * ratioOut;
      const drawY = (outH - drawH) / 2 + clamped.y * ratioOut;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not export cropped image.'))),
          'image/webp',
          0.9
        );
      });

      await onSave(new File([blob], `pattern-image-${index + 1}.webp`, { type: 'image/webp' }));
    } catch (err) {
      setCropError(err instanceof Error ? err.message : 'Cropping failed.');
    }
  };

  // Fixed compact dimensions so the entire inline cropper fits comfortably without scrolling
  const frameStyle: React.CSSProperties =
    aspect === '4:5'
      ? { width: 192, height: 240 }
      : aspect === '1:1'
        ? { width: 220, height: 220 }
        : aspect === '4:3'
          ? { width: 264, height: 198 }
          : { width: 264, height: 200 };

  return (
    <div className="space-y-3 rounded-[8px] border border-ink bg-paper p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-bold text-ink">Crop image #{index + 1}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAspect(opt.id)}
              className={cn(
                'rounded-[5px] border px-2.5 py-1 text-[11px] font-semibold cursor-pointer',
                aspect === opt.id
                  ? 'border-ink bg-ink text-paper'
                  : 'border-line bg-cream text-ink hover:border-ink'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <div
          ref={frameRef}
          onPointerDown={(e) => {
            if (aspect === 'free') return;
            setDragging(true);
            dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy));
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          style={frameStyle}
          className={cn(
            'relative shrink-0 overflow-hidden rounded-[6px] border-2 border-ink bg-white select-none touch-none',
            aspect === 'free' ? 'cursor-default' : dragging ? 'cursor-grabbing' : 'cursor-grab'
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Crop preview"
            crossOrigin="anonymous"
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
            }}
            style={
              aspect === 'free'
                ? { width: '100%', height: '100%', objectFit: 'contain' }
                : {
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: `${dispW}px`,
                    height: `${dispH}px`,
                    maxWidth: 'none',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  }
            }
          />
        </div>

        <div className="flex flex-1 flex-col justify-between gap-3 self-stretch">
          <p className="text-[12px] text-muted">
            {aspect === 'free'
              ? 'Keeping the original uncropped image. Pick 4:5, 1:1, or 4:3 if you want to crop.'
              : 'Drag the image to position it inside the frame, or adjust zoom below.'}
          </p>

          {aspect !== 'free' && (
            <label className="flex items-center gap-2 text-[12px] font-medium text-ink">
              <ZoomIn className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => {
                  const z = Number(e.target.value);
                  setZoom(z);
                  if (z === 1) setOffset({ x: 0, y: 0 });
                }}
                className="w-full accent-ink cursor-pointer"
              />
              <span className="w-9 text-right tabular-nums text-muted">
                {Math.round(zoom * 100)}%
              </span>
            </label>
          )}

          {cropError && (
            <p role="alert" className="text-[12px] font-medium text-error">
              {cropError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" disabled={uploading} onClick={handleSave}>
              {uploading ? 'Saving...' : aspect === 'free' ? 'Keep original' : 'Apply crop'}
            </Button>
            <Button type="button" variant="secondary" size="sm" disabled={uploading} onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
