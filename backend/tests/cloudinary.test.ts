import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';

// Exercise the installed SDK's real multipart and signing code without a live account.
test('Cloudinary sends signed uploads and invalidating deletions to the image API', async () => {
  const requests: Array<{ url: string; body: string }> = [];
  const secure_url = 'https://res.cloudinary.com/fixture/image/upload/v1/journal/sample.webp';
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      requests.push({ url: req.url!, body: Buffer.concat(chunks).toString('latin1') });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(req.url?.endsWith('/upload') ? { secure_url } : { result: 'ok' }));
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const prefix = 'http://127.0.0.1:' + addr.port;
    const secret = randomUUID();
    Object.assign(process.env, {
      NODE_ENV: 'test',
      CLOUDINARY_CLOUD_NAME: 'fixture',
      CLOUDINARY_API_KEY: 'demo-key',
      CLOUDINARY_API_SECRET: secret,
      CLOUDINARY_URL:
        'cloudinary://demo-key:' + secret + '@fixture?upload_prefix=' + encodeURIComponent(prefix),
    });
    const { v2 } = await import('cloudinary');
    assert.equal(v2.config().upload_prefix, prefix);
    const { cloudStorage } = await import('../src/services/media.service');
    const publicId = 'garments-one/journal/' + randomUUID();
    assert.equal(await cloudStorage.upload(Buffer.from('test bytes'), publicId), secure_url);
    await cloudStorage.remove(publicId);
    assert.deepEqual(
      requests.map((r) => r.url),
      ['/v1_1/fixture/image/upload', '/v1_1/fixture/image/destroy'],
    );
    for (const { body } of requests) {
      assert.match(body, /name="signature"/);
      assert.ok(body.includes(publicId));
      assert.ok(!body.includes(secret));
    }
    assert.match(requests[0].body, /test bytes/);
    assert.match(requests[1].body, /name="invalidate"/);
  } finally {
    server.close();
  }
});
