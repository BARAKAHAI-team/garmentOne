import { z } from 'zod';
import { HttpError } from '../utils/http';

const short = (max: number) => z.string().trim().max(max);
const required = (max: number) => short(max).min(1, 'This field is required.');
export const slug = required(120).regex(
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  'Use lowercase letters, numbers and single hyphens.',
);
export const id = z.uuid();
export const version = z.number().int().positive();
export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});
const kind = z.enum(['blog', 'news']);
const status = z.enum(['draft', 'scheduled', 'published']);
export const filters = pagination
  .extend({
    q: short(100).optional(),
    kind: kind.optional(),
    category: slug.optional(),
    tag: slug.optional(),
    status: status.optional(),
  })
  .strict();
export const moderation = z.object({ status: z.enum(['pending', 'approved', 'rejected']) }).strict();
export const commentQuery = pagination.extend(moderation.partial().shape).strict();
export const topic = z.object({ name: required(60), slug }).strict();
export const rate = z
  .object({
    item: required(80),
    unit: required(30),
    value: z.number().min(0).max(999999999999.99).multipleOf(0.01),
    rate_date: z.iso.date(),
    note: short(200),
  })
  .strict();
export const comment = z
  .object({
    name: required(60).regex(/^[\p{L}\p{M}\p{N} .’'-]+$/u, 'Use a display name without links or symbols.'),
    message: required(2000),
  })
  .strict();

const mark = z.discriminatedUnion('type', [
  z.object({ type: z.literal('link'), attrs: z.object({ href: z.url({ protocol: /^https?$/ }).max(1500) }) }),
  z.object({ type: z.enum(['bold', 'italic', 'underline', 'strike']) }),
]);
const text = z.object({
  type: z.literal('text'),
  text: z.string().min(1).max(60000),
  marks: z.array(mark).max(5).optional(),
});
const image = z.object({
  type: z.literal('image'),
  attrs: z.object({
    src: required(600),
    alt: required(200),
    title: short(300).nullish(),
    size: z.enum(['column', 'wide', 'small']).default('column'),
  }),
});
const blocks = ['paragraph', 'heading', 'image', 'blockquote', 'orderedList', 'bulletList'];
const children: Record<string, string[]> = {
  doc: blocks,
  paragraph: ['text', 'hardBreak'],
  heading: ['text', 'hardBreak'],
  blockquote: blocks,
  orderedList: ['listItem'],
  bulletList: ['listItem'],
  listItem: blocks,
};
const container = z.object({
  type: z.string(),
  content: z.array(z.unknown()).optional(),
  attrs: z.unknown().optional(),
});
const heading = z.object({ level: z.union([z.literal(2), z.literal(3)]) });
const ordered = z.object({ start: z.number().int().positive().max(99999).default(1) }).default({ start: 1 });

// Accept the supported Tiptap tree only. Discard extra attributes from pasted content.
export function parseStory(input: unknown) {
  const media = new Set<string>();
  const words: string[] = [];
  let nodes = 0;
  function parse(value: unknown, allowed: string[], depth: number): unknown {
    if (depth > 10 || ++nodes > 5000)
      throw new HttpError(400, 'Simplify the article structure or split the article.');
    const node = container.parse(value);
    if (!allowed.includes(node.type))
      throw new HttpError(400, 'This formatting is not supported. Paste as plain text.');
    if (node.type === 'text') {
      const part = text.parse(value);
      words.push(part.text);
      return part;
    }
    if (node.type === 'hardBreak') return { type: node.type };
    if (node.type === 'image') {
      const part = image.parse(value);
      media.add(part.attrs.src);
      return part;
    }
    const content = (node.content ?? []).map((child) => parse(child, children[node.type], depth + 1));
    if (!content.length && !['paragraph', 'heading'].includes(node.type))
      throw new HttpError(400, 'Add a paragraph to this section.');
    if (node.type === 'listItem' && (content[0] as { type: string }).type !== 'paragraph')
      throw new HttpError(400, 'Start each list item with a paragraph.');
    const attrs =
      node.type === 'heading'
        ? heading.parse(node.attrs)
        : node.type === 'orderedList'
          ? ordered.parse(node.attrs)
          : undefined;
    return { type: node.type, attrs, content };
  }
  const body = parse(input, ['doc'], 0);
  const plain = words.join(' ').trim();
  if (media.size > 30 || plain.length > 120000)
    throw new HttpError(400, 'Use up to 30 images and 120,000 characters.');
  return { body, media, plain, minutes: Math.max(1, Math.ceil(plain.split(/\s+/).length / 210)) };
}

export const post = z
  .object({
    title: required(180),
    slug,
    kind,
    author: required(80),
    excerpt: short(360),
    body: z.unknown(),
    category_id: id.nullable(),
    tag_ids: z.array(id).max(12),
    cover_url: required(600).nullable(),
    cover_alt: short(200),
    cover_caption: short(300),
    cover_focus: z.enum(['top', 'center', 'bottom']),
    seo_title: short(80),
    seo_description: short(180),
    featured: z.boolean(),
    comments_enabled: z.boolean(),
    status,
    publish_at: z.iso.datetime({ offset: true }).nullable(),
    version: version.optional(),
  })
  .strict();
export function validatePost(input: unknown) {
  const data = post.parse(input);
  const { body, media, plain, minutes } = parseStory(data.body);
  if (data.cover_url) {
    if (!data.cover_alt) throw new HttpError(400, 'Add alternative text for the cover image.');
    media.add(data.cover_url);
  }
  if (data.status !== 'draft' && (!plain || !data.category_id || !data.excerpt))
    throw new HttpError(400, 'Add a category, summary and article text before publishing.');
  if (data.status === 'scheduled' && (!data.publish_at || Date.parse(data.publish_at) <= Date.now()))
    throw new HttpError(400, 'Choose a future publish time.');
  if (data.status === 'published' && data.publish_at && Date.parse(data.publish_at) > Date.now())
    throw new HttpError(400, 'Select Scheduled for a future date.');
  return { ...data, body, minutes, media_urls: [...media] };
}
