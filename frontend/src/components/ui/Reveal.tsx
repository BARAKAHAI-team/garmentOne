'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Progressive-enhancement scroll reveal:
 * - Renders visible during SSR and for anything already within or above the viewport,
 *   so initial paint, hash jumps, and reduced-motion users never get stuck invisible.
 * - Elements starting below the fold smoothly glide in once when scrolled into view.
 */
export function Reveal({
  children,
  delayMs = 0,
  className,
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const revealedRef = useRef(false);
  const [phase, setPhase] = useState<'ready' | 'pending' | 'shown'>('ready');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealedRef.current = true;
      return;
    }

    const markShown = () => {
      if (revealedRef.current) return;
      revealedRef.current = true;
      setPhase('shown');
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 220) {
            markShown();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0, rootMargin: '220px 0px 220px 0px' }
    );

    const frame = window.requestAnimationFrame(() => {
      if (revealedRef.current) return;
      const rect = el.getBoundingClientRect();
      // Reveal anything within or near the viewport immediately, and auto-reveal after a short fallback.
      if (rect.top <= window.innerHeight + 160) {
        revealedRef.current = true;
        return;
      }
      setPhase('pending');
      observer.observe(el);
    });

    const fallbackTimer = window.setTimeout(() => {
      markShown();
      observer.disconnect();
    }, 350);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, []);

  const isPending = phase === 'pending';

  return (
    <div
      ref={ref}
      style={
        delayMs > 0
          ? { transitionDelay: isPending ? '0ms' : `${delayMs}ms` }
          : undefined
      }
      className={cn(
        'transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform]',
        isPending ? 'translate-y-4 opacity-0' : 'translate-y-0 opacity-100',
        className
      )}
    >
      {children}
    </div>
  );
}
