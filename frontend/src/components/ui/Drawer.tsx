'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  side?: 'left' | 'right';
}

export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  side = 'left',
}: DrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay animate-g1-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed top-0 bottom-0 z-50 flex w-[320px] max-w-[88vw] flex-col bg-paper p-5 shadow-[var(--shadow-floating)] overflow-y-auto focus:outline-none',
            side === 'left'
              ? 'left-0 border-r border-line animate-g1-drawer-in'
              : 'right-0 border-l border-line animate-g1-fade-in'
          )}
        >
          <div className="flex items-center justify-between border-b border-line pb-4">
            <Dialog.Title className="text-[18px] font-semibold text-ink">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close drawer"
              className="flex h-11 w-11 -mr-2 items-center justify-center rounded-[6px] border border-transparent text-ink transition-colors duration-150 hover:border-line hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </Dialog.Close>
          </div>
          <div className="mt-5 flex-1">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
