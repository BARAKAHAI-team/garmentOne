import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from './button';
export function Alert({ message }: { message?: string | null }) {
  return message ? (
    <p className="alert" role="alert">
      {message}
    </p>
  ) : null;
}
export function Loading() {
  return (
    <p className="muted py-10 text-center" role="status">
      Loading…
    </p>
  );
}
export function Unavailable() {
  return (
    <div className="empty">
      <h2>Journal temporarily unavailable</h2>
      <p>There was a problem loading the stories. Please try again shortly.</p>
      <Link className="text-link" href="/journal">
        Try again
      </Link>
    </div>
  );
}
export function Pager({
  page,
  limit,
  total,
  onPage,
  href,
}: {
  page: number;
  limit: number;
  total: number;
  onPage?: (page: number) => void;
  href?: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1 && page === 1) return null;
  const control = (next: boolean) => {
    const target = next ? page + 1 : Math.max(1, Math.min(page - 1, pages));
    const disabled = next ? page >= pages : page <= 1;
    const label = next ? 'Next page' : 'Previous page';
    const icon = next ? <ArrowRight /> : <ArrowLeft />;
    return href && !disabled ? (
      <Button asChild variant="outline" size="icon">
        <Link aria-label={label} href={href(target)}>
          {icon}
        </Link>
      </Button>
    ) : (
      <Button
        variant="outline"
        size="icon"
        disabled={disabled}
        aria-label={label}
        onClick={() => onPage?.(target)}
      >
        {icon}
      </Button>
    );
  };
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-5 mt-7 text-sm">
      {control(false)}
      <span>
        Page {page} of {pages}
      </span>
      {control(true)}
    </nav>
  );
}
