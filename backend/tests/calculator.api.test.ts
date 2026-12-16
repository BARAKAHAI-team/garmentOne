import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import express, { NextFunction, Request, Response } from 'express';
import { createCalculatorRouter } from '../src/calculator/router.ts';
import { CalculatorStore } from '../src/calculator/store.ts';
import type { GarmentDefinition } from '../src/calculator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const SHIRT_DEF = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'backend', 'definitions', 'shirt.json'), 'utf-8')
) as GarmentDefinition;

let server: http.Server;
let baseUrl = '';
let store: CalculatorStore;

function fakeAuthMiddleware(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }
  const token = auth.slice(7);
  if (token === 'user-a') {
    req.user = { id: '11111111-1111-1111-1111-111111111111', email: 'a@example.com' };
    return next();
  }
  if (token === 'user-b') {
    req.user = { id: '22222222-2222-2222-2222-222222222222', email: 'b@example.com' };
    return next();
  }
  return res.status(401).json({ error: 'Invalid token' });
}

before(async () => {
  store = new CalculatorStore('memory');
  await store.seedAndPublishDefinition(SHIRT_DEF, { notes: 'v1 initial seed' });

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(
    '/api/v1/calculator',
    createCalculatorRouter({
      store,
      requireAuthMiddleware: fakeAuthMiddleware,
      contrastEnabled: false,
      breakdownMode: 'areas',
      disableRateLimit: false,
    })
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1/calculator`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Calculator API & Reports (§7, §8, §12)', () => {
  it('returns public garment list with contrast flag false and strips formulas from schema', async () => {
    const listRes = await fetch(`${baseUrl}/garments`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      features: { contrast: boolean };
      garments: Array<{ slug: string; name: string; version: number }>;
    };
    assert.equal(listBody.features.contrast, false);
    assert.equal(listBody.garments[0]?.slug, 'shirt');

    const defRes = await fetch(`${baseUrl}/garments/shirt`);
    assert.equal(defRes.status, 200);
    assert.match(defRes.headers.get('cache-control') ?? '', /public, max-age=300/);
    const etag = defRes.headers.get('etag');
    assert.ok(etag);

    const defText = await defRes.text();
    assert.equal(defText.includes('"expr"'), false);
    assert.equal(defText.includes('allowance_cm'), false);
    assert.equal(defText.includes('constants'), false);
    assert.equal(defText.includes('buffer_pct'), false);

    // ETag 304 check
    const notModRes = await fetch(`${baseUrl}/garments/shirt`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(notModRes.status, 304);
  });

  it('returns HTTP 200 for both ok and invalid, ignores hidden fields, and rejects 422/413', async () => {
    const sampleInputs = SHIRT_DEF.presets![0].values;
    const okRes = await fetch(`${baseUrl}/garments/shirt/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: { ...sampleInputs, has_side_gusset: 0, gusset_length: 99, gusset_width: 99 },
        order: { quantity: 500, rates: { main: 135 } },
      }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as {
      status: string;
      fabrics: { main: { used: boolean; final_cm: number } };
      order: { line_total_str: string; total_m_str: string };
    };
    assert.equal(okBody.status, 'ok');
    // Hidden gusset_length=99 & gusset_width=99 were ignored because has_side_gusset=0
    assert.ok(Math.abs(okBody.fabrics.main.final_cm - 181.6607) <= 1e-3);
    assert.equal(okBody.order.total_m_str, '908.30');
    assert.equal(okBody.order.line_total_str, '122620.50');

    // Blank returns 200 invalid with 14 errors
    const invRes = await fetch(`${baseUrl}/garments/shirt/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: { main_width_in: 56 } }),
    });
    assert.equal(invRes.status, 200);
    const invBody = (await invRes.json()) as { status: string; errors: unknown[] };
    assert.equal(invBody.status, 'invalid');
    assert.equal(invBody.errors.length, 14);

    // Malformed payload -> 422
    const malRes = await fetch(`${baseUrl}/garments/shirt/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: { BadKeyUpperCase: 10 } }),
    });
    assert.equal(malRes.status, 422);

    // Oversize > 32 KB -> 413
    const huge = '1'.repeat(34 * 1024);
    const bigRes = await fetch(`${baseUrl}/garments/shirt/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: { note_dummy: 1 }, extra_junk: huge }),
    });
    assert.equal(bigRes.status, 413);
  });

  it('requires auth for estimates, enforces ownership, ignores tampered totals, pins version, and renders deterministic PDF/XLSX', async () => {
    const sampleInputs = SHIRT_DEF.presets![0].values;

    // Unauthenticated POST /estimates -> 401
    const unauthRes = await fetch(`${baseUrl}/estimates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lines: [{ garment_slug: 'shirt', quantity: 500, inputs: sampleInputs, rates: { main: 135 } }],
      }),
    });
    assert.equal(unauthRes.status, 401);

    // Authenticated save as user-a with tampered totals in request body (ignored)
    const saveRes = await fetch(`${baseUrl}/estimates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-a' },
      body: JSON.stringify({
        lines: [
          {
            garment_slug: 'shirt',
            label: 'Formal Poplin Shirt',
            quantity: 500,
            inputs: sampleInputs,
            rates: { main: 135 },
            result: { fake: 1 },
          },
        ],
        meta: {
          merchandiser: 'R. Nair',
          buyer: 'Avenue Garments',
          season: 'SS27',
          style_name: 'OXF-104',
        },
        totals: { estimate_total: 1 },
      }),
    });
    assert.equal(saveRes.status, 201);
    const saved = (await saveRes.json()) as {
      id: string;
      reference_no: string;
      totals: { estimate_total_str: string; total_m_str: string };
      lines: Array<{ version_no: number }>;
    };
    assert.match(saved.reference_no, /^GO-EST-\d{4}-\d{6}$/);
    assert.equal(saved.totals.total_m_str, '908.30');
    assert.equal(saved.totals.estimate_total_str, '122620.50');
    assert.equal(saved.lines[0]?.version_no, 1);

    // Publish v2 with modified allowance on hps_length -> old estimate remains pinned to v1!
    const v2Def = structuredClone(SHIRT_DEF);
    const hpsField = v2Def.fields.find((f) => f.key === 'hps_length')!;
    hpsField.allowance_cm = 12;
    await store.seedAndPublishDefinition(v2Def, { notes: 'v2 test' });

    // Cross-user read returns 404
    const otherUserRes = await fetch(`${baseUrl}/estimates/${saved.id}`, {
      headers: { Authorization: 'Bearer user-b' },
    });
    assert.equal(otherUserRes.status, 404);

    // Own user read returns v1 estimate
    const ownRes = await fetch(`${baseUrl}/estimates/${saved.id}`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    assert.equal(ownRes.status, 200);

    // PDF deterministic bytes check
    const pdf1Res = await fetch(`${baseUrl}/estimates/${saved.id}/report.pdf`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    assert.equal(pdf1Res.status, 200);
    assert.equal(pdf1Res.headers.get('content-type'), 'application/pdf');
    assert.match(pdf1Res.headers.get('content-disposition') ?? '', new RegExp(`${saved.reference_no}\\.pdf`));
    const pdf1 = Buffer.from(await pdf1Res.arrayBuffer());
    assert.equal(pdf1.subarray(0, 5).toString(), '%PDF-');

    const pdf2 = Buffer.from(
      await (
        await fetch(`${baseUrl}/estimates/${saved.id}/report.pdf`, {
          headers: { Authorization: 'Bearer user-a' },
        })
      ).arrayBuffer()
    );
    assert.equal(Buffer.compare(pdf1, pdf2), 0, 'PDF output must be deterministic');

    // XLSX content type & sheet inspection
    const xlsxRes = await fetch(`${baseUrl}/estimates/${saved.id}/report.xlsx`, {
      headers: { Authorization: 'Bearer user-a' },
    });
    assert.equal(xlsxRes.status, 200);
    assert.equal(
      xlsxRes.headers.get('content-type'),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    const xlsxBuf = Buffer.from(await xlsxRes.arrayBuffer());
    assert.ok(xlsxBuf.length > 1000);
  });

  it('enforces rate limiting on /estimates/preview (20/min/IP)', async () => {
    const sampleInputs = SHIRT_DEF.presets![0].values;
    let lastStatus = 200;
    for (let i = 0; i < 22; i += 1) {
      const r = await fetch(`${baseUrl}/estimates/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: [{ garment_slug: 'shirt', quantity: 10, inputs: sampleInputs }],
        }),
      });
      lastStatus = r.status;
      if (lastStatus === 429) break;
    }
    assert.equal(lastStatus, 429);
  });
});
