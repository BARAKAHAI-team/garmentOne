import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { app } from '../src/app';
import { isCloudinaryConfigured } from '../src/lib/cloudinary';
import {
  buildR2JobAttachmentKey,
  buildR2PatternKey,
  buildR2ProductPrintKey,
  isR2Configured,
  sanitizeStorageFileName,
} from '../src/lib/r2';
import { deriveFileFormat } from '../src/services/storageService';

describe('R2 & Cloudinary Storage Integration', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('builds sanitized R2 keys for pattern CDR/AI/PDF files, job attachments, and product prints', () => {
    assert.equal(sanitizeStorageFileName('My Shirt Block (v2).CDR'), 'my-shirt-block--v2-.cdr');

    const patKey = buildR2PatternKey('pat-123', 'CDR', 'Kurta Pattern.CDR');
    assert.match(patKey, /^pattern-files\/pat-123\/cdr\/\d+-kurta-pattern\.cdr$/);

    const jobKey = buildR2JobAttachmentKey('user-1', 'job-2', 'Tech Pack Final.PDF');
    assert.match(jobKey, /^job-attachments\/user-1\/job-2\/\d+-tech-pack-final\.pdf$/);

    const printKey = buildR2ProductPrintKey('heavy-tee', 'Front Graphic.AI');
    assert.match(printKey, /^product-prints\/heavy-tee-\d+-front-graphic\.ai$/);
  });

  it('exposes integration status on GET /api/health without leaking secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      status: string;
      integrations: { supabase: boolean; r2: boolean; cloudinary: boolean };
    };
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.integrations.supabase, 'boolean');
    assert.equal(body.integrations.r2, isR2Configured());
    assert.equal(body.integrations.cloudinary, isCloudinaryConfigured());
  });

  it('requires admin auth on /api/storage/* and /api/admin/data', async () => {
    const pubRes = await fetch(`${baseUrl}/api/storage/public`, { method: 'POST' });
    assert.equal(pubRes.status, 401);

    const patRes = await fetch(`${baseUrl}/api/storage/pattern-file`, { method: 'POST' });
    assert.equal(patRes.status, 401);

    const adminRes = await fetch(`${baseUrl}/api/admin/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getAdminDashboardStats' }),
    });
    assert.equal(adminRes.status, 401);
  });

  it('requires user auth on /api/downloads/* and /api/jobs', async () => {
    const freeRes = await fetch(`${baseUrl}/api/downloads/free/pat-1`, { method: 'POST' });
    assert.equal(freeRes.status, 401);

    const entRes = await fetch(`${baseUrl}/api/downloads/entitlement/ent-1`, { method: 'POST' });
    assert.equal(entRes.status, 401);

    const emailLinkRes = await fetch(`${baseUrl}/api/downloads/email-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entitlementId: 'ent-1' }),
    });
    assert.equal(emailLinkRes.status, 401);

    const jobRes = await fetch(`${baseUrl}/api/jobs`, { method: 'POST' });
    assert.equal(jobRes.status, 401);
  });

  it('derives file formats dynamically for ZIP, CDR, DXF, PDF, and unknown extensions', () => {
    assert.equal(deriveFileFormat('shirt-bundle.zip'), 'ZIP');
    assert.equal(deriveFileFormat('kurta-block.CDR'), 'CDR');
    assert.equal(deriveFileFormat('pant.dxf'), 'DXF');
    assert.equal(deriveFileFormat('guide.pdf'), 'PDF');
    assert.equal(deriveFileFormat('no-extension'), 'FILE');
    assert.equal(deriveFileFormat('archive.rar', 'AUTO'), 'RAR');
  });

  it('rejects invalid/reused one-time download stream tokens with 410 Gone', async () => {
    const res = await fetch(`${baseUrl}/api/downloads/stream/short`);
    assert.equal(res.status, 410);
  });
});
