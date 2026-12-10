'use client';

import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { Button, buttonClasses } from '@/components/ui/Button';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-[64px]">
      <Container>
        <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
          <h1 className="text-[28px] font-black tracking-[-0.02em] text-ink">
            Something went wrong
          </h1>
          <p className="mt-3 text-[15px] text-muted">
            An unexpected error interrupted loading this view.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" onClick={reset}>
              Try again
            </Button>
            <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
              Back home
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
