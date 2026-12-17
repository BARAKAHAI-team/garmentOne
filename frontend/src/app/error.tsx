'use client';
import Link from 'next/link';
export default function ErrorPage() {
  return (
    <div className="shell empty">
      <h2>This page couldn’t load</h2>
      <p>Please refresh the page or return to the journal.</p>
      <Link className="text-link" href="/journal">
        Back to journal
      </Link>
    </div>
  );
}
