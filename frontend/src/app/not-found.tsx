import Link from 'next/link';

export default function Missing() {
  return (
    <div className="shell empty">
      <h1>Page not found</h1>
      <p>Check the address or choose a section from the main menu.</p>
      <Link className="text-link" href="/">
        Back to home
      </Link>
    </div>
  );
}
