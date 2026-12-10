import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="py-[64px]">
      <Container>
        <div className="mx-auto max-w-lg rounded-[6px] border border-line bg-white p-8 text-center">
          <h1 className="text-[32px] font-black tracking-[-0.03em] text-ink">Page not found</h1>
          <p className="mt-3 text-[15px] text-muted">
            The page or pattern you requested could not be found.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/" className={buttonClasses({ variant: 'primary' })}>
              Back home
            </Link>
            <Link href="/patterns" className={buttonClasses({ variant: 'secondary' })}>
              Browse patterns
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
