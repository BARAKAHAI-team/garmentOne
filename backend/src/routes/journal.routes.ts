import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';
import { isAdminEmailServer, isAdminPhoneServer, requireAuth } from '../middleware/auth';
import { isSyntheticPhoneEmail } from '../services/phoneAuthService';

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

async function getOptionalViewer(req: Request): Promise<{ id: string; isAdmin: boolean } | null> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return null;

  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user) return null;

    let isAdmin = isAdminEmailServer(data.user.email) || isAdminPhoneServer(data.user.phone);
    if (!isAdmin) {
      const { data: profile } = await sb
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();
      isAdmin = profile?.role === 'admin';
    }
    return { id: data.user.id, isAdmin };
  } catch {
    return null;
  }
}

async function isUserAdmin(user: { id: string; email?: string; phone?: string }): Promise<boolean> {
  if (isAdminEmailServer(user.email) || isAdminPhoneServer(user.phone)) return true;
  const { data: profile } = await getSupabaseAdmin()
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();
  return profile?.role === 'admin';
}

export const journalRouter = Router();

/**
 * GET /api/journal/posts/:postId/comments
 * Publicly readable list of comments + nested replies + like counts.
 * Includes `liked` and `canDelete` flags when a valid Bearer token is provided.
 */
journalRouter.get(
  '/posts/:postId/comments',
  wrap(async (req, res) => {
    const postId = String(req.params.postId ?? '').trim();
    if (!postId) return res.status(400).json({ error: 'Missing postId.' });

    const sb = getSupabaseAdmin();
    const viewer = await getOptionalViewer(req);

    const { data: rows, error } = await sb
      .from('post_comments')
      .select('id, post_id, parent_id, user_id, author_name, body, created_at')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error) {
      return res.json({ data: [] });
    }

    const allRows = rows ?? [];
    const commentIds = allRows.map((r) => String(r.id));

    const likeCounts = new Map<string, number>();
    const viewerLiked = new Set<string>();

    if (commentIds.length > 0) {
      const { data: likes } = await sb
        .from('post_comment_likes')
        .select('comment_id, user_id')
        .in('comment_id', commentIds);

      for (const l of likes ?? []) {
        const cid = String(l.comment_id);
        likeCounts.set(cid, (likeCounts.get(cid) ?? 0) + 1);
        if (viewer && String(l.user_id) === viewer.id) {
          viewerLiked.add(cid);
        }
      }
    }

    const repliesByParent = new Map<
      string,
      Array<{
        id: string;
        author: string;
        body: string;
        createdAt: string;
        likes: number;
        liked: boolean;
        canDelete: boolean;
      }>
    >();

    for (const r of allRows) {
      if (!r.parent_id) continue;
      const parentId = String(r.parent_id);
      const id = String(r.id);
      const list = repliesByParent.get(parentId) ?? [];
      list.push({
        id,
        author: String(r.author_name ?? 'Reader'),
        body: String(r.body ?? ''),
        createdAt: String(r.created_at ?? ''),
        likes: likeCounts.get(id) ?? 0,
        liked: viewerLiked.has(id),
        canDelete: Boolean(viewer && (viewer.isAdmin || String(r.user_id) === viewer.id)),
      });
      repliesByParent.set(parentId, list);
    }

    const topLevel = allRows
      .filter((r) => !r.parent_id)
      .map((r) => {
        const id = String(r.id);
        return {
          id,
          author: String(r.author_name ?? 'Reader'),
          body: String(r.body ?? ''),
          createdAt: String(r.created_at ?? ''),
          likes: likeCounts.get(id) ?? 0,
          liked: viewerLiked.has(id),
          canDelete: Boolean(viewer && (viewer.isAdmin || String(r.user_id) === viewer.id)),
          replies: repliesByParent.get(id) ?? [],
        };
      });

    return res.json({ data: topLevel });
  })
);

/**
 * POST /api/journal/posts/:postId/comments
 * Signed-in users can post a top-level comment or reply (`parentId`).
 */
