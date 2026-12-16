import Guard from '@/components/admin/guard';
import { EditorForm } from '@/components/admin/editor';
function Create() {
  return <EditorForm />;
}

export default function Page() {
  return (
    <Guard>
      <Create />
    </Guard>
  );
}
