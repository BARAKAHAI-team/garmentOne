import type { JSONContent } from '@tiptap/react';
import { Fragment, type ReactNode } from 'react';
import { Picture } from './picture';

function nodeView(node: JSONContent, index: number): ReactNode {
  const inner = node.content?.map(nodeView);
  const a = node.attrs ?? {};
  switch (node.type) {
    case 'text': {
      let part: ReactNode = node.text;
      for (const mark of node.marks ?? []) {
        switch (mark.type) {
          case 'italic':
            part = <em>{part}</em>;
            break;
          case 'bold':
            part = <strong>{part}</strong>;
            break;
          case 'strike':
            part = <s>{part}</s>;
            break;
          case 'underline':
            part = <u>{part}</u>;
            break;
          case 'link': {
            const href = mark.attrs?.href;
            if (typeof href === 'string' && /^https?:\/\//i.test(href))
              part = (
                <a href={href} rel="noopener noreferrer" target="_blank">
                  {part}
                </a>
              );
          }
        }
      }
      return <Fragment key={index}>{part}</Fragment>;
    }
    case 'paragraph':
      return <p key={index}>{inner}</p>;
    case 'heading':
      return a.level === 3 ? <h3 key={index}>{inner}</h3> : <h2 key={index}>{inner}</h2>;
    case 'blockquote':
      return <blockquote key={index}>{inner}</blockquote>;
    case 'bulletList':
      return <ul key={index}>{inner}</ul>;
    case 'orderedList':
      return (
        <ol key={index} start={a.start ?? 1}>
          {inner}
        </ol>
      );
    case 'listItem':
      return <li key={index}>{inner}</li>;
    case 'hardBreak':
      return <br key={index} />;
    case 'image':
      return (
        <figure key={index} data-size={a.size}>
          <Picture
            src={a.src}
            alt={a.alt}
            sizes={a.size === 'wide' ? '(max-width: 980px) 100vw, 980px' : undefined}
          />
          {a.title && <figcaption>{a.title}</figcaption>}
        </figure>
      );
    default:
      return null;
  }
}

export function Body({ body }: { body: JSONContent }) {
  return <div className="prose">{body.content?.map(nodeView)}</div>;
}
