import { Button } from './Button';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[6px] border border-line bg-white px-6 py-12 text-center">
      <h3 className="text-[18px] font-extrabold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-[14px] text-muted">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button variant="secondary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  message = 'Unable to load this content right now.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[6px] border border-line bg-white px-6 py-10 text-center"
    >
      <p className="text-[15px] font-bold text-error">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
