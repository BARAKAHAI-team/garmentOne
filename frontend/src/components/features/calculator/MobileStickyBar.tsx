'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatCm, formatMetres } from '@/lib/calculator/format';
import type { CalculateResponse, FabricUsedResult } from '@/lib/calculator/types';

interface MobileStickyBarProps {
  result: CalculateResponse | null;
  garmentName: string;
  isUpdating: boolean;
  children: React.ReactNode;
}

export function MobileStickyBar({
  result,
  garmentName,
  isUpdating,
  children,
}: MobileStickyBarProps) {
  const [open, setOpen] = React.useState(false);

  const mainFab =
    result?.status === 'ok' && result.fabrics.main?.used
      ? (result.fabrics.main as FabricUsedResult)
      : null;

  const otherUsedCount =
    result?.status === 'ok'
      ? Object.entries(result.fabrics).filter(([k, v]) => k !== 'main' && v.used).length
      : 0;

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-[640px] items-center justify-between gap-4">
          <div className={isUpdating ? 'opacity-60' : 'opacity-100'}>
            <p className="text-[12px] text-muted">
              Consumption per {garmentName.toLowerCase()}
            </p>
            {mainFab ? (
              <p className="text-[20px] font-semibold leading-tight text-ink tabular-nums">
                {formatMetres(mainFab.final_m)} m{' '}
                <span className="text-[13px] font-normal text-muted">
                  ({formatCm(mainFab.final_cm)} cm)
                </span>
                {otherUsedCount > 0 && (
                  <span className="ml-2 text-[13px] font-medium text-gold-text">
                    +{otherUsedCount} {otherUsedCount === 1 ? 'fabric' : 'fabrics'}
                  </span>
                )}
              </p>
            ) : (
              <p className="text-[16px] font-semibold text-ink tabular-nums">
                {result?.errors.length
                  ? `${result.errors.length} ${result.errors.length === 1 ? 'measurement' : 'measurements'} to go`
                  : 'Enter measurements'}
              </p>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setOpen(true)}
            className="min-h-[44px] shrink-0"
          >
            Details
          </Button>
        </div>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay animate-g1-fade-in lg:hidden" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[86vh] overflow-y-auto rounded-t-[10px] border-t border-line bg-paper p-5 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-[var(--shadow-floating)] animate-g1-panel-in focus:outline-none lg:hidden"
          >
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <Dialog.Title className="text-[18px] font-semibold text-ink">
                Consumption summary
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close consumption details"
                className="flex h-11 w-11 -mr-2 items-center justify-center rounded-[6px] text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </Dialog.Close>
            </div>
            {children}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
