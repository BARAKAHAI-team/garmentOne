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
  hairline = true,
  className,
  id,
}: {
  children: React.ReactNode;
  tone?: 'white' | 'cream' | 'ink';
  hairline?: boolean;
  className?: string;
  id?: string;
}) {
  const bg =
    tone === 'ink'
      ? 'bg-ink text-on-dark'
      : tone === 'white'
        ? 'bg-paper'
        : 'bg-cream';

  return (
    <section
      id={id}
      className={cn(
        'py-[var(--section-y)]',
        hairline && tone !== 'ink' && 'border-t border-line',
        bg,
        className
      )}
    >
      <Container>{children}</Container>
    </section>
  );
}
