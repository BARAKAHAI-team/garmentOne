'use client';

import * as React from 'react';
import { Copy, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatMetres } from '@/lib/calculator/format';
import type {
  CalculateResponse,
  EstimateLineDraft,
  FabricUsedResult,
} from '@/lib/calculator/types';

interface GarmentsRailProps {
  lines: EstimateLineDraft[];
  activeLineId: string;
  resultsByLine: Record<string, CalculateResponse>;
  onSelectLine: (id: string) => void;
  onRenameLine: (id: string, nextLabel: string) => void;
  onDuplicateLine: (id: string) => void;
  onRemoveLine: (id: string) => void;
  onAddGarment: () => void;
}

export function GarmentsRail({
  lines,
  activeLineId,
  resultsByLine,
  onSelectLine,
  onRenameLine,
  onDuplicateLine,
  onRemoveLine,
  onAddGarment,
}: GarmentsRailProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState('');
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!openMenuId) return;
    const onDown = () => setOpenMenuId(null);
    window.addEventListener('click', onDown);
    return () => window.removeEventListener('click', onDown);
  }, [openMenuId]);

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameLine(id, trimmed);
    setEditingId(null);
  };

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2.5 border-b border-line pb-4">
      <span className="mr-1 text-[13px] font-medium text-muted">Garments in estimate</span>

      {lines.map((line) => {
        const active = line.id === activeLineId;
        const res = resultsByLine[line.id];
        const isOk = res?.status === 'ok';
        const mainFab =
          isOk && res.fabrics.main && res.fabrics.main.used
            ? (res.fabrics.main as FabricUsedResult)
            : null;
        const statusText = isOk
          ? mainFab
            ? `${formatMetres(mainFab.final_m)} m`
            : 'Complete'
          : res
            ? `${res.errors.length} to go`
            : 'Incomplete';

        return (
          <div
            key={line.id}
            className={cn(
              'relative inline-flex items-center rounded-[6px] border bg-paper transition-colors duration-150',
              active ? 'border-ink' : 'border-line hover:border-ink/60'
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
                <span
                  className={cn(
                    'text-[12px] tabular-nums',
                    isOk ? 'text-ink' : 'text-gold-text'
                  )}
                >
                  {statusText}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-label={`Options for ${line.label}`}
              aria-expanded={openMenuId === line.id}
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId((cur) => (cur === line.id ? null : line.id));
              }}
              className="flex h-10 w-9 items-center justify-center border-l border-line text-muted hover:text-ink cursor-pointer"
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
                {lines.length > 1 && (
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
                )}
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={onAddGarment}
        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-dashed border-line px-3 text-[14px] font-medium text-ink transition-colors duration-150 hover:border-ink cursor-pointer"
      >
        <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>Add garment</span>
      </button>
    </div>
  );
}
