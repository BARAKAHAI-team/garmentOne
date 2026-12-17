'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Only mounted by click handlers. Portal keeps modal forms out of the editor form.
export function Dialog({
  title,
  close,
  children,
  large = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  large?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      className={'modal ' + (large ? 'large' : '')}
      onCancel={close}
      onSubmit={(event) => event.stopPropagation()}
    >
      <div className="modal-top">
        <h2>{title}</h2>
        <Button size="icon" variant="outline" aria-label="Close dialog" onClick={close}>
          <X />
        </Button>
      </div>
      <div className="modal-contents">{children}</div>
    </dialog>,
    document.body,
  );
}
