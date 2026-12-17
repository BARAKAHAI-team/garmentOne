import { setTimeout as pause } from 'node:timers/promises';

// Wait for the local PostgreSQL fixtures before Next serves its first page.
for (let attempt = 0; attempt < 240; attempt++) {
  try {
    const response = await fetch('http://127.0.0.1:4000/api/posts?limit=1', {
      signal: AbortSignal.timeout(2500),
    });
    if (response.ok && (await response.json()).total >= 8) process.exit(0);
  } catch {
    /* API still starting */
  }
  await pause(250);
}
throw new Error('The demo API did not finish seeding. Check the API log and port 4000.');