journalRouter.post(
  '/posts/:postId/comments',
  requireAuth,
  wrap(async (req, res) => {
    const postId = String(req.params.postId ?? '').trim();
    const userId = req.user!.id;
    const bodyText = String(req.body?.body ?? '').trim();
    const parentId = req.body?.parentId ? String(req.body.parentId).trim() : null;

    if (!postId) return res.status(400).json({ error: 'Missing postId.' });
    if (bodyText.length < 2) {
      return res.status(400).json({ error: 'Write at least 2 characters before posting.' });
    }
    if (bodyText.length > 2000) {
      return res.status(400).json({ error: 'Comment must be 2000 characters or fewer.' });
    }

    const sb = getSupabaseAdmin();
    const { data: profile } = await sb
      .from('profiles')
      .select('full_name, email')
      .eq('id', userId)
      .maybeSingle();

    const safeEmail =
      req.user?.email && !isSyntheticPhoneEmail(req.user.email)
        ? req.user.email
        : profile?.email && !isSyntheticPhoneEmail(String(profile.email))
          ? String(profile.email)
          : '';
    const authorName =
      String(profile?.full_name ?? '').trim() ||
      safeEmail.split('@')[0] ||
      'Reader';

    if (parentId) {
      const { data: parent } = await sb
        .from('post_comments')
        .select('id, post_id')
        .eq('id', parentId)
        .eq('post_id', postId)
        .maybeSingle();
      if (!parent) {
        return res.status(404).json({ error: 'Parent comment not found.' });
      }
    }

    const { data: inserted, error } = await sb
      .from('post_comments')
      .insert({
        post_id: postId,
        parent_id: parentId,
        user_id: userId,
        author_name: authorName,
        body: bodyText,
      })
      .select('id, post_id, parent_id, user_id, author_name, body, created_at')
      .single();

    if (error || !inserted) {
      return res.status(400).json({ error: error?.message ?? 'Could not post comment.' });
    }

    log.admin(
      `Journal ${parentId ? 'reply' : 'comment'} posted by "${authorName}" on post=${postId}`
    );

    return res.status(201).json({
      data: {
        id: String(inserted.id),
        author: String(inserted.author_name),
        body: String(inserted.body),
        createdAt: String(inserted.created_at),
        likes: 0,
        liked: false,
        canDelete: true,
        replies: [],
      },
    });
  })
);

/**
 * POST /api/journal/comments/:commentId/like
 * Toggles a thumbs-up like for the signed-in user.
 */
journalRouter.post(
  '/comments/:commentId/like',
  requireAuth,
  wrap(async (req, res) => {
    const commentId = String(req.params.commentId ?? '').trim();
    const userId = req.user!.id;
    const sb = getSupabaseAdmin();

    const { data: existing } = await sb
      .from('post_comment_likes')
      .select('comment_id')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .maybeSingle();

    let liked = false;
    if (existing) {
      await sb
        .from('post_comment_likes')
        .delete()
        .eq('comment_id', commentId)
        .eq('user_id', userId);
      liked = false;
    } else {
      const { error } = await sb
        .from('post_comment_likes')
        .insert({ comment_id: commentId, user_id: userId });
      if (error) return res.status(400).json({ error: error.message });
      liked = true;
    }

    const { count } = await sb
      .from('post_comment_likes')
      .select('comment_id', { count: 'exact', head: true })
      .eq('comment_id', commentId);

    return res.json({ data: { liked, likes: count ?? 0 } });
  })
);

/**
 * DELETE /api/journal/comments/:commentId
 * Comment author OR admin can delete any comment or reply.
 */
journalRouter.delete(
  '/comments/:commentId',
  requireAuth,
  wrap(async (req, res) => {
    const commentId = String(req.params.commentId ?? '').trim();
    const sb = getSupabaseAdmin();

    const { data: target } = await sb
      .from('post_comments')
      .select('id, user_id')
      .eq('id', commentId)
      .maybeSingle();

    if (!target) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    const admin = await isUserAdmin(req.user!);
    if (!admin && String(target.user_id) !== req.user!.id) {
      return res.status(403).json({ error: 'Only the comment author or an admin can delete this.' });
    }

    const { error } = await sb.from('post_comments').delete().eq('id', commentId);
    if (error) return res.status(400).json({ error: error.message });

    log.admin(`Journal comment deleted id=${commentId} by ${admin ? 'admin' : 'author'}`);
    return res.json({ data: true });
  })
);
