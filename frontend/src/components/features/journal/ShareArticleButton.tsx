'use client';

import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastProvider';

export function ShareArticleButton({ title }: { title: string }) {
  const { showToast } = useToast();

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Article link copied to clipboard.');
    } catch {
      showToast('Copy the URL from your browser address bar.');
    }
  };

  return (
    <Button variant="secondary" size="sm" onClick={handleShare}>
      <Share2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      Share article
    </Button>
  );
}
