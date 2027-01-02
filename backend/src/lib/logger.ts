export function formatBytesCompact(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function timestamp(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
}

function line(tag: string, message: string) {
  console.log(`[${timestamp()}] [${tag}] ${message}`);
}

export const log = {
  cloudinary: (msg: string) => line('CLOUDINARY', msg),
  r2: (msg: string) => line('R2', msg),
  admin: (msg: string) => line('ADMIN', msg),
  download: (msg: string) => line('DOWNLOAD', msg),
  jobs: (msg: string) => line('JOBS', msg),
  mail: (msg: string) => line('MAIL', msg),
  auth: (msg: string) => line('AUTH', msg),
  error: (tag: string, msg: string, err?: unknown) => {
    const detail = err instanceof Error ? err.message : err ? String(err) : '';
    console.error(`[${timestamp()}] [${tag}:ERR] ${msg}${detail ? ` — ${detail}` : ''}`);
  },
};
