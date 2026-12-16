'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Progressive-enhancement scroll reveal:
 * - Renders visible during SSR and when below-the-fold check isn't triggered,
 *   so initial viewports and reduced-motion users never wait on hidden content.
 * - Elements mounted below the initial viewport smoothly glide in once as they
 *   enter the viewport via IntersectionObserver.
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
  const [phase, setPhase] = useState<'ready' | 'pending' | 'shown'>('ready');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const rect = el.getBoundingClientRect();
    // Only stage elements starting below the visible fold so top content stays immediate.
    if (rect.top <= window.innerHeight * 0.94) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setPhase('pending');
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setPhase('shown');
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(el);

    return () => {
      window.cancelAnimationFrame(frame);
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
