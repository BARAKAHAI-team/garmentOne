import { cn } from '@/lib/cn';

export function Container({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[1200px] px-[16px] min-[600px]:px-[22px]', className)}>
      {children}
    </div>
  );
}

export function Section({
  children,
  tone = 'white',
  className,
  id,
}: {
  children: React.ReactNode;
  tone?: 'white' | 'cream' | 'ink';
  className?: string;
  id?: string;
}) {
  const bg =
    tone === 'cream'
      ? 'bg-cream border-y border-line'
      : tone === 'ink'
        ? 'bg-ink text-on-dark'
        : 'bg-white';

  return (
    <section id={id} className={cn('py-[44px] md:py-[64px]', bg, className)}>
      <Container>{children}</Container>
    </section>
  );
}
