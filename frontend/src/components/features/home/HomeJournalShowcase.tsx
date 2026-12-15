'use client';

import { useEffect, useState } from 'react';
import { PostCard } from '@/components/features/journal/PostCard';
import { getPosts } from '@/lib/data';
import type { Post } from '@/types';

export function HomeJournalShowcase({ initialPosts }: { initialPosts: Post[] }) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    let active = true;
    getPosts()
      .then((list) => {
        if (active && list.length > 0) {
          setPosts(list.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
}
