import type { RequestHandler } from 'express';
import * as v from '../validators/journal';
import { readJournal, writeJournal } from '../services/journal.service';
import { deleteImage, uploadImage, type ImageStore } from '../services/media.service';

export const profile: RequestHandler = (_req, res) => res.json(res.locals.profile);
export const list: RequestHandler = async (req, res) => {
  const query = v.filters.parse(req.query);
  res.json(await readJournal('list', { ...query, actor: req.user?.id }));
};
export const article: RequestHandler = async (req, res) => {
  const query = req.user
    ? { actor: req.user.id, id: v.id.parse(req.params.id) }
    : { slug: v.slug.parse(req.params.slug) };
  res.json(await readJournal('post', query));
};
export const topics: RequestHandler = async (req, res) =>
  res.json(await readJournal('topics', { actor: req.user?.id }));
export const rates: RequestHandler = async (req, res) =>
  res.json(await readJournal('rates', { actor: req.user?.id, ...v.pagination.parse(req.query) }));
export const comments: RequestHandler = async (req, res) => {
  const query = req.user
    ? { actor: req.user.id, ...v.commentQuery.parse(req.query) }
    : { slug: v.slug.parse(req.params.slug), ...v.pagination.parse(req.query) };
  res.json(await readJournal('comments', query));
};
export const addComment: RequestHandler = async (req, res) => {
  const data = { actor: req.user!.id, slug: v.slug.parse(req.params.slug), ...v.comment.parse(req.body) };
  res.status(201).json(await readJournal('comment', data));
};
export const media: RequestHandler = async (req, res) => {
  res.json(await readJournal('media', { actor: req.user!.id, ...v.pagination.parse(req.query) }));
};
export const upload: RequestHandler = async (req, res) => {
  res.status(201).json(await uploadImage(req.app.locals.imageStore as ImageStore, req.user!.id, req.file));
};
export const removeImage: RequestHandler = async (req, res) => {
  res.json(await deleteImage(req.app.locals.imageStore, req.user!.id, v.id.parse(req.params.id)));
};

const validators = {
  posts: v.validatePost,
  categories: v.topic.parse,
  tags: v.topic.parse,
  rates: v.rate.parse,
  comments: v.moderation.parse,
};
type Resource = keyof typeof validators;
export function save(resource: Resource): RequestHandler {
  return async (req, res) => {
    const id = req.params.id ? v.id.parse(req.params.id) : undefined;
    const data = validators[resource](req.body);
    if (resource === 'posts' && id) v.version.parse(req.body.version);
    const op = resource === 'comments' ? 'comments.moderate' : resource + '.save';
    const result = await writeJournal(req.user!.id, op, { ...data, id });
    res.status(id ? 200 : 201).json(result);
  };
}
export function remove(resource: Resource): RequestHandler {
  return async (req, res) => {
    const id = v.id.parse(req.params.id);
    const version = resource === 'posts' ? v.version.parse(req.body?.version) : undefined;
    res.json(await writeJournal(req.user!.id, resource + '.delete', { id, version }));
  };
}
