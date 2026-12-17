'use client';
import Guard from '@/components/admin/guard';
import { useParams } from 'next/navigation';
import type { Article } from '@/types/journal';
import { useAdmin } from '@/components/admin/data';
import { Alert, Loading } from '@/components/ui/feedback';
import { EditorForm } from '@/components/admin/editor';
function Edit() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isPending } = useAdmin<Article>('/posts/' + encodeURIComponent(id));
  if (isPending) return <Loading />;
  if (error) return <Alert message={error.message} />;
  return <EditorForm post={data} key={data.id} />;
}

export default function Page() {
  return (
    <Guard>
      <Edit />
    </Guard>
  );
}
