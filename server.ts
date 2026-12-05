import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_SIZES,
  calculateOrderTotals,
  findServerProduct,
  SERVER_PRODUCTS,
  type SizeCode,
} from './server/catalog.ts';
import {
  db,
  getActiveDraftForSession,
  getFileById,
  getOrderById,
  getOrderByIdempotencyKey,
  listSessionOrders,
  logOrderEvent,
  type OrderRow,
} from './server/db.ts';
import {
  createSignedFileToken,
  deleteStoredFile,
  detectImageFromBuffer,
  getRetentionDays,
  isSupabaseConfigured,
  MAX_UPLOAD_BYTES,
  readPrivateFileBuffer,
  sanitizeFilename,
  saveOriginalPrintFile,
  savePreviewMockupPng,
  verifySignedFileToken,
} from './server/storage.ts';
import {
  buildWhatsAppDirectUrl,
  buildWhatsAppOrderMessage,
  dispatchOrderToWhatsApp,
  getWhatsAppConfigStatus,
} from './server/whatsapp.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ORDER_ID_REGEX = /^AS-\d{8}-[A-F0-9]{6}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizePlainText(raw: string | null | undefined, maxLen = 120): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || null;
}

function sanitizePrintTransform(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const clampNum = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };
  return JSON.stringify({
    xPct: Math.round(clampNum(obj.xPct, -45, 45, 0)),
    yPct: Math.round(clampNum(obj.yPct, -45, 45, -4)),
    scale: Number(clampNum(obj.scale, 0.25, 1.0, 0.68).toFixed(2)),
    blendIntensity: Number(clampNum(obj.blendIntensity, 0.5, 1.0, 0.9).toFixed(2)),
  });
}

// In-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): number | null {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  entry.count += 1;
  if (entry.count > maxRequests) {
    return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  }
  return null;
}

