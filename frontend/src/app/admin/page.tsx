import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';

export default function Admin() {
  return (
    <div className="admin-home">
      <h1>Administration</h1>
      <Link href="/admin/journal" className="panel admin-module" aria-labelledby="journal-module">
        <BookOpen size={24} aria-hidden />
        <div>
          <h2 id="journal-module">Journal</h2>
          <p className="muted">Manage articles, comments, media, categories, tags and market rates.</p>
        </div>
        <ArrowRight size={20} aria-hidden />
      </Link>
    </div>
  );
}
