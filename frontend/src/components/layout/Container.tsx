import { cn } from '@/lib/cn';

export function Container({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[1280px] px-5 md:px-6', className)}>
      {children}
    </div>
  );
}

export function Section({
  children,
  tone = 'cream',
  className,
  id,
}: {
  children: React.ReactNode;
  tone?: 'white' | 'cream' | 'ink';
  className?: string;
  id?: string;
}) {
  const bg =
    tone === 'white'
      ? 'bg-paper border-y border-line'
      : tone === 'ink'
        ? 'bg-ink text-on-dark'
        : 'bg-cream';

  return (
    <section id={id} className={cn('py-[64px] md:py-[96px] lg:py-[112px]', bg, className)}>
      <Container>{children}</Container>
    </section>
  );
}
