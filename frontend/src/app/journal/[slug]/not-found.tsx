import Link from 'next/link';
export default function Missing() {
  return (
    <div className="shell empty">
      <h1>Page unavailable</h1>
      <p>This article may have moved or is no longer published.</p>
      <Link className="text-link" href="/journal">
        Return to the journal
      </Link>
    </div>
  );
}
