import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import * as journal from '../controllers/journal.controller';
import { requireAuth, requireProfile, requireAdmin } from '../middleware/auth';

export const journalRouter = Router();
const signedIn = [requireAuth, requireProfile];
const limit = (max: number) =>
  rateLimit({
    windowMs: 60000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute.' },
  });
const image = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
});

journalRouter.get('/journal/me', ...signedIn, journal.profile);
journalRouter.get('/posts', journal.list);
journalRouter.get('/posts/:slug', journal.article);
journalRouter.get('/posts/:slug/comments', journal.comments);
journalRouter.post('/posts/:slug/comments', limit(25), ...signedIn, journal.addComment);
journalRouter.get('/blog-topics', journal.topics);
journalRouter.get('/market-rates', journal.rates);

const admin = Router();
admin.use(...signedIn, requireAdmin);
admin.get('/posts', journal.list);
admin.get('/posts/:id', journal.article);
admin.get('/blog-topics', journal.topics);
admin.get('/market-rates', journal.rates);
admin.get('/comments', journal.comments);
admin.patch('/comments/:id', journal.save('comments'));
admin.delete('/comments/:id', journal.remove('comments'));
admin.get('/media', journal.media);
admin.post('/media', limit(20), image.single('image'), journal.upload);
admin.delete('/media/:id', journal.removeImage);
for (const [path, resource] of [
  ['posts', 'posts'],
  ['blog-categories', 'categories'],
  ['blog-tags', 'tags'],
  ['market-rates', 'rates'],
] as const) {
  admin.post('/' + path, journal.save(resource));
  admin.put('/' + path + '/:id', journal.save(resource));
  admin.delete('/' + path + '/:id', journal.remove(resource));
}
journalRouter.use('/admin', admin);