function isOriginAllowed(req: Request): boolean {
  const origin = req.header('origin');
  if (!origin) return true; // Same-origin navigations or direct non-CORS requests

  try {
    const parsedOrigin = new URL(origin);
    const reqHost = (req.header('x-forwarded-host') || req.header('host') || '').toLowerCase();
    if (reqHost && parsedOrigin.host.toLowerCase() === reqHost) {
      return true;
    }

    const appUrl = process.env.APP_URL?.trim();
    if (appUrl) {
      try {
        const parsedApp = new URL(appUrl);
        if (parsedOrigin.origin === parsedApp.origin) return true;
      } catch {
        // Ignore invalid APP_URL
      }
    }

    if (
      !IS_PROD &&
      (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function getSessionId(req: Request): string | null {
  const raw = req.header('x-session-id')?.trim() || '';
  if (!/^[a-zA-Z0-9_-]{12,96}$/.test(raw)) {
    return null;
  }
  return raw;
}

function generateOrderId(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AS-${y}${m}${day}-${rand}`;
}

function serializeOrder(order: OrderRow) {
  const fileRow = order.original_file_id
    ? getFileById(order.original_file_id)
    : null;
  const activeFile = fileRow && !fileRow.deleted_at ? fileRow : null;

  let originalViewUrl: string | null = null;
  let originalDownloadUrl: string | null = null;

  if (activeFile) {
    const signed = createSignedFileToken(activeFile.id, 3600);
    const qs = `token=${encodeURIComponent(signed.token)}&expires=${signed.expires}`;
    originalViewUrl = `/api/files/${encodeURIComponent(activeFile.id)}/view?${qs}`;
    originalDownloadUrl = `/api/files/${encodeURIComponent(activeFile.id)}/download?${qs}`;
  }

  let previewViewUrl: string | null = null;
  if (order.preview_image_key) {
    const signedPreview = createSignedFileToken(`preview:${order.id}`, 3600);
    previewViewUrl = `/api/orders/${encodeURIComponent(
      order.id
    )}/preview-image?token=${encodeURIComponent(signedPreview.token)}&expires=${
      signedPreview.expires
    }`;
  }

  let printTransform = null;
  if (order.print_transform_json) {
    try {
      printTransform = JSON.parse(order.print_transform_json);
    } catch {
      printTransform = null;
    }
  }

  const messageText =
    order.whatsapp_message_text ||
    buildWhatsAppOrderMessage(
      order,
      Boolean(order.whatsapp_mode === 'cloud_api' && order.whatsapp_media_id)
    );
  const waLinkUrl = buildWhatsAppDirectUrl(messageText);

  return {
    id: order.id,
    customerName: order.customer_name,
    productId: order.product_id,
    productSlug: order.product_slug,
    productName: order.product_name,
    colorName: order.color_name,
    selectedSize: order.selected_size as SizeCode | null,
    quantity: order.quantity,
    unitPrice: order.unit_price,
    customizationFee: order.customization_fee,
    shippingFee: order.shipping_fee,
    totalAmount: order.total_amount,
    hasCustomization: Boolean(order.has_customization),
    printConfirmed: Boolean(order.print_confirmed),
    lgpdConsent: Boolean(order.lgpd_consent),
    lgpdConsentAt: order.lgpd_consent_at,
    status: order.status,
    printTransform,
    whatsappMode: order.whatsapp_mode,
    whatsappMessageId: order.whatsapp_message_id,
    whatsappMediaId: order.whatsapp_media_id,
    whatsappMessageText: messageText,
    waLinkUrl,
    originalViewUrl,
    originalDownloadUrl,
    previewViewUrl,
    file: activeFile
      ? {
          id: activeFile.id,
          originalFilename: activeFile.original_filename,
          mimeType: activeFile.mime_type,
          byteSize: activeFile.byte_size,
          sha256: activeFile.sha256,
          storageKey: activeFile.storage_key,
          storageProvider: activeFile.storage_provider,
          retentionExpiresAt: activeFile.retention_expires_at,
          createdAt: activeFile.created_at,
        }
      : null,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    finalizedAt: order.finalized_at,
  };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (IS_PROD) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=63072000; includeSubDomains; preload'
      );
    }
    res.setHeader('Vary', 'Origin');

    // Strict CORS & rate limiting on /api routes
    if (req.path.startsWith('/api/')) {
      if (!isOriginAllowed(req)) {
        res.status(403).json({ error: 'Origem não autorizada pela política de CORS.' });
        return;
      }

      const origin = req.header('origin');
      if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, x-session-id, x-file-name'
        );
      }

      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const isHeavyWrite =
        req.path.endsWith('/upload') || req.path.endsWith('/finalize');
      const retryAfter = checkRateLimit(
        `${clientIp}:${isHeavyWrite ? 'heavy' : 'api'}`,
        isHeavyWrite ? 25 : 120,
        60_000
      );
      if (retryAfter !== null) {
        res.setHeader('Retry-After', String(retryAfter));
        res.status(429).json({
          error: 'Muitas solicitações em sequência. Aguarde alguns segundos.',
        });
        return;
      }
    }

    next();
  });

  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/config/capabilities', (_req: Request, res: Response) => {
    const waStatus = getWhatsAppConfigStatus();
    res.json({
      whatsappApiConfigured: waStatus.configured,
      fallbackLink: waStatus.fallbackLink,
      storageProvider: isSupabaseConfigured()
        ? 'supabase_private'
        : 'local_private',
      retentionDays: getRetentionDays(),
      maxUploadBytes: MAX_UPLOAD_BYTES,
      catalog: Object.values(SERVER_PRODUCTS),
    });
  });

  app.get('/api/orders/session', (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const activeDraft = getActiveDraftForSession(sessionId);
    const orders = listSessionOrders(sessionId).map(serializeOrder);

    res.json({
      activeDraft: activeDraft ? serializeOrder(activeDraft) : null,
      orders,
    });
  });

  app.post('/api/orders/draft', async (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const body = req.body as {
      productId?: string;
      selectedSize?: string | null;
      quantity?: number;
      customerName?: string | null;
      hasCustomization?: boolean;
      printTransform?: Record<string, unknown> | null;
      printConfirmed?: boolean;
      lgpdConsent?: boolean;
      forceNewSelection?: boolean;
    };

    const product = findServerProduct(body.productId || '');
    if (!product) {
      res.status(400).json({ error: 'Produto ou cor inválida.' });
      return;
    }

    const existingDraft = getActiveDraftForSession(sessionId);

    // Enforce locked color rule on server if customer tries to switch color mid-draft without confirmation
    if (
      existingDraft &&
      existingDraft.product_id !== product.id &&
      !body.forceNewSelection
    ) {
      res.status(409).json({
        code: 'COLOR_LOCKED',
        error:
          'Já existe uma configuração ativa para outra cor. Confirme uma nova seleção no catálogo antes de trocar.',
        activeDraft: serializeOrder(existingDraft),
      });
      return;
    }

    const now = new Date().toISOString();

    if (existingDraft && existingDraft.product_id !== product.id && body.forceNewSelection) {
      // Permanently delete previous cancelled draft and its stored files so it disappears completely
      if (existingDraft.original_file_id) {
        const oldFile = getFileById(existingDraft.original_file_id);
        if (oldFile && !oldFile.deleted_at) {
          await deleteStoredFile(oldFile.storage_key, oldFile.remote_path);
        }
        db.prepare('DELETE FROM uploaded_files WHERE order_id = ?').run(existingDraft.id);
      }
      if (existingDraft.preview_image_key) {
        await deleteStoredFile(existingDraft.preview_image_key, null);
      }
      db.prepare('DELETE FROM order_events WHERE order_id = ?').run(existingDraft.id);
      db.prepare('DELETE FROM orders WHERE id = ?').run(existingDraft.id);
    }

    const activeSameColorDraft =
      existingDraft && existingDraft.product_id === product.id
        ? existingDraft
        : null;

    let validatedSize: SizeCode | null = activeSameColorDraft?.selected_size
      ? (activeSameColorDraft.selected_size as SizeCode)
      : null;

    if (body.selectedSize !== undefined) {
      if (body.selectedSize === null) {
        validatedSize = null;
      } else if (
        ALLOWED_SIZES.includes(body.selectedSize as SizeCode) &&
        product.sizeAvailability[body.selectedSize as SizeCode]
      ) {
        validatedSize = body.selectedSize as SizeCode;
      } else {
        res.status(400).json({ error: 'Tamanho indisponível para esta peça.' });
        return;
      }
    }

    const nextQty =
      body.quantity !== undefined
        ? Math.max(1, Math.min(20, Math.floor(Number(body.quantity) || 1)))
        : activeSameColorDraft?.quantity ?? 1;

    const nextCustomerName =
      body.customerName !== undefined
        ? sanitizePlainText(body.customerName, 120)
        : activeSameColorDraft?.customer_name ?? null;

    const hasCustom =
      body.hasCustomization !== undefined
        ? Boolean(body.hasCustomization)
        : Boolean(activeSameColorDraft?.has_customization);
    const totals = calculateOrderTotals(product, nextQty, hasCustom);

    const nextPrintConfirmed =
      body.printConfirmed !== undefined
        ? body.printConfirmed
          ? 1
          : 0
        : hasCustom
          ? 1
          : activeSameColorDraft?.print_confirmed ?? 0;

    const nextTransformJson =
      body.printTransform !== undefined
        ? sanitizePrintTransform(body.printTransform)
        : activeSameColorDraft?.print_transform_json ?? null;

    const nextLgpd =
      body.lgpdConsent !== undefined
        ? body.lgpdConsent
          ? 1
          : 0
        : activeSameColorDraft?.lgpd_consent ?? 0;
    const nextLgpdAt = nextLgpd
      ? activeSameColorDraft?.lgpd_consent_at || now
      : null;

    if (activeSameColorDraft) {
      db.prepare(
        `UPDATE orders
         SET customer_name = ?,
             selected_size = ?,
             quantity = ?,
             unit_price = ?,
             customization_fee = ?,
             shipping_fee = ?,
             total_amount = ?,
             has_customization = ?,
             print_confirmed = ?,
             print_transform_json = ?,
             lgpd_consent = ?,
             lgpd_consent_at = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        nextCustomerName,
        validatedSize,
        totals.quantity,
        totals.unitPrice,
        totals.customizationTotal,
        totals.shippingFee,
        totals.totalAmount,
        hasCustom ? 1 : 0,
        nextPrintConfirmed,
        nextTransformJson,
        nextLgpd,
        nextLgpdAt,
        now,
        activeSameColorDraft.id
      );

      const updated = getOrderById(activeSameColorDraft.id)!;
      res.json({ order: serializeOrder(updated) });
      return;
    }

    const orderId = generateOrderId();
    db.prepare(
      `INSERT INTO orders (
         id, session_id, customer_name, product_id, product_slug, product_name,
         color_name, selected_size, quantity, unit_price, customization_fee,
         shipping_fee, total_amount, has_customization, print_confirmed,
         print_transform_json, lgpd_consent, lgpd_consent_at, status,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Em personalização', ?, ?)`
    ).run(
      orderId,
      sessionId,
      nextCustomerName,
      product.id,
      product.slug,
      product.name,
      product.colorName,
      validatedSize,
      totals.quantity,
      totals.unitPrice,
      totals.customizationTotal,
      totals.shippingFee,
      totals.totalAmount,
      hasCustom ? 1 : 0,
      nextPrintConfirmed,
      nextTransformJson,
      nextLgpd,
      nextLgpdAt,
      now,
      now
    );

    logOrderEvent(crypto.randomUUID(), orderId, 'draft_created', 'Em personalização', {
      productId: product.id,
      colorName: product.colorName,
    });

    const created = getOrderById(orderId)!;
    res.status(201).json({ order: serializeOrder(created) });
  });

  app.get('/api/orders/:orderId', (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const orderId = String(req.params.orderId || '').trim().toUpperCase();
    if (!ORDER_ID_REGEX.test(orderId)) {
      res.status(400).json({ error: 'Formato de identificador de pedido inválido.' });
      return;
    }

    const order = getOrderById(orderId);
    if (!order || order.session_id !== sessionId) {
      res.status(404).json({ error: 'Pedido não encontrado nesta sessão.' });
      return;
    }

    res.json({ order: serializeOrder(order) });
  });

  app.delete('/api/orders/:orderId', async (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const orderId = String(req.params.orderId || '').trim().toUpperCase();
    if (!ORDER_ID_REGEX.test(orderId)) {
      res.status(400).json({ error: 'Identificador de pedido inválido.' });
      return;
    }

    const order = getOrderById(orderId);
    if (!order || order.session_id !== sessionId) {
      res.status(404).json({ error: 'Pedido não encontrado nesta sessão.' });
      return;
    }

    if (order.original_file_id) {
      const fileRow = getFileById(order.original_file_id);
      if (fileRow && !fileRow.deleted_at) {
        await deleteStoredFile(fileRow.storage_key, fileRow.remote_path);
      }
      db.prepare('DELETE FROM uploaded_files WHERE order_id = ?').run(order.id);
    }

    if (order.preview_image_key) {
      await deleteStoredFile(order.preview_image_key, null);
    }

    db.prepare('DELETE FROM order_events WHERE order_id = ?').run(order.id);
    db.prepare('DELETE FROM orders WHERE id = ?').run(order.id);

    res.json({ deleted: true, orderId: order.id });
  });

  app.post(
    '/api/orders/:orderId/upload',
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/octet-stream'],
      limit: MAX_UPLOAD_BYTES,
    }),
    async (req: Request, res: Response) => {
      const sessionId = getSessionId(req);
      if (!sessionId) {
        res.status(400).json({ error: 'Sessão inválida ou ausente.' });
        return;
      }

      const order = getOrderById(String(req.params.orderId || '').trim());
      if (!order || order.session_id !== sessionId) {
        res.status(404).json({ error: 'Pedido não encontrado para anexar arquivo.' });
        return;
      }

      if (order.status !== 'Em personalização' && order.status !== 'Aguardando finalização') {
        res.status(409).json({
          error: 'Este pedido já foi finalizado e não permite alterar o arquivo.',
        });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const detected = detectImageFromBuffer(buffer);
      if (!detected) {
        res.status(400).json({
          error:
            'Arquivo inválido, corrompido ou maior que 10 MB. Envie PNG, JPG, JPEG ou WEBP íntegro.',
        });
        return;
      }

      const rawHeaderName = req.header('x-file-name') || '';
      let decodedName = `estampa.${detected.ext}`;
      try {
        decodedName = decodeURIComponent(rawHeaderName);
      } catch {
        decodedName = rawHeaderName;
      }
      const originalFilename = sanitizeFilename(decodedName, detected.ext);

      const fileId = crypto.randomUUID();
      const stored = await saveOriginalPrintFile({
        orderId: order.id,
        fileId,
        ext: detected.ext,
        mimeType: detected.mimeType,
        buffer,
      });

      const now = new Date();
      const retentionDays = getRetentionDays();
      const retentionExpiresAt = new Date(
        now.getTime() + retentionDays * 86400 * 1000
      ).toISOString();
      const nowIso = now.toISOString();

      // Remove previous draft file cleanly if user replaced the file before finalizing
      if (order.original_file_id) {
        const previousFile = getFileById(order.original_file_id);
        if (previousFile && !previousFile.deleted_at) {
          await deleteStoredFile(previousFile.storage_key, previousFile.remote_path);
          db.prepare('UPDATE uploaded_files SET deleted_at = ? WHERE id = ?').run(
            nowIso,
            previousFile.id
          );
        }
      }

      db.prepare(
        `INSERT INTO uploaded_files (
           id, order_id, session_id, original_filename, mime_type, byte_size,
           sha256, storage_key, storage_provider, remote_path,
           retention_expires_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        fileId,
        order.id,
        sessionId,
        originalFilename,
        detected.mimeType,
        buffer.length,
        stored.sha256,
        stored.storageKey,
        stored.storageProvider,
        stored.remotePath,
        retentionExpiresAt,
        nowIso
      );

      const product = findServerProduct(order.product_id)!;
      const totals = calculateOrderTotals(product, order.quantity, true);

      db.prepare(
        `UPDATE orders
         SET has_customization = 1,
             print_confirmed = 0,
             original_file_id = ?,
             original_file_name = ?,
             storage_path = ?,
             unit_price = ?,
             customization_fee = ?,
             shipping_fee = ?,
             total_amount = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        fileId,
        originalFilename,
        stored.storageKey,
        totals.unitPrice,
        totals.customizationTotal,
        totals.shippingFee,
        totals.totalAmount,
        nowIso,
        order.id
      );

      logOrderEvent(crypto.randomUUID(), order.id, 'original_file_uploaded', order.status, {
        fileId,
        originalFilename,
        byteSize: buffer.length,
        sha256: stored.sha256,
        storageProvider: stored.storageProvider,
      });

      const updated = getOrderById(order.id)!;
      res.status(201).json({ order: serializeOrder(updated) });
    }
  );

  app.post('/api/orders/:orderId/preview', (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const order = getOrderById(String(req.params.orderId || '').trim());
    if (!order || order.session_id !== sessionId) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    const { previewDataUrl } = req.body as { previewDataUrl?: string };
    if (
      !previewDataUrl ||
      typeof previewDataUrl !== 'string' ||
      !previewDataUrl.startsWith('data:image/png;base64,')
    ) {
      res.status(400).json({ error: 'Pré-visualização PNG inválida.' });
      return;
    }

    const b64 = previewDataUrl.slice('data:image/png;base64,'.length);
    const buf = Buffer.from(b64, 'base64');
    if (buf.length < 16 || buf.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Tamanho de pré-visualização inválido.' });
      return;
    }

    const previewKey = savePreviewMockupPng({ orderId: order.id, buffer: buf });
    db.prepare('UPDATE orders SET preview_image_key = ?, updated_at = ? WHERE id = ?').run(
      previewKey,
      new Date().toISOString(),
      order.id
    );

    const updated = getOrderById(order.id)!;
    res.json({ order: serializeOrder(updated) });
  });

  app.delete('/api/orders/:orderId/file', async (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const order = getOrderById(String(req.params.orderId || '').trim());
    if (!order || order.session_id !== sessionId) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (order.original_file_id) {
      const fileRow = getFileById(order.original_file_id);
      if (fileRow && !fileRow.deleted_at) {
        await deleteStoredFile(fileRow.storage_key, fileRow.remote_path);
        db.prepare('UPDATE uploaded_files SET deleted_at = ? WHERE id = ?').run(
          nowIso,
          fileRow.id
        );
      }
    }

    const product = findServerProduct(order.product_id)!;
    const isDraft = order.status === 'Em personalização';
    const totals = calculateOrderTotals(product, order.quantity, !isDraft && Boolean(order.has_customization));

    if (isDraft) {
      db.prepare(
        `UPDATE orders
         SET has_customization = 0,
             print_confirmed = 0,
             original_file_id = NULL,
             original_file_name = NULL,
             storage_path = NULL,
             preview_image_key = NULL,
             customization_fee = ?,
             total_amount = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(totals.customizationTotal, totals.totalAmount, nowIso, order.id);
    } else {
      db.prepare(
        `UPDATE orders
         SET original_file_id = NULL,
             storage_path = NULL,
             updated_at = ?
         WHERE id = ?`
      ).run(nowIso, order.id);
    }

    logOrderEvent(crypto.randomUUID(), order.id, 'file_deleted_lgpd', order.status, {
      deletedAt: nowIso,
    });

    const updated = getOrderById(order.id)!;
    res.json({ order: serializeOrder(updated) });
  });

  app.post('/api/orders/:orderId/finalize', async (req: Request, res: Response) => {
    const sessionId = getSessionId(req);
    if (!sessionId) {
      res.status(400).json({ error: 'Sessão inválida ou ausente.' });
      return;
    }

    const order = getOrderById(String(req.params.orderId || '').trim());
    if (!order || order.session_id !== sessionId) {
      res.status(404).json({ error: 'Pedido não encontrado nesta sessão.' });
      return;
    }

    const body = req.body as {
      attemptId?: string;
      customerName?: string;
      selectedSize?: string;
      quantity?: number;
      hasCustomization?: boolean;
      printConfirmed?: boolean;
      lgpdConsent?: boolean;
      previewDataUrl?: string;
      printTransform?: Record<string, unknown>;
    };

    const attemptId = (body.attemptId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,96}$/.test(attemptId)) {
      res.status(400).json({ error: 'Identificador de tentativa inválido.' });
      return;
    }

    // Deduplicate identical repeated clicks via idempotency key
    const existingByAttempt = getOrderByIdempotencyKey(attemptId);
    if (existingByAttempt) {
      if (existingByAttempt.session_id !== sessionId) {
        res.status(403).json({ error: 'Tentativa pertence a outra sessão.' });
        return;
      }
      res.json({
        deduplicated: true,
        order: serializeOrder(existingByAttempt),
        whatsappDispatch: {
          sent: existingByAttempt.status === 'Enviado para atendimento',
          mode: existingByAttempt.whatsapp_mode || 'wa_link_fallback',
          messageText: existingByAttempt.whatsapp_message_text || '',
          waLinkUrl: serializeOrder(existingByAttempt).waLinkUrl,
          mediaId: existingByAttempt.whatsapp_media_id,
          messageId: existingByAttempt.whatsapp_message_id,
          errorMessage: null,
        },
      });
      return;
    }

    // Prevent double-finalizing an order already submitted
    if (
      order.status === 'Enviado para atendimento' ||
      order.status === 'Confirmado pela loja'
    ) {
      res.json({
        deduplicated: true,
        order: serializeOrder(order),
        whatsappDispatch: {
          sent: true,
          mode: order.whatsapp_mode || 'cloud_api',
          messageText: order.whatsapp_message_text || '',
          waLinkUrl: serializeOrder(order).waLinkUrl,
          mediaId: order.whatsapp_media_id,
          messageId: order.whatsapp_message_id,
          errorMessage: null,
        },
      });
      return;
    }

    const product = findServerProduct(order.product_id);
    if (!product) {
      res.status(400).json({ error: 'Produto do pedido inválido.' });
      return;
    }

    const sizeCandidate = (body.selectedSize ?? order.selected_size) as SizeCode | null;
    if (
      !sizeCandidate ||
      !ALLOWED_SIZES.includes(sizeCandidate) ||
      !product.sizeAvailability[sizeCandidate]
    ) {
      res.status(400).json({ error: 'Selecione um tamanho disponível antes de finalizar.' });
      return;
    }

    const lgpdConsent = Boolean(body.lgpdConsent || order.lgpd_consent);
    if (!lgpdConsent) {
      res.status(400).json({
        error: 'É necessário aceitar a política de privacidade (LGPD) antes de finalizar.',
      });
      return;
    }

    const qty = body.quantity ?? order.quantity;
    const hasCustom =
      body.hasCustomization !== undefined
        ? Boolean(body.hasCustomization)
        : Boolean(order.has_customization);
    const totals = calculateOrderTotals(product, qty, hasCustom);
    const nowIso = new Date().toISOString();
    const customerName =
      body.customerName !== undefined
        ? sanitizePlainText(body.customerName, 120)
        : order.customer_name;

    // Save preview PNG separately if provided (never modifies original stored file)
    let previewKey = order.preview_image_key;
    if (
      body.previewDataUrl &&
      typeof body.previewDataUrl === 'string' &&
      body.previewDataUrl.startsWith('data:image/png;base64,')
    ) {
      const b64 = body.previewDataUrl.slice('data:image/png;base64,'.length);
      const buf = Buffer.from(b64, 'base64');
      if (buf.length >= 16 && buf.length <= 5 * 1024 * 1024) {
        previewKey = savePreviewMockupPng({ orderId: order.id, buffer: buf });
      }
    }

    const printTransformJson = body.printTransform
      ? sanitizePrintTransform(body.printTransform)
      : order.print_transform_json;

    // Update order snapshot prior to dispatch with server-calculated totals
    db.prepare(
      `UPDATE orders
       SET idempotency_key = ?,
           customer_name = ?,
           selected_size = ?,
           quantity = ?,
           unit_price = ?,
           customization_fee = ?,
           shipping_fee = ?,
           total_amount = ?,
           has_customization = ?,
           print_confirmed = ?,
           preview_image_key = ?,
           print_transform_json = ?,
           lgpd_consent = 1,
           lgpd_consent_at = COALESCE(lgpd_consent_at, ?),
           updated_at = ?
       WHERE id = ?`
    ).run(
      attemptId,
      customerName,
      sizeCandidate,
      totals.quantity,
      totals.unitPrice,
      totals.customizationTotal,
      totals.shippingFee,
      totals.totalAmount,
      hasCustom ? 1 : 0,
      hasCustom ? 1 : 0,
      previewKey,
      printTransformJson,
      nowIso,
      nowIso,
      order.id
    );

    const updatedOrder = getOrderById(order.id)!;

    // Optional original file buffer if legacy record has one
    let originalBuffer: Buffer | null = null;
    let originalMime: string | null = null;
    let originalName: string | null = null;

    if (hasCustom && updatedOrder.original_file_id) {
      const fileRow = getFileById(updatedOrder.original_file_id);
      if (fileRow && !fileRow.deleted_at) {
        originalBuffer = readPrivateFileBuffer(fileRow.storage_key);
        originalMime = fileRow.mime_type;
        originalName = fileRow.original_filename;
      }
    }

    const dispatch = await dispatchOrderToWhatsApp({
      order: updatedOrder,
      originalFileBuffer: originalBuffer,
      originalMimeType: originalMime,
      originalFileName: originalName,
    });

    const nextStatus =
      dispatch.mode === 'cloud_api' && dispatch.sent
        ? 'Enviado para atendimento'
        : 'Aguardando finalização';

    db.prepare(
      `UPDATE orders
       SET status = ?,
           whatsapp_mode = ?,
           whatsapp_message_id = ?,
           whatsapp_media_id = ?,
           whatsapp_api_response = ?,
           whatsapp_message_text = ?,
           finalized_at = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      nextStatus,
      dispatch.mode,
      dispatch.messageId,
      dispatch.mediaId,
      dispatch.apiResponse ? JSON.stringify(dispatch.apiResponse) : null,
      dispatch.messageText,
      nowIso,
      nowIso,
      order.id
    );

    const finalOrder = getOrderById(order.id)!;
    const serializedFinalOrder = serializeOrder(finalOrder);

    // Once finalized, permanently remove everything tied to this order from storage and database
    if (finalOrder.original_file_id) {
      const fileRow = getFileById(finalOrder.original_file_id);
      if (fileRow && !fileRow.deleted_at) {
        await deleteStoredFile(fileRow.storage_key, fileRow.remote_path);
      }
      db.prepare('DELETE FROM uploaded_files WHERE order_id = ?').run(order.id);
    }
    if (finalOrder.preview_image_key) {
      await deleteStoredFile(finalOrder.preview_image_key, null);
    }
    db.prepare('DELETE FROM order_events WHERE order_id = ?').run(order.id);
    db.prepare('DELETE FROM orders WHERE id = ?').run(order.id);

    res.json({
      deduplicated: false,
      order: serializedFinalOrder,
      whatsappDispatch: dispatch,
    });
  });

  app.get('/api/files/:fileId/view', (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '').trim();
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;
    const expires = typeof req.query.expires === 'string' ? req.query.expires : undefined;

    if (!UUID_REGEX.test(fileId) || !verifySignedFileToken(fileId, token, expires)) {
      res.status(403).json({ error: 'Token de acesso inválido ou expirado.' });
      return;
    }

    const fileRow = getFileById(fileId);
    if (!fileRow || fileRow.deleted_at) {
      res.status(404).json({ error: 'Arquivo não encontrado ou excluído.' });
      return;
    }

    const buf = readPrivateFileBuffer(fileRow.storage_key);
    if (!buf) {
      res.status(404).json({ error: 'Conteúdo do arquivo indisponível.' });
      return;
    }

    res.setHeader('Content-Type', fileRow.mime_type);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${fileRow.original_filename}"`);
    res.send(buf);
  });

  app.get('/api/files/:fileId/download', (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '').trim();
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;
    const expires = typeof req.query.expires === 'string' ? req.query.expires : undefined;

    if (!UUID_REGEX.test(fileId) || !verifySignedFileToken(fileId, token, expires)) {
      res.status(403).json({ error: 'Link de download inválido ou expirado.' });
      return;
    }

    const fileRow = getFileById(fileId);
    if (!fileRow || fileRow.deleted_at) {
      res.status(404).json({ error: 'Arquivo não encontrado ou excluído.' });
      return;
    }

    const buf = readPrivateFileBuffer(fileRow.storage_key);
    if (!buf) {
      res.status(404).json({ error: 'Conteúdo do arquivo indisponível.' });
      return;
    }

    res.setHeader('Content-Type', fileRow.mime_type);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileRow.original_filename}"`
    );
    res.send(buf);
  });

  app.get('/api/orders/:orderId/preview-image', (req: Request, res: Response) => {
    const orderId = String(req.params.orderId || '').trim();
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;
    const expires = typeof req.query.expires === 'string' ? req.query.expires : undefined;

    if (!verifySignedFileToken(`preview:${orderId}`, token, expires)) {
      res.status(403).json({ error: 'Token de pré-visualização inválido.' });
      return;
    }

    const order = getOrderById(orderId);
    if (!order || !order.preview_image_key) {
      res.status(404).json({ error: 'Pré-visualização não encontrada.' });
      return;
    }

    const buf = readPrivateFileBuffer(order.preview_image_key);
    if (!buf) {
      res.status(404).json({ error: 'Pré-visualização indisponível.' });
      return;
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buf);
  });

  if (!IS_PROD) {
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
export function createHotContext() {
  return {
    accept() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function updateStyle(id, css) {
  let el = document.querySelector('style[data-vite-dev-id="' + CSS.escape(id) + '"]');
  if (!el) {
    el = document.createElement('style');
    el.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(el);
  }
  el.textContent = css;
}
export function removeStyle(id) {
  const el = document.querySelector('style[data-vite-dev-id="' + CSS.escape(id) + '"]');
  if (el) el.remove();
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
export default {};
`);
    });

    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ALVE'S STREET server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
