// JSON file on the data volume. Same pattern as alerts.log and history: no new database process.
import { createHash, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { paidStorePath, type AlertType } from './config.js';

export interface PaidUser { id: string; email: string; createdAt: string; stripeCustomerId: string | null }
export interface MagicLink { hash: string; email: string; expiresAt: string }
export interface Session { id: string; userId: string; expiresAt: string }
export interface ApiKeyRow { id: string; userId: string; hash: string; prefix: string; createdAt: string; revokedAt: string | null; uses: number }
export interface SubscriptionRow { userId: string; plan: 'alerts' | 'api'; status: string; subscriptionId: string | null; customerId: string | null }
export interface AlertSub { id: string; userId: string; target: string; types: AlertType[]; webhookUrl: string | null }
export interface PaidDb {
  cookieSecret: string;
  users: PaidUser[];
  magic: MagicLink[];
  sessions: Session[];
  keys: ApiKeyRow[];
  subs: SubscriptionRow[];
  alerts: AlertSub[];
  /** userId|type|target|marker already emailed, so a date is not sent twice. */
  sent: string[];
  /** Last seen loan status word, from the vault snapshot the reader already stored. */
  vaultStatus: Record<string, string>;
}

function sessionSecret(stored?: string): string {
  const fromEnv = process.env.PAID_SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (stored) return stored;
  return randomBytes(32).toString('hex');
}

function empty(): PaidDb {
  return { cookieSecret: sessionSecret(), users: [], magic: [], sessions: [], keys: [], subs: [], alerts: [], sent: [], vaultStatus: {} };
}

export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function openStore(file = paidStorePath()): PaidStore {
  return new PaidStore(file);
}

export class PaidStore {
  constructor(readonly file: string) {}

  load(): PaidDb {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8')) as PaidDb;
      const base = empty();
      return { ...base, ...raw, cookieSecret: sessionSecret(raw.cookieSecret) };
    } catch {
      return empty();
    }
  }

  save(db: PaidDb): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, this.file);
  }

  update(fn: (db: PaidDb) => void): PaidDb {
    const db = this.load();
    fn(db);
    this.save(db);
    return db;
  }
}

export function signSession(id: string, secret: string): string {
  const mac = createHmac('sha256', secret).update(id).digest('hex');
  return `${id}.${mac}`;
}

export function readSessionId(cookie: string | undefined, secret: string): string | null {
  if (!cookie) return null;
  const m = /(?:^|;\s*)paid_session=([^;]+)/.exec(cookie);
  if (!m) return null;
  const raw = decodeURIComponent(m[1]);
  const dot = raw.lastIndexOf('.');
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  const expect = createHmac('sha256', secret).update(id).digest('hex');
  const a = Buffer.from(mac);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return id;
}

export function newId(prefix: string): string {
  return prefix + randomBytes(9).toString('hex');
}

export function newSecret(): string {
  return randomBytes(32).toString('base64url');
}
