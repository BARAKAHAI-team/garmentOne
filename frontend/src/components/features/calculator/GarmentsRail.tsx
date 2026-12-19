'use client';
// @refresh reset

import * as React from 'react';
import { ChevronDown, Copy, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatMetres } from '@/lib/calculator/format';
import type {
  CalculateResponse,
  EstimateLineDraft,
  FabricUsedResult,
  GarmentSummary,
} from '@/lib/calculator/types';

interface GarmentsRailProps {
  lines: EstimateLineDraft[];
  activeLineId: string;
  resultsByLine: Record<string, CalculateResponse>;
  garments: GarmentSummary[];
  addMenuOpen: boolean;
  addingSlug?: string | null;
  onAddMenuOpenChange: (open: boolean) => void;
  onSelectLine: (id: string) => void;
  onRenameLine: (id: string, nextLabel: string) => void;
  onDuplicateLine: (id: string) => void;
  onRemoveLine: (id: string) => void;
  onSelectGarmentToAdd: (slug: string) => void;
}

export function GarmentsRail({
  lines,
  activeLineId,
  resultsByLine,
  garments,
  addMenuOpen,
  addingSlug = null,
  onAddMenuOpenChange,
  onSelectLine,
  onRenameLine,
  onDuplicateLine,
  onRemoveLine,
  onSelectGarmentToAdd,
}: GarmentsRailProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState('');
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!openMenuId && !addMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      setOpenMenuId(null);
      onAddMenuOpenChange(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        onAddMenuOpenChange(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId, addMenuOpen, onAddMenuOpenChange]);

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameLine(id, trimmed);
    setEditingId(null);
  };

  return (
    <div ref={containerRef} className="mb-6 flex flex-wrap items-center gap-2.5 border-b border-ink/20 pb-4">
      <span className="mr-1 text-[13px] font-medium text-muted">Garments in estimate</span>

      {lines.map((line) => {
        const active = line.id === activeLineId;
        const res = resultsByLine[line.id];
        const isOk = res?.status === 'ok';
        const mainFab =
          isOk && res.fabrics.main && res.fabrics.main.used
            ? (res.fabrics.main as FabricUsedResult)
            : null;
        const otherUsedCount = isOk
          ? Object.entries(res.fabrics).filter(([k, fb]) => k !== 'main' && fb.used).length
          : 0;
        const metreLabel =
          isOk && mainFab
            ? otherUsedCount > 0
              ? `${formatMetres(mainFab.final_m)} m main, ${otherUsedCount} other ${otherUsedCount === 1 ? 'fabric' : 'fabrics'}`
              : `${formatMetres(mainFab.final_m)} m`
            : null;

        return (
          <div
            key={line.id}
            className={cn(
              'relative inline-flex items-center rounded-[6px] border-[1.5px] transition-colors duration-150',
              active ? 'border-ink bg-paper' : 'border-ink/35 bg-cream-warm hover:border-ink/70'
            )}
          >
            {editingId === line.id ? (
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => commitRename(line.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename(line.id);
                  if (e.key === 'Escape') setEditingId(null);
                }}
                aria-label="Rename garment line"
                className="h-10 w-36 px-3 text-[14px] font-semibold text-ink focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => onSelectLine(line.id)}
                className="flex min-h-[42px] items-center gap-2.5 px-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
              >
                <span className={cn('text-[14px] font-semibold', active ? 'text-ink' : 'text-muted')}>
                  {line.label}
                </span>
                {metreLabel && (
                  <span className="text-[12px] text-ink tabular-nums">
                    {metreLabel}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              aria-label={`Options for ${line.label}`}
              aria-expanded={openMenuId === line.id}
              onClick={(e) => {
                e.stopPropagation();
                onAddMenuOpenChange(false);
                setOpenMenuId((cur) => (cur === line.id ? null : line.id));
              }}
              className="flex h-10 w-9 items-center justify-center border-l border-ink/25 text-ink/70 hover:text-ink cursor-pointer"
            >
              <MoreVertical className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>

            {openMenuId === line.id && (
              <div
                role="menu"
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full z-30 mt-1 w-40 rounded-[6px] border border-line bg-paper py-1 shadow-[var(--shadow-floating)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    setDraftName(line.label);
                    setEditingId(line.id);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink hover:bg-cream cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    onDuplicateLine(line.id);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink hover:bg-cream cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    onRemoveLine(line.id);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-error hover:bg-error-tint cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={addMenuOpen}
          onClick={() => {
            setOpenMenuId(null);
            onAddMenuOpenChange(!addMenuOpen);
          }}
          className={cn(
            'inline-flex min-h-[42px] items-center gap-2 rounded-[6px] border-[1.5px] bg-cream-warm px-3.5 text-[14px] font-medium text-ink transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
            addMenuOpen ? 'border-ink' : 'border-ink/45 hover:border-ink'
          )}
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Add garment</span>
          <ChevronDown
            className={cn('h-4 w-4 text-muted transition-transform duration-150', addMenuOpen && 'rotate-180')}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </button>

        {addMenuOpen && (
          <div
            role="menu"
            aria-label="Choose garment"
            className="absolute left-0 top-full z-30 mt-1.5 min-w-[210px] rounded-[6px] border border-line bg-paper py-1 shadow-[var(--shadow-floating)]"
          >
            {garments.length === 0 ? (
              <div className="px-3.5 py-2.5 text-[13px] text-muted">
                Loading garments...
              </div>
            ) : (
              garments.map((g) => {
                const isAdding = addingSlug === g.slug;
                return (
                  <button
                    key={g.slug}
                    type="button"
                    role="menuitem"
                    disabled={Boolean(addingSlug)}
                    onClick={() => {
                      onSelectGarmentToAdd(g.slug);
                    }}
                    className="flex w-full items-center justify-between gap-4 px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors duration-150 hover:bg-cream disabled:opacity-60 cursor-pointer"
                  >
                    <span className="font-medium">{g.name}</span>
                    <span className="text-[12px] text-muted tabular-nums">
                      {isAdding ? 'Adding...' : `v${g.version}`}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
