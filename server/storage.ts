import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { OrderRow } from './db.ts';
import { isValidSupabaseSecretKey, isValidSupabaseUrl } from './env.ts';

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

interface SupabaseBackendConfig {
  url: string;
  secretKey: string;
  bucket: string;
}

function getSupabaseBackendConfig(): SupabaseBackendConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim();

  if (
    !isValidSupabaseUrl(url) ||
    !isValidSupabaseSecretKey(secretKey) ||
    !bucket
  ) {
    return null;
  }

  return {
    url: url!.replace(/\/+$/, ''),
    secretKey: secretKey!,
    bucket,
  };
}

function buildSupabaseHeaders(
  secretKey: string,
  extra?: Record<string, string>
): Record<string, string> {
  return {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    ...extra,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseBackendConfig() !== null;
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

  const supabase = getSupabaseBackendConfig();
  if (supabase) {
    try {
      const uploadRes = await fetch(
        `${supabase.url}/storage/v1/object/${encodeURIComponent(supabase.bucket)}/${storageKey}`,
        {
          method: 'POST',
          headers: buildSupabaseHeaders(supabase.secretKey, {
            'Content-Type': params.mimeType,
            'x-upsert': 'true',
          }),
          body: new Uint8Array(params.buffer),
        }
      );

      if (uploadRes.ok) {
        storageProvider = 'supabase_private';
        remotePath = `${supabase.bucket}/${storageKey}`;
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

  const supabase = getSupabaseBackendConfig();
  if (remotePath && supabase) {
    try {
      await fetch(
        `${supabase.url}/storage/v1/object/${encodeURIComponent(supabase.bucket)}/${storageKey}`,
        {
          method: 'DELETE',
          headers: buildSupabaseHeaders(supabase.secretKey),
        }
      );
    } catch {
      // Best-effort remote deletion
    }
  }
}

export async function syncOrderToSupabase(order: OrderRow): Promise<void> {
  const supabase = getSupabaseBackendConfig();
  if (!supabase) return;

  try {
    await fetch(`${supabase.url}/rest/v1/orders?on_conflict=id`, {
      method: 'POST',
      headers: buildSupabaseHeaders(supabase.secretKey, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify({
        id: order.id,
        session_id: order.session_id,
        customer_name: order.customer_name,
        product_id: order.product_id,
        product_slug: order.product_slug,
        product_name: order.product_name,
        color_name: order.color_name,
        selected_size: order.selected_size,
        quantity: order.quantity,
        unit_price: order.unit_price,
        customization_fee: order.customization_fee,
        shipping_fee: order.shipping_fee,
        total_amount: order.total_amount,
        has_customization: Boolean(order.has_customization),
        print_confirmed: Boolean(order.print_confirmed),
        storage_path: order.storage_path,
        lgpd_consent: Boolean(order.lgpd_consent),
        lgpd_consent_at: order.lgpd_consent_at,
        status: order.status,
        whatsapp_mode: order.whatsapp_mode,
        whatsapp_message_text: order.whatsapp_message_text,
        created_at: order.created_at,
        updated_at: order.updated_at,
        finalized_at: order.finalized_at,
      }),
    });
  } catch {
    // Non-blocking: local SQLite remains guaranteed if remote table is absent
  }
}

export async function deleteOrderFromSupabase(orderId: string): Promise<void> {
  const supabase = getSupabaseBackendConfig();
  if (!supabase) return;

  try {
    await fetch(
      `${supabase.url}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'DELETE',
        headers: buildSupabaseHeaders(supabase.secretKey),
      }
    );
  } catch {
    // Best-effort cleanup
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
