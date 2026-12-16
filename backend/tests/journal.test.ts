import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { startDemo } from './demo/server';
import { users } from './demo/seed';

let fixture: Awaited<ReturnType<typeof startDemo>>, admin: string, reader: string, blocked: string;
before(async () => {
  fixture = await startDemo();
  [admin, reader, blocked] = fixture.tokens;
});
after(async () => {
  await fixture?.close();
});

async function http(path: string, status = 200, token?: string, method = 'GET', data?: unknown) {
  const body = data instanceof FormData ? data : JSON.stringify(data);
  const response = await fetch(fixture.api + '/api' + path, {
    method,
    body,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(typeof body === 'string' ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const result = await response.json();
  assert.equal(response.status, status, method + ' ' + path + ' ' + JSON.stringify(result).slice(0, 400));
  return result;
}
async function sample() {
  const topic = (await http('/blog-topics')).categories[0];
  return {
    title: 'Sample article',
    slug: 'sample-' + randomUUID(),
    author: 'Editorial desk',
    kind: 'news',
    category_id: topic.id,
    excerpt: 'A short summary',
    tag_ids: [],
    featured: false,
    comments_enabled: true,
    status: 'published',
    publish_at: null,
    body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Test copy' }] }] },
    cover_url: null,
    cover_alt: '',
    cover_caption: '',
    cover_focus: 'center',
    seo_title: 'Search title',
    seo_description: 'Search description',
  };
}
test('health, public pagination, search, category, tag, type and hidden administrative fields', async () => {
  assert.equal((await http('/health')).status, 'ok');
  const first = await http('/posts?limit=1');
  assert.equal(first.items.length, 1);
  assert.ok(first.total > 1);
  const row = first.items[0];
  assert.equal(row.featured, true);
  assert.ok(!('body' in row));
  assert.notEqual((await http('/posts?limit=1&page=2')).items[0].id, row.id);
  assert.equal((await http('/posts?q=fabric%20sample')).total, 1);
  assert.equal(
    (await http('/posts?kind=news&category=' + row.category.slug + '&tag=' + row.tags[0].slug)).total,
    0,
  );
  assert.equal(
    (await http('/posts?category=' + row.category.slug + '&tag=' + row.tags[0].slug)).items[0].id,
    row.id,
  );
  await http('/posts?limit=10000', 400);
  await http('/posts?actor=' + users[0].id, 400);
  await http('/posts?status=draft', 200).then((data) => assert.equal(data.total, 0));
});
test('routes verify Supabase identity, check database roles and reject blocked accounts', async () => {
  await http('/admin/posts', 401);
  await http('/admin/posts', 401, 'invalid');
  await http('/admin/posts', 403, reader);
  await http('/admin/media', 403, reader, 'POST');
  await http('/journal/me', 403, blocked);
  await http('/posts/missing/comments', 403, blocked, 'POST', { name: 'Blocked', message: 'test' });
  assert.equal((await http('/journal/me', 200, admin)).role, 'admin');
  assert.equal((await http('/journal/me', 200, reader)).role, 'user');
  await http('/admin/posts', 200, admin);
});
test('draft, schedule, automatic visibility, edit conflict and delete use one publication rule', async () => {
  const post = { ...(await sample()), status: 'draft' };
  const { id } = await http('/admin/posts', 201, admin, 'POST', post);
  await http('/posts/' + post.slug, 404);
  await http('/posts/' + post.slug + '/comments', 404, reader, 'POST', { name: 'Test', message: 'Hidden' });
  assert.equal((await http('/admin/posts/' + id, 200, admin)).version, 1);
  assert.equal((await http('/admin/posts?status=draft', 200, admin)).total, 1);
  await http('/admin/posts', 409, admin, 'POST', post);
  const scheduled = {
    ...post,
    status: 'scheduled',
    version: 1,
    publish_at: new Date(Date.now() + 3600000).toISOString(),
  };
  await http('/admin/posts/' + id, 400, admin, 'PUT', { ...scheduled, publish_at: '2020-02-01T12:00:00Z' });
  await http('/admin/posts/' + id, 200, admin, 'PUT', scheduled);
  await http('/admin/posts/' + id, 409, admin, 'PUT', scheduled);
  await http('/posts/' + post.slug, 404);
  assert.equal((await http('/admin/posts?status=scheduled', 200, admin)).total, 1);
  await fixture.db.query("update blog_posts set publish_at=now()-interval '1 second' where id=$1", [id]);
  const article = await http('/posts/' + post.slug);
  assert.equal(article.status, 'published');
  assert.equal(article.seo_title, post.seo_title);
  assert.ok(!article.related.some((r: { id: string }) => r.id === id));
  await http('/admin/posts/' + id, 409, admin, 'DELETE', { version: 1 });
  await http('/admin/posts/' + id, 200, admin, 'DELETE', { version: 2 });
  await http('/posts/' + post.slug, 404);
});
test('comments are plain text, moderated, paginated, reversible and linked to an open article', async () => {
  const post = await sample();
  const { id } = await http('/admin/posts', 201, admin, 'POST', post);
  const route = '/posts/' + post.slug + '/comments';
  const data = { name: 'Devika', message: '<b>Untrusted plain text</b>' };
  await http(route, 401, undefined, 'POST', data);
  await http(route, 400, reader, 'POST', { ...data, status: 'approved' });
  await http(route, 400, reader, 'POST', { ...data, message: '   ' });
  await http(route, 400, reader, 'POST', { ...data, message: 'x'.repeat(2001) });
  assert.equal((await http(route, 201, reader, 'POST', data)).status, 'pending');
  assert.equal((await http(route + '?status=pending')).total, 0);
  const row = (await http('/admin/comments?status=pending', 200, admin)).items[0];
  await http('/admin/comments/' + row.id, 403, reader, 'PATCH', { status: 'approved' });
  await http('/admin/comments/' + row.id, 200, admin, 'PATCH', { status: 'approved' });
  const approved = (await http(route)).items[0];
  assert.equal(approved.message, data.message);
  assert.equal(approved.user_id, undefined);
  assert.equal((await http('/posts/' + post.slug)).comment_count, 1);
  await http('/admin/comments/' + row.id, 200, admin, 'PATCH', { status: 'rejected' });
  assert.equal((await http(route)).total, 0);
  await http('/admin/comments/' + row.id, 200, admin, 'DELETE');
  await http('/admin/posts/' + id, 200, admin, 'PUT', { ...post, version: 1, comments_enabled: false });
  await http(route, 404, reader, 'POST', data);
});
test('unsupported rich text, unsafe links, forged media and partial relational writes are rejected', async () => {
  const post = await sample();
  const bad = [
    { type: 'script' },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'click', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
      ],
    },
  ];
  for (const node of bad)
    await http('/admin/posts', 400, admin, 'POST', { ...post, body: { type: 'doc', content: [node] } });
  await http('/admin/posts', 400, admin, 'POST', {
    ...post,
    body: {
      type: 'doc',
      content: [
        ...post.body.content,
        { type: 'image', attrs: { alt: 'invalid', src: 'https://untrusted.test/file.png' } },
      ],
    },
  });
  await http('/admin/posts', 409, admin, 'POST', { ...post, tag_ids: [randomUUID()] });
  await http('/posts/' + post.slug, 404);
  await http('/admin/posts', 400, admin, 'POST', { ...post, slug: 'invalid/slug' });
});
test('file validation, upload, reuse and safe deletion through the media adapter', async () => {
  const form = (bytes: Uint8Array, name: string, type: string) => {
    const data = new FormData();
    data.set('image', new Blob([Uint8Array.from(bytes)], { type }), name);
    return data;
  };
  const pixels = await sharp({ create: { width: 36, height: 24, channels: 3, background: 'white' } })
    .png()
    .toBuffer();
  await http('/admin/media', 400, admin, 'POST', form(pixels, 'bad.jpg', 'image/jpeg'));
  await http('/admin/media', 400, admin, 'POST', form(Buffer.from('<svg/>'), 'bad.svg', 'image/svg+xml'));
  await http(
    '/admin/media',
    413,
    admin,
    'POST',
    form(new Uint8Array(6 * 1024 * 1024 + 1), 'large.png', 'image/png'),
  );
  const image = await http('/admin/media', 201, admin, 'POST', form(pixels, 'real.png', 'image/png'));
  assert.equal(image.width, 36);
  assert.equal((await fetch(image.url)).headers.get('content-type'), 'image/webp');
  const post = { ...(await sample()), cover_url: image.url, cover_alt: 'White textile' };
  const { id } = await http('/admin/posts', 201, admin, 'POST', post);
  await http('/admin/media/' + image.id, 409, admin, 'DELETE');
  assert.equal((await http('/admin/media', 200, admin)).items[0].uses, 1);
  await http('/admin/posts/' + id, 200, admin, 'DELETE', { version: 1 });
  await http('/admin/media/' + image.id, 200, admin, 'DELETE');
  assert.equal((await fetch(image.url)).status, 404);
});
test('category and tag CRUD respect linked articles', async () => {
  const c = await http('/admin/blog-categories', 201, admin, 'POST', { name: 'Linen', slug: 'linen' });
  const t = await http('/admin/blog-tags', 201, admin, 'POST', { name: 'Natural', slug: 'natural' });
  const post = { ...(await sample()), category_id: c.id, tag_ids: [t.id] };
  const { id } = await http('/admin/posts', 201, admin, 'POST', post);
  await http('/admin/blog-tags/' + t.id, 200, admin, 'PUT', { name: 'Fibres', slug: 'fibres' });
  await http('/admin/blog-categories/' + c.id, 200, admin, 'PUT', { name: 'Woven', slug: 'woven' });
  assert.equal((await http('/posts?category=woven&tag=fibres')).total, 1);
  await http('/admin/blog-tags/' + t.id, 409, admin, 'DELETE');
  await http('/admin/blog-categories/' + c.id, 409, admin, 'DELETE');
  await http('/admin/posts/' + id, 200, admin, 'DELETE', { version: 1 });
  await http('/admin/blog-tags/' + t.id, 200, admin, 'DELETE');
  await http('/admin/blog-categories/' + c.id, 200, admin, 'DELETE');
});
test('rates enforce date and unit uniqueness, latest visible date and corrections', async () => {
  const rate = { item: 'Flax', unit: 'kg', value: 102.4, rate_date: '2024-10-01', note: 'Sample' };
  const path = '/admin/market-rates';
  const { id } = await http(path, 201, admin, 'POST', rate);
  await http(path, 409, admin, 'POST', rate);
  await http(path, 201, admin, 'POST', { ...rate, rate_date: '2099-10-01', value: 800 });
  await http(path + '/' + id, 200, admin, 'PUT', { ...rate, value: 123.45 });
  const visible = await http('/market-rates');
  assert.deepEqual(
    visible.filter((r: { item: string }) => r.item === 'Flax').map((r: { value: number }) => r.value),
    [123.45],
  );
  await http(path + '/' + id, 200, admin, 'DELETE');
  assert.equal((await http('/market-rates')).length, 4);
});
test('RLS is enabled, RPCs are private, raw role writes are revoked, audit records exist', async () => {
  const { db } = fixture;
  const result = await db.query<{ n: number }>(
    "select count(*)::int n from pg_class where (relname like 'blog_%' or relname in ('profiles','market_rates')) and relkind='r' and relrowsecurity",
  );
  assert.equal(result.rows[0].n, 10);
  assert.ok((await db.query('select id from blog_audit limit 1')).rows.length);
  await db.exec('reset role; set role authenticated');
  try {
    await assert.rejects(db.query("select journal_write('{}')"), /permission denied/);
    await assert.rejects(db.query('select * from blog_posts'), /permission denied/);
    await assert.rejects(db.query("update profiles set role='admin'"), /permission denied/);
    await db.exec('reset role; set role anon');
    await assert.rejects(db.query('select * from journal_cards'), /permission denied/);
    await assert.rejects(db.query("select journal_list('{}')"), /permission denied/);
  } finally {
    await db.exec('reset role; set role service_role');
  }
});
