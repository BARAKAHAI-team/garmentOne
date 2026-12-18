import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';

export function PolicyPageLayout({
  title,
  lastUpdated,
  sections,
}: {
  title: string;
  lastUpdated: string;
  sections: Array<{ heading: string; body: string[] }>;
}) {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: title }]} />
        <article className="mx-auto max-w-prose">
          <h1 className="text-[32px] font-black leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
            {title}
          </h1>
          <p className="mt-2 text-[13px] font-medium text-muted">Last updated: {lastUpdated}</p>

          <div className="mt-8 space-y-6 text-[15px] leading-[1.7] text-ink">
            {sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-[20px] font-extrabold tracking-[-0.01em] text-ink">
                  {section.heading}
                </h2>
                <div className="mt-2 space-y-3 text-muted">
                  {section.body.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </Container>
    </div>
  );
}
