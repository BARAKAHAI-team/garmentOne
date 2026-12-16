'use client';
import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
export default function Share({ title }: { title: string }) {
  const [state, setState] = useState('');
  async function share() {
    const url = location.origin + location.pathname;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState('Link copied');
      setTimeout(() => setState(''), 2400);
    } catch {
      window.prompt('Copy this article link', url);
    }
  }
  return (
    <Button size="sm" variant="outline" onClick={share} aria-live="polite">
      <Share2 />
      {state || 'Share'}
    </Button>
  );
}
