import Guard from '@/components/admin/guard';
import { Gallery } from '@/components/admin/media';
function Media() {
  return (
    <>
      <div className="toolhead">
        <h1>Media</h1>
      </div>
      <p className="muted mb-6">
        Reuse uploaded images in any story. Remove an image from all saved articles before deleting it here.
      </p>
      <Gallery />
    </>
  );
}

export default function Page() {
  return (
    <Guard>
      <Media />
    </Guard>
  );
}
