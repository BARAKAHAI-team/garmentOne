'use client';
import Link from 'next/link';
export default function ErrorPage() {
  return (
    <div className="shell empty">
      <h2>This page couldn’t load</h2>
      <p>Please refresh the page or return to the home page.</p>
      <Link className="text-link" href="/">
        Back to home
      </Link>
    </div>
  );
}
