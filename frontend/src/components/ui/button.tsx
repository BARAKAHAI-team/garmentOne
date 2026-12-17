import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Locally owned shadcn/ui Button with the journal palette.
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4',
  {
    variants: {
      variant: {
        default: 'bg-ink text-white hover:bg-stone-700',
        outline: 'bg-white text-ink border border-line hover:bg-paper',
        ghost: 'text-ink hover:bg-paper',
        accent: 'bg-gold text-ink hover:bg-amber-300',
        destructive: 'bg-red-800 text-white hover:bg-red-900',
      },
      size: { default: 'min-h-11 px-5 text-sm', sm: 'min-h-9 px-3 text-sm', icon: 'size-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild = false,
  type,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
