import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PRIVATE_STORAGE_DIR = path.resolve(
  process.cwd(),
  'data',
  'private-storage'
);
fs.mkdirSync(PRIVATE_STORAGE_DIR, { recursive: true });

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const SIGNING_SECRET =
  process.env.SESSION_SIGNING_SECRET &&
  process.env.SESSION_SIGNING_SECRET.trim().length >= 16
    ? process.env.SESSION_SIGNING_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function getRetentionDays(): number {
  const raw = Number(process.env.FILE_RETENTION_DAYS || '90');
  if (!Number.isFinite(raw) || raw < 1 || raw > 3650) return 90;
  return Math.floor(raw);
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
      process.env.SUPABASE_STORAGE_BUCKET?.trim()
  );
}

export type DetectedImageFormat = {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
};

/**
 * Inspects actual file magic bytes to verify file integrity and prevent spoofed extensions.
 */
export function detectImageFromBuffer(
  buffer: Buffer
): DetectedImageFormat | null {
  if (!buffer || buffer.length < 16 || buffer.length > MAX_UPLOAD_BYTES) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

export function sanitizeFilename(rawName: string, fallbackExt: string): string {
  const base = path.basename(rawName || `estampa.${fallbackExt}`);
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || `estampa.${fallbackExt}`;
}

export function resolveSafeStoragePath(storageKey: string): string {
  const normalized = storageKey.replace(/^[/\\]+/, '');
  const resolved = path.resolve(PRIVATE_STORAGE_DIR, normalized);
  if (!resolved.startsWith(PRIVATE_STORAGE_DIR + path.sep)) {
    throw new Error('Invalid storage path boundary');
  }
  return resolved;
}

export async function saveOriginalPrintFile(params: {
  orderId: string;
  fileId: string;
  ext: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{
  storageKey: string;
  storageProvider: 'local_private' | 'supabase_private';
  remotePath: string | null;
  sha256: string;
}> {
  const safeOrderSeg = params.orderId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeFileSeg = params.fileId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storageKey = path.posix.join(
    'orders',
    safeOrderSeg,
    `${safeFileSeg}.${params.ext}`
  );
  const absPath = resolveSafeStoragePath(storageKey);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, params.buffer);

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');

  let storageProvider: 'local_private' | 'supabase_private' = 'local_private';
  let remotePath: string | null = null;

  if (isSupabaseConfigured()) {
    const supabaseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET!.trim();

    try {
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${storageKey}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            'Content-Type': params.mimeType,
            'x-upsert': 'true',
          },
          body: new Uint8Array(params.buffer),
        }
      );

      if (uploadRes.ok) {
        storageProvider = 'supabase_private';
        remotePath = `${bucket}/${storageKey}`;
      }
    } catch {
      // Keep local private vault guaranteed even if Supabase network call is unavailable
    }
  }

  return {
    storageKey,
    storageProvider,
    remotePath,
    sha256,
  };
}

export function savePreviewMockupPng(params: {
  orderId: string;
  buffer: Buffer;
}): string {
  const safeOrderSeg = params.orderId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storageKey = path.posix.join('previews', `${safeOrderSeg}-preview.png`);
  const absPath = resolveSafeStoragePath(storageKey);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, params.buffer);
  return storageKey;
}

export function readPrivateFileBuffer(storageKey: string): Buffer | null {
  try {
    const absPath = resolveSafeStoragePath(storageKey);
    if (!fs.existsSync(absPath)) return null;
    return fs.readFileSync(absPath);
  } catch {
    return null;
  }
}

export async function deleteStoredFile(
  storageKey: string,
  remotePath: string | null
): Promise<void> {
  try {
    const absPath = resolveSafeStoragePath(storageKey);
    if (fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  } catch {
    // Ignore local cleanup failure
  }

  if (remotePath && isSupabaseConfigured()) {
    const supabaseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET!.trim();

    try {
      await fetch(
        `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${storageKey}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
          },
        }
      );
    } catch {
      // Best-effort remote deletion
    }
  }
}

export function createSignedFileToken(
  fileId: string,
  ttlSeconds = 900
): { token: string; expires: number } {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${fileId}:${expires}`;
  const token = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('hex');
  return { token, expires };
}

export function verifySignedFileToken(
  fileId: string,
  token: string | undefined,
  expiresRaw: string | undefined
): boolean {
  if (!token || !expiresRaw) return false;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${fileId}:${expires}`)
    .digest('hex');

  const bufA = Buffer.from(token);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
