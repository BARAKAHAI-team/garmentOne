'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { List, Media, ImageChoice } from '@/types/journal';
import { query } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, Loading, Pager } from '@/components/ui/feedback';
import { Picture } from '@/components/journal/picture';
import { useAdmin, useChange } from './data';
import { Dialog } from './dialog';

export function Gallery({ choose }: { choose?: (url: string) => void }) {
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const limit = choose ? 8 : 12;
  const { data, isPending, error } = useAdmin<List<Media>>('/media' + query({ page, limit }));
  const change = useChange<Media>();
  function upload(file?: File) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 6 * 1024 * 1024) {
      setProblem('Choose a JPG, PNG or WebP image up to 6 MB.');
      return;
    }
    setProblem('');
    const form = new FormData();
    form.append('image', file);
    change.mutate(
      { path: '/media', method: 'POST', data: form },
      {
        onSuccess: (image) => {
          setPage(1);
          choose?.(image.url);
        },
      },
    );
  }
  function remove(image: Media) {
    if (!confirm('Permanently remove this unused image from the media collection and Cloudinary?')) return;
    change.mutate(
      { path: '/media/' + image.id, method: 'DELETE' },
      {
        onSuccess: () => {
          if (data?.items.length === 1 && page > 1) setPage(page - 1);
        },
      },
    );
  }
  return (
    <div className="stack">
      <div className="actions">
        <input
          hidden
          ref={input}
          type="file"
          aria-label="Image file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Button onClick={() => input.current?.click()} disabled={change.isPending}>
          <ImagePlus />
          {change.isPending ? 'Working…' : 'Upload image'}
        </Button>
        <small>JPG, PNG or WebP · Up to 6 MB and 32 MP</small>
      </div>
      <Alert message={problem || change.error?.message || error?.message} />
      {isPending ? (
        <Loading />
      ) : (
        data && (
          <>
            {!data.total ? (
              <div className="empty">Upload an image to start your collection.</div>
            ) : (
              <div className="media-grid">
                {data.items.map((image) => (
                  <div className="asset" key={image.id}>
                    <button
                      type="button"
                      className="asset-thumb"
                      aria-label={'Select image ' + image.id}
                      disabled={!choose || image.deleting || change.isPending}
                      onClick={() => choose?.(image.url)}
                    >
                      <Picture
                        src={image.url}
                        alt={'Image ' + image.width + ' × ' + image.height}
                        sizes="245px"
                      />
                    </button>
                    <div className="asset-info">
                      <small>
                        {image.deleting ? 'Retry removal' : image.width + ' × ' + image.height}
                        {!choose && image.uses > 0 ? ' · In use (' + image.uses + ')' : ''}
                      </small>
                      {!choose && (
                        <Button
                          variant="ghost"
                          className="danger"
                          size="icon"
                          aria-label="Delete image"
                          disabled={image.uses > 0 || change.isPending}
                          onClick={() => remove(image)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Pager limit={limit} page={page} total={data.total} onPage={setPage} />
          </>
        )
      )}
    </div>
  );
}

export function ImagePicker({
  close,
  select,
  cover = false,
  initial,
}: {
  close: () => void;
  select: (image: ImageChoice) => void;
  cover?: boolean;
  initial?: ImageChoice;
}) {
  const [src, setSrc] = useState(initial?.src ?? '');
  return (
    <Dialog title={cover ? 'Cover image' : 'Article image'} close={close}>
      {src ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            select({
              src,
              alt: String(data.get('alt')).trim(),
              title: String(data.get('caption')).trim(),
              size: (data.get('size') || 'column') as ImageChoice['size'],
            });
            close();
          }}
        >
          <div className="picked">
            <Picture src={src} alt="Selected image" sizes="600px" />
          </div>
          <label>
            Alternative text
            <Input
              name="alt"
              required
              pattern=".*\S.*"
              defaultValue={initial?.alt}
              maxLength={200}
              placeholder="Describe the image for readers using a screen reader"
            />
          </label>
          <label>
            Caption (optional)
            <Input name="caption" defaultValue={initial?.title} maxLength={300} />
          </label>
          {!cover && (
            <label>
              Image width
              <select name="size" className="control" defaultValue={initial?.size || 'column'}>
                <option value="column">Text column</option>
                <option value="wide">Wide</option>
                <option value="small">Small, centred</option>
              </select>
            </label>
          )}
          <div className="actions">
            <Button type="submit">
              {cover ? 'Use as cover' : initial ? 'Update image' : 'Insert image'}
            </Button>
            <Button variant="outline" onClick={() => setSrc('')}>
              Choose another
            </Button>
          </div>
        </form>
      ) : (
        <Gallery choose={setSrc} />
      )}
    </Dialog>
  );
}
