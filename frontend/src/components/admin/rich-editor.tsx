'use client';
import { useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link2,
  ImagePlus,
  Undo2,
  Redo2,
  Unlink,
} from 'lucide-react';
import { ImagePicker } from './media';
import { Dialog } from './dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ImageChoice } from '@/types/journal';

const JournalImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: { default: 'column', renderHTML: (attrs) => ({ 'data-size': attrs.size }) },
    };
  },
  // Preserve editor images through JSON. Pasted third-party images must go through Media.
  parseHTML() {
    return [];
  },
});
const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: { openOnClick: false, autolink: false, linkOnPaste: false, defaultProtocol: 'https' },
  }),
  JournalImage,
];
export default function RichEditor({
  value,
  change,
}: {
  value: JSONContent;
  change: (doc: JSONContent) => void;
}) {
  const [picker, setPicker] = useState(false);
  const [link, setLink] = useState(false);
  const editor = useEditor({
    extensions,
    content: value,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: 'prose editor-content',
        role: 'textbox',
        'aria-label': 'Article body',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor }) => change(editor.getJSON()),
  });
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      return {
        active: [
          'bold',
          'italic',
          'underline',
          'strike',
          'bulletList',
          'orderedList',
          'blockquote',
          'link',
          'image',
        ].filter((k) => e.isActive(k)),
        h2: e.isActive('heading', { level: 2 }),
        h3: e.isActive('heading', { level: 3 }),
        undo: e.can().undo(),
        redo: e.can().redo(),
        image: e.isActive('image') ? (e.getAttributes('image') as ImageChoice) : undefined,
        href: e.getAttributes('link').href,
      };
    },
  });
  if (!editor || !state) return <div className="panel">Preparing editor…</div>;
  const active = (type: string) => state.active.includes(type);
  const tool = (name: string, icon: ReactNode, run: () => void, pressed?: boolean, disabled = false) => (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={pressed}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      {icon}
    </button>
  );
  return (
    <div className="rich-editor">
      <div role="toolbar" aria-label="Formatting" className="toolbar">
        {tool('Undo', <Undo2 />, () => editor.chain().focus().undo().run(), undefined, !state.undo)}
        {tool('Redo', <Redo2 />, () => editor.chain().focus().redo().run(), undefined, !state.redo)}
        {tool(
          'Heading 2',
          <Heading2 />,
          () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
          state.h2,
        )}
        {tool(
          'Heading 3',
          <Heading3 />,
          () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
          state.h3,
        )}
        {tool('Bold', <Bold />, () => editor.chain().focus().toggleBold().run(), active('bold'))}
        {tool('Italic', <Italic />, () => editor.chain().focus().toggleItalic().run(), active('italic'))}
        {tool(
          'Underline',
          <Underline />,
          () => editor.chain().focus().toggleUnderline().run(),
          active('underline'),
        )}
        {tool(
          'Strike through',
          <Strikethrough />,
          () => editor.chain().focus().toggleStrike().run(),
          active('strike'),
        )}
        {tool(
          'Bullet list',
          <List />,
          () => editor.chain().focus().toggleBulletList().run(),
          active('bulletList'),
        )}
        {tool(
          'Numbered list',
          <ListOrdered />,
          () => editor.chain().focus().toggleOrderedList().run(),
          active('orderedList'),
        )}
        {tool(
          'Quote',
          <Quote />,
          () => editor.chain().focus().toggleBlockquote().run(),
          active('blockquote'),
        )}
        {tool('Add or edit link', <Link2 />, () => setLink(true), active('link'))}
        {active('link') &&
          tool('Remove link', <Unlink />, () =>
            editor.chain().focus().extendMarkRange('link').unsetLink().run(),
          )}
        {tool(
          'Article image',
          <>
            <ImagePlus /> {state.image ? 'Edit image' : 'Image'}
          </>,
          () => setPicker(true),
          !!state.image,
        )}
      </div>
      <EditorContent editor={editor} />
      {picker && (
        <ImagePicker
          close={() => setPicker(false)}
          initial={state.image}
          select={(attrs) => {
            if (state.image) editor.chain().focus().updateAttributes('image', attrs).run();
            else editor.chain().focus().insertContent({ type: 'image', attrs }).run();
          }}
        />
      )}
      {link && (
        <Dialog title="Article link" close={() => setLink(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const href = String(new FormData(e.currentTarget).get('href'));
              if (editor.state.selection.empty && !active('link'))
                editor
                  .chain()
                  .focus()
                  .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
                  .run();
              else editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
              setLink(false);
            }}
          >
            <label>
              Web address
              <Input
                required
                type="url"
                name="href"
                pattern="https?://.+"
                placeholder="https://"
                maxLength={1500}
                defaultValue={state.href}
              />
            </label>
            <Button type="submit">Apply link</Button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
