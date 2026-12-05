import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type OrderStatus =
  | 'Em personalização'
  | 'Aguardando finalização'
  | 'Enviado para atendimento'
  | 'Confirmado pela loja'
  | 'Cancelado';

export interface StoredFileRow {
  id: string;
  order_id: string;
  session_id: string;
  original_filename: string;
  mime_type: string;
  byte_size: number;
  sha256: string;
  storage_key: string;
  storage_provider: string;
  remote_path: string | null;
  retention_expires_at: string;
  deleted_at: string | null;
  created_at: string;
}

export interface OrderRow {
  id: string;
  session_id: string;
  idempotency_key: string | null;
  customer_name: string | null;
  product_id: string;
  product_slug: string;
  product_name: string;
  color_name: string;
  selected_size: string | null;
  quantity: number;
  unit_price: number;
  customization_fee: number;
  shipping_fee: number | null;
  total_amount: number;
  has_customization: number;
  print_confirmed: number;
  original_file_id: string | null;
  original_file_name: string | null;
  storage_path: string | null;
  preview_image_key: string | null;
  print_transform_json: string | null;
  lgpd_consent: number;
  lgpd_consent_at: string | null;
  status: OrderStatus;
  whatsapp_mode: string | null;
  whatsapp_message_id: string | null;
  whatsapp_media_id: string | null;
  whatsapp_api_response: string | null;
  whatsapp_message_text: string | null;
  created_at: string;
  updated_at: string;
  finalized_at: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'store.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS uploaded_files (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    storage_key TEXT NOT NULL,
    storage_provider TEXT NOT NULL,
    remote_path TEXT,
    retention_expires_at TEXT NOT NULL,
    deleted_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_uploaded_files_order
    ON uploaded_files (order_id);

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    idempotency_key TEXT UNIQUE,
    customer_name TEXT,
    product_id TEXT NOT NULL,
    product_slug TEXT NOT NULL,
    product_name TEXT NOT NULL,
    color_name TEXT NOT NULL,
    selected_size TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL,
    customization_fee REAL NOT NULL DEFAULT 0,
    shipping_fee REAL,
    total_amount REAL NOT NULL,
    has_customization INTEGER NOT NULL DEFAULT 0,
    print_confirmed INTEGER NOT NULL DEFAULT 0,
    original_file_id TEXT,
    original_file_name TEXT,
    storage_path TEXT,
    preview_image_key TEXT,
    print_transform_json TEXT,
    lgpd_consent INTEGER NOT NULL DEFAULT 0,
    lgpd_consent_at TEXT,
    status TEXT NOT NULL,
    whatsapp_mode TEXT,
    whatsapp_message_id TEXT,
    whatsapp_media_id TEXT,
    whatsapp_api_response TEXT,
    whatsapp_message_text TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    finalized_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_orders_session
    ON orders (session_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS order_events (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    status TEXT NOT NULL,
    details_json TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_order_events_order
    ON order_events (order_id, created_at DESC);
`);

export function getOrderById(orderId: string): OrderRow | null {
  const row = db
    .prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
    .get(orderId) as OrderRow | undefined;
  return row ?? null;
}

export function getOrderByIdempotencyKey(key: string): OrderRow | null {
  const row = db
    .prepare('SELECT * FROM orders WHERE idempotency_key = ? LIMIT 1')
    .get(key) as OrderRow | undefined;
  return row ?? null;
}

export function getActiveDraftForSession(sessionId: string): OrderRow | null {
  const row = db
    .prepare(
      `SELECT * FROM orders
       WHERE session_id = ? AND status = 'Em personalização'
       ORDER BY updated_at DESC
       LIMIT 1`
    )
    .get(sessionId) as OrderRow | undefined;
  return row ?? null;
}

export function listSessionOrders(sessionId: string): OrderRow[] {
  return db
    .prepare(
      `SELECT * FROM orders
       WHERE session_id = ? AND status != 'Cancelado'
       ORDER BY updated_at DESC
       LIMIT 20`
    )
    .all(sessionId) as unknown as OrderRow[];
}

export function getFileById(fileId: string): StoredFileRow | null {
  const row = db
    .prepare('SELECT * FROM uploaded_files WHERE id = ? LIMIT 1')
    .get(fileId) as StoredFileRow | undefined;
  return row ?? null;
}

export function logOrderEvent(
  eventId: string,
  orderId: string,
  eventType: string,
  status: string,
  details?: Record<string, unknown>
): void {
  db.prepare(
    `INSERT INTO order_events (id, order_id, event_type, status, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    eventId,
    orderId,
    eventType,
    status,
    details ? JSON.stringify(details) : null,
    new Date().toISOString()
  );
}
