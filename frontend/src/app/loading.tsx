import { Container } from '@/components/layout/Container';
import { CardGridSkeleton, Skeleton } from '@/components/ui/Skeleton';

export default function Loading() {
  return (
    <div className="py-[44px] md:py-[64px]">
      <Container>
        <div className="mb-8 space-y-3">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <CardGridSkeleton count={6} />
      </Container>
    </div>
  );
}
