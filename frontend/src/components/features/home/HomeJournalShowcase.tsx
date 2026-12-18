'use client';

import { useEffect, useState } from 'react';
import { PostCard } from '@/components/features/journal/PostCard';
import { Reveal } from '@/components/ui/Reveal';
import { getPosts } from '@/lib/data';
import type { Post } from '@/types';

export function HomeJournalShowcase({ initialPosts }: { initialPosts: Post[] }) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    let active = true;
    getPosts()
      .then((list) => {
        if (active) {
          setPosts(list.slice(0, 4));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visiblePosts = posts.slice(0, 4);
  if (visiblePosts.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {visiblePosts.map((post, idx) => (
        <Reveal key={post.id} delayMs={idx * 70} className="h-full">
          <PostCard post={post} />
        </Reveal>
      ))}
    </div>
  );
}
