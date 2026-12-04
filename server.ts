import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import nodemailer from 'nodemailer';
import type { SendMailOptions } from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliPort(): number | null {
  for (let i = 0; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--port' && process.argv[i + 1]) {
      const cliPort = Number(process.argv[i + 1]);
      if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
    } else if (arg.startsWith('--port=')) {
      const cliPort = Number(arg.slice('--port='.length));
      if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
    }
  }
  return null;
}

const DEFAULT_APP_PORT = Number(process.env.DEFAULT_APP_PORT || 3000);
const CLI_PORT = getCliPort();
const OWNER_EMAIL =
  process.env.BOOKING_OWNER_EMAIL?.trim() || 'lumineretwinkleevents@gmail.com';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_DATA_DIR = path.resolve(__dirname, 'data');
const DATA_DIR = IS_VERCEL
  ? path.resolve('/tmp', 'lumiere-twinkle-data')
  : BUNDLED_DATA_DIR;
const AUTH_FILE = resolveDataPath('owner-auth.json');
const AVAILABILITY_FILE = resolveDataPath('availability.json');
const PHOTOS_FILE = resolveDataPath('photos.json');
const BOOKINGS_FILE = resolveDataPath('bookings.json');
const REVIEWS_FILE = resolveDataPath('reviews.json');

type DayAvailabilityStatus = 'available' | 'limited' | 'booked';

interface StoredEventPhoto {
  id: string;
  title: string;
  category: string;
  dateLabel: string;
  caption: string;
  src: string;
  isCustom: boolean;
  createdAt: number;
}

interface PhotoStoreData {
  customPhotos: StoredEventPhoto[];
  hiddenDefaultIds: string[];
}

interface BookingPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  occasion: string;
  eventLocation?: string;
  guestCount?: string;
  preferredDate: string;
  preferredDateKey?: string;
  timeWindow: string;
  notes: string;
  source: string;
}

interface StoredBookingRecord extends BookingPayload {
  id: string;
  createdAt: number;
  status: 'new' | 'contacted';
  emailedDirectly: boolean;
}

interface StoredOwnerAuth {
  salt: string;
  hash: string;
}

interface StoredReviewRecord {
  id: string;
  author: string;
  occasion?: string;
  rating: number;
  quote: string;
  dateLabel: string;
  createdAt: number;
  isCustom: boolean;
}

function resolveDataPath(filename: string): string {
  const target = path.resolve(DATA_DIR, filename);
  if (!target.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return target;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw) as T;
    }
    if (IS_VERCEL) {
      const filename = path.basename(filePath);
      const bundledPath = path.resolve(BUNDLED_DATA_DIR, filename);
      if (
        bundledPath.startsWith(BUNDLED_DATA_DIR + path.sep) &&
        fs.existsSync(bundledPath)
      ) {
        const raw = fs.readFileSync(bundledPath, 'utf8');
        return JSON.parse(raw) as T;
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getEnvPasscode(): string {
  return process.env.OWNER_PASSCODE?.trim() || '';
}

function getStoredOwnerAuth(): StoredOwnerAuth | null {
  const auth = readJsonFile<StoredOwnerAuth | null>(AUTH_FILE, null);
  if (auth && typeof auth.salt === 'string' && typeof auth.hash === 'string') {
    return auth;
  }
  return null;
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function issueOwnerToken(): string {
  const expiresAt = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', exp: expiresAt }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOwnerToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { role?: string; exp?: number };
    return (
      decoded.role === 'owner' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || !verifyOwnerToken(token)) {
    res.status(401).json({ ok: false, error: 'Owner authorization required.' });
    return;
  }
  next();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function cleanMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function extractBookingDateKey(
  preferredDate?: string,
  preferredDateKey?: string,
): string | null {
  if (preferredDateKey && /^\d{4}-\d{2}-\d{2}$/.test(preferredDateKey.trim())) {
    return preferredDateKey.trim();
  }
  const raw = (preferredDate || '').trim();
  if (!raw || /^flexible$/i.test(raw)) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isSafePhotoSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  if (src.length > 4_800_000) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) {
    return true;
  }
  if (/^\/(src\/assets|assets)\/[a-zA-Z0-9._/-]+$/.test(src)) {
    return true;
  }
  return false;
}

const ALLOWED_CATEGORIES = new Set([
  'Milestone Birthdays',
  'Kids Wonderland',
  'Twilight Soirées',
  'Custom Cakes & Florals',
]);

function readPhotoStore(): PhotoStoreData {
  const data = readJsonFile<Partial<PhotoStoreData>>(PHOTOS_FILE, {});
  return {
    customPhotos: Array.isArray(data.customPhotos) ? data.customPhotos : [],
    hiddenDefaultIds: Array.isArray(data.hiddenDefaultIds)
      ? data.hiddenDefaultIds
      : [],
  };
}

function stripQuotes(val: string | undefined): string {
  const trimmed = (val || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getSmtpConfig() {
  let host = stripQuotes(process.env.SMTP_HOST);
  if (host.includes('://')) {
    host = host.replace(/^[a-z]+:\/\//i, '').split('/')[0].split(':')[0];
  }
  if (!host || host.includes('@') || !host.includes('.')) {
    host = 'smtp.gmail.com';
  }
  const rawPort = Number(stripQuotes(process.env.SMTP_PORT) || 465);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const user = stripQuotes(process.env.SMTP_USER);
  const pass = stripQuotes(process.env.SMTP_PASS).replace(/\s+/g, '');
  return { host, port, user, pass };
}

function isSmtpConfigured(): boolean {
  const cfg = getSmtpConfig();
  return Boolean(cfg.user && cfg.pass);
}

function buildSmtpAttempts() {
  const { host, port, user, pass } = getSmtpConfig();
  const baseAuth = { user, pass };
  const attempts = [
    {
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      family: 4 as const,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      tls: { servername: host },
      auth: baseAuth,
    },
  ];
  if (host === 'smtp.gmail.com' && port !== 587) {
    attempts.push({
      host,
      port: 587,
      secure: false,
      requireTLS: true,
      family: 4 as const,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      tls: { servername: host },
      auth: baseAuth,
    });
  }
  return attempts;
}

function isSmtpAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; responseCode?: number };
  return e.responseCode === 534 || e.responseCode === 535 || e.code === 'EAUTH';
}

function formatSafeSmtpError(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Unable to reach mail server.';
  const e = err as { code?: string; responseCode?: number; message?: string };
  if (e.responseCode === 534) {
    return 'Gmail requires a 16-letter App Password (regular Gmail passwords are blocked with 534-5.7.9). Turn on 2-Step Verification and create an App Password in Google Account -> Security -> App passwords, then update SMTP_PASS in Settings -> Secrets.';
  }
  if (e.responseCode === 535 || e.code === 'EAUTH') {
    const cfg = getSmtpConfig();
    if (!cfg.user.includes('@')) {
      return 'Gmail login failed: SMTP_USER must be your full email address (e.g. lumineretwinkleevents@gmail.com).';
    }
    if (cfg.host === 'smtp.gmail.com' && cfg.pass.length !== 16) {
      return `Gmail login failed: SMTP_PASS is ${cfg.pass.length} characters. Gmail blocks regular passwords — please use a 16-letter App Password in Settings -> Secrets.`;
    }
    if (cfg.user.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
      return 'Gmail login failed: verify that SMTP_USER is the exact Gmail address for the 16-letter App Password in Settings -> Secrets.';
    }
    return 'Gmail rejected the 16-letter App Password. Please create a fresh App Password in Google Account -> Security -> 2-Step Verification -> App passwords and update SMTP_PASS in Settings -> Secrets.';
  }
  if (e.code === 'ETIMEDOUT' || e.code === 'ECONNREFUSED' || e.code === 'ENOTFOUND' || e.code === 'EDNS') {
    return `Mail server connection issue (${e.code}).`;
  }
  return e.code ? `Mail delivery error (${e.code}).` : 'Unable to deliver email directly.';
}

async function verifySmtpConnection(): Promise<{
  ready: boolean;
  host: string;
  port: number;
  error?: string;
  rawCode?: string;
}> {
  const cfg = getSmtpConfig();
  if (!isSmtpConfigured()) {
    return { ready: false, host: cfg.host, port: cfg.port, error: 'SMTP credentials not set.' };
  }
  const attempts = buildSmtpAttempts();
  let lastError: unknown = null;
  for (const opts of attempts) {
    const transporter = nodemailer.createTransport(opts);
    try {
      await transporter.verify();
      return { ready: true, host: opts.host, port: opts.port };
    } catch (err) {
      lastError = err;
      if (isSmtpAuthError(err)) break;
    }
  }
  const e = lastError as { code?: string; message?: string } | null;
  return {
    ready: false,
    host: cfg.host,
    port: cfg.port,
    error: formatSafeSmtpError(lastError),
    rawCode: e?.code || e?.message?.slice(0, 120),
  };
}

async function sendSmtpEmail(mailOptions: SendMailOptions): Promise<void> {
  const attempts = buildSmtpAttempts();
  let lastError: unknown = null;
  for (const opts of attempts) {
    const transporter = nodemailer.createTransport(opts);
    try {
      await transporter.sendMail(mailOptions);
      return;
    } catch (err) {
      lastError = err;
      if (isSmtpAuthError(err)) break;
    }
  }
  throw lastError;
}

function readBookings(): StoredBookingRecord[] {
  const rows = readJsonFile<StoredBookingRecord[]>(BOOKINGS_FILE, []);
  return Array.isArray(rows) ? rows : [];
}

function writeBookings(records: StoredBookingRecord[]): void {
  writeJsonFile(BOOKINGS_FILE, records.slice(0, 500));
}

// Simple in-memory login attempt tracking
let failedAttempts = 0;
let lockoutUntil = 0;

export function createApiApp(options?: { serveStaticFallback?: boolean }) {
  const app = express();
  const smallJsonParser = express.json({ limit: '64kb' });
  const largeJsonParser = express.json({ limit: '25mb' });

  app.get(['/api/health', '/healthz', '/health'], async (req, res) => {
    const configured = isSmtpConfigured();
    if (req.query.verify === '1') {
      const check = await verifySmtpConnection();
      res.json({
        ok: true,
        emailConfigured: configured,
        smtpReady: check.ready,
        ...(check.error ? { smtpError: check.error } : {}),
      });
      return;
    }
    res.json({
      ok: true,
      emailConfigured: configured,
    });
  });

  // Owner Auth Status
  app.get('/api/owner/status', (_req, res) => {
    const envConfigured = Boolean(getEnvPasscode());
    const claimed = Boolean(getStoredOwnerAuth());
    res.json({
      ok: true,
      configured: envConfigured,
      claimed,
    });
  });

  // First-run owner passcode claim (only allowed when env passcode is unset and no hash exists yet)
  app.post('/api/owner/claim', smallJsonParser, (req, res) => {
    if (getEnvPasscode() || getStoredOwnerAuth()) {
      res.status(409).json({
        ok: false,
        error: 'Owner passcode has already been set.',
      });
      return;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Please choose a passcode of at least 6 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    writeJsonFile(AUTH_FILE, { salt, hash });

    const token = issueOwnerToken();
    res.json({ ok: true, token });
  });

  // Owner sign-in
  app.post('/api/owner/login', smallJsonParser, (req, res) => {
    if (Date.now() < lockoutUntil) {
      res.status(429).json({
        ok: false,
        error: 'Too many failed attempts. Please wait a minute and try again.',
      });
      return;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ ok: false, error: 'Please enter your passcode.' });
      return;
    }

    const envPasscode = getEnvPasscode();
    let valid = false;

    if (envPasscode) {
      valid = safeEqualStrings(passcode, envPasscode);
    } else {
      const stored = getStoredOwnerAuth();
      if (!stored) {
        res.status(400).json({
          ok: false,
          error: 'No owner passcode has been set yet.',
        });
        return;
      }
      const attemptHash = hashPasscode(passcode, stored.salt);
      valid = safeEqualStrings(attemptHash, stored.hash);
    }

    if (!valid) {
      failedAttempts++;
      if (failedAttempts >= 5) {
        lockoutUntil = Date.now() + 60_000;
        failedAttempts = 0;
      }
      res.status(401).json({ ok: false, error: 'Incorrect owner passcode.' });
      return;
    }

    failedAttempts = 0;
    const token = issueOwnerToken();
    res.json({ ok: true, token });
  });

  // Owner password change (verifies current password before writing new salted scrypt hash)
  app.post('/api/owner/change-passcode', smallJsonParser, (req, res) => {
    if (Date.now() < lockoutUntil) {
      res.status(429).json({
        ok: false,
        error: 'Too many failed attempts. Please wait a minute and try again.',
      });
      return;
    }

    if (getEnvPasscode()) {
      res.status(409).json({
        ok: false,
        error:
          'Owner password is set via the OWNER_PASSCODE environment secret. Update OWNER_PASSCODE in Settings -> Secrets to change it.',
      });
      return;
    }

    const stored = getStoredOwnerAuth();
    if (!stored) {
      res.status(400).json({
        ok: false,
        error: 'No owner password has been set yet.',
      });
      return;
    }

    const currentPasscode =
      typeof req.body?.currentPasscode === 'string'
        ? req.body.currentPasscode.trim()
        : '';
    const newPasscode =
      typeof req.body?.newPasscode === 'string'
        ? req.body.newPasscode.trim()
        : '';

    if (!currentPasscode) {
      res
        .status(400)
        .json({ ok: false, error: 'Please enter your current owner password.' });
      return;
    }

    if (newPasscode.length < 6 || newPasscode.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'New password must be between 6 and 128 characters.',
      });
      return;
    }

    const attemptHash = hashPasscode(currentPasscode, stored.salt);
    if (!safeEqualStrings(attemptHash, stored.hash)) {
      failedAttempts++;
      if (failedAttempts >= 5) {
        lockoutUntil = Date.now() + 60_000;
        failedAttempts = 0;
      }
      res
        .status(401)
        .json({ ok: false, error: 'Incorrect current owner password.' });
      return;
    }

    failedAttempts = 0;
    const newSalt = crypto.randomBytes(16).toString('hex');
    const newHash = hashPasscode(newPasscode, newSalt);
    writeJsonFile(AUTH_FILE, { salt: newSalt, hash: newHash });

    const token = issueOwnerToken();
    res.json({ ok: true, token });
  });

  // Public read-only calendar availability overrides
  app.get('/api/availability', (_req, res) => {
    const overrides = readJsonFile<Record<string, DayAvailabilityStatus>>(
      AVAILABILITY_FILE,
      {},
    );
    res.json({ ok: true, overrides });
  });

  // Owner-only calendar date status update
  app.put('/api/availability', requireOwnerAuth, smallJsonParser, (req, res) => {
    const dateKey =
      typeof req.body?.dateKey === 'string' ? req.body.dateKey.trim() : '';
    const status = req.body?.status as DayAvailabilityStatus;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      res.status(400).json({ ok: false, error: 'Invalid date format.' });
      return;
    }
    if (status !== 'available' && status !== 'limited' && status !== 'booked') {
      res.status(400).json({ ok: false, error: 'Invalid availability status.' });
      return;
    }

    const overrides = readJsonFile<Record<string, DayAvailabilityStatus>>(
      AVAILABILITY_FILE,
      {},
    );
    overrides[dateKey] = status;
    writeJsonFile(AVAILABILITY_FILE, overrides);
    res.json({ ok: true, overrides });
  });

  // Public read-only event photos & hidden defaults
  app.get('/api/photos', (_req, res) => {
    const store = readPhotoStore();
    res.json({
      ok: true,
      customPhotos: store.customPhotos,
      hiddenDefaultIds: store.hiddenDefaultIds,
    });
  });

  // Owner-only: Add one or more event photos
  app.post('/api/photos', requireOwnerAuth, largeJsonParser, (req, res) => {
    const rawList = Array.isArray(req.body?.photos) ? req.body.photos : [];
    if (rawList.length === 0 || rawList.length > 10) {
      res.status(400).json({
        ok: false,
        error: 'Please provide between 1 and 10 valid photos.',
      });
      return;
    }

    const added: StoredEventPhoto[] = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i] as Record<string, unknown>;
      if (!isSafePhotoSrc(item?.src)) {
        res.status(400).json({
          ok: false,
          error: 'Only JPG, PNG, or WebP images under 3 MB are supported.',
        });
        return;
      }
      const category = cleanText(item.category, 60);
      added.push({
        id: `photo-${Date.now()}-${i}-${crypto.randomBytes(3).toString('hex')}`,
        title: cleanText(item.title, 120) || 'Lumière Twinkle Celebration',
        category: ALLOWED_CATEGORIES.has(category)
          ? category
          : 'Milestone Birthdays',
        dateLabel: cleanText(item.dateLabel, 40) || '2026',
        caption:
          cleanMultiline(item.caption, 400) ||
          'Styled by Lumière Twinkle Events.',
        src: item.src,
        isCustom: true,
        createdAt: Date.now() + i,
      });
    }

    const store = readPhotoStore();
    store.customPhotos = [...added, ...store.customPhotos];
    writeJsonFile(PHOTOS_FILE, store);
    res.json({ ok: true, ...store });
  });

  // Owner-only: Replace/update an existing photo (custom or default)
  app.put('/api/photos/:id', requireOwnerAuth, largeJsonParser, (req, res) => {
    const targetId = cleanText(req.params.id, 100);
    const body = req.body as Record<string, unknown> | undefined;
    if (!targetId || !body) {
      res.status(400).json({ ok: false, error: 'Invalid photo update.' });
      return;
    }

    const store = readPhotoStore();
    const existingIdx = store.customPhotos.findIndex((p) => p.id === targetId);
    const category = cleanText(body.category, 60);

    if (existingIdx >= 0) {
      const existing = store.customPhotos[existingIdx];
      const nextSrc = body.src ? body.src : existing.src;
      if (!isSafePhotoSrc(nextSrc)) {
        res.status(400).json({ ok: false, error: 'Invalid image file.' });
        return;
      }
      store.customPhotos[existingIdx] = {
        ...existing,
        title: cleanText(body.title, 120) || existing.title,
        category: ALLOWED_CATEGORIES.has(category)
          ? category
          : existing.category,
        dateLabel: cleanText(body.dateLabel, 40) || existing.dateLabel,
        caption: cleanMultiline(body.caption, 400) || existing.caption,
        src: nextSrc,
      };
    } else {
      // Replacing a default sample photo: hide the default ID & insert replacement
      if (!isSafePhotoSrc(body.src)) {
        res.status(400).json({ ok: false, error: 'Invalid image file.' });
        return;
      }
      if (!store.hiddenDefaultIds.includes(targetId)) {
        store.hiddenDefaultIds.push(targetId);
      }
      store.customPhotos.unshift({
        id: `photo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        title: cleanText(body.title, 120) || 'Lumière Twinkle Celebration',
        category: ALLOWED_CATEGORIES.has(category)
          ? category
          : 'Milestone Birthdays',
        dateLabel: cleanText(body.dateLabel, 40) || '2026',
        caption:
          cleanMultiline(body.caption, 400) ||
          'Styled by Lumière Twinkle Events.',
        src: body.src,
        isCustom: true,
        createdAt: Date.now(),
      });
    }

    writeJsonFile(PHOTOS_FILE, store);
    res.json({ ok: true, ...store });
  });

  // Owner-only: Delete a custom photo or hide a default sample photo
  app.delete('/api/photos/:id', requireOwnerAuth, (req, res) => {
    const targetId = cleanText(req.params.id, 100);
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Missing photo id.' });
      return;
    }

    const store = readPhotoStore();
    const beforeLen = store.customPhotos.length;
    store.customPhotos = store.customPhotos.filter((p) => p.id !== targetId);
    if (
      store.customPhotos.length === beforeLen &&
      !store.hiddenDefaultIds.includes(targetId)
    ) {
      store.hiddenDefaultIds.push(targetId);
    }

    writeJsonFile(PHOTOS_FILE, store);
    res.json({ ok: true, ...store });
  });

  // Owner-only: Restore hidden sample photos
  app.post('/api/photos/restore-defaults', requireOwnerAuth, (_req, res) => {
    const store = readPhotoStore();
    store.hiddenDefaultIds = [];
    writeJsonFile(PHOTOS_FILE, store);
    res.json({ ok: true, ...store });
  });

  // Customer booking submission (Email to owner)
  app.post('/api/bookings', smallJsonParser, async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid booking request.' });
      return;
    }

    const rawDateKey = cleanText(body.preferredDateKey, 16);
    const preferredDateKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDateKey)
      ? rawDateKey
      : undefined;

    const payload: BookingPayload = {
      customerName: cleanText(body.customerName, 120),
      customerEmail: cleanText(body.customerEmail, 160),
      customerPhone: cleanText(body.customerPhone, 40),
      occasion: cleanText(body.occasion, 120),
      eventLocation: cleanText(body.eventLocation, 160),
      guestCount: cleanText(body.guestCount, 20),
      preferredDate: cleanText(body.preferredDate, 80),
      ...(preferredDateKey ? { preferredDateKey } : {}),
      timeWindow: cleanText(body.timeWindow, 80),
      notes: cleanMultiline(body.notes, 1000),
      source: cleanText(body.source, 60) || 'Website Booking Form',
    };

    if (!payload.customerName) {
      res.status(400).json({ ok: false, error: 'Please enter your name.' });
      return;
    }

    if (!isValidEmail(payload.customerEmail)) {
      res
        .status(400)
        .json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    if (!payload.occasion) {
      res
        .status(400)
        .json({ ok: false, error: 'Please select a celebration style.' });
      return;
    }

    const subject = `Event Booking: ${payload.occasion} on ${payload.preferredDate || 'Requested Date'} - ${payload.customerName}`;
    const plainLines = [
      'Hello Lumiere Twinkle Events,',
      '',
      'A customer submitted a celebration booking request:',
      `Client Name: ${payload.customerName}`,
      `Client Email: ${payload.customerEmail}`,
      `Phone / WhatsApp: ${payload.customerPhone || 'Not provided'}`,
      `Celebration Style: ${payload.occasion}`,
      `Preferred Date: ${payload.preferredDate || 'Flexible'}`,
      `Time Window: ${payload.timeWindow || 'Flexible'}`,
      `Location: ${payload.eventLocation || payload.guestCount || 'Not specified'}`,
      `Submitted From: ${payload.source}`,
      '',
      'Notes:',
      payload.notes || 'None provided.',
    ];
    const plainText = plainLines.join('\n');
    const mailtoBody = plainLines.join('\r\n');

    const mailtoUrl = `mailto:${OWNER_EMAIL.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    const bookingId = `bkg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const bookingRecord: StoredBookingRecord = {
      ...payload,
      id: bookingId,
      createdAt: Date.now(),
      status: 'new',
      emailedDirectly: false,
    };

    const existingBookings = readBookings();
    writeBookings([bookingRecord, ...existingBookings]);

    if (!isSmtpConfigured()) {
      res.json({
        ok: true,
        savedToInbox: true,
        emailedDirectly: false,
        ownerEmail: OWNER_EMAIL,
        mailtoUrl,
      });
      return;
    }

    try {
      const { user: smtpUser } = getSmtpConfig();
      const fromAddress = smtpUser.includes('@') ? smtpUser : OWNER_EMAIL;

      const htmlBody = `<!doctype html>
<html>
  <body style="margin: 0; padding: 16px; font-family: Arial, sans-serif; color: #1a1624; line-height: 1.6;">
    <div style="max-width: 600px;">
      <h2 style="margin: 0 0 4px; color: #14121c;">Event Booking Request — Lumiere Twinkle Events</h2>
      <p style="margin: 0 0 16px; color: #665e73; font-size: 13px;">Submitted from ${escapeHtml(payload.source)}</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Client Name</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.customerName)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Client Email</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.customerEmail)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Phone / WhatsApp</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.customerPhone || 'Not provided')}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Celebration Style</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.occasion)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Preferred Date</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.preferredDate || 'Flexible')}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Time Window</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.timeWindow || 'Flexible')}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee; font-weight: bold;">Location</td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(payload.eventLocation || payload.guestCount || 'Not specified')}</td></tr>
      </table>
      <p style="font-size: 14px; font-weight: bold; margin-bottom: 6px;">Notes</p>
      <p style="font-size: 14px; background: #faf7f2; padding: 12px; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(payload.notes || 'None provided.')}</p>
    </div>
  </body>
</html>`;

      await sendSmtpEmail({
        from: `"Lumiere Twinkle Events" <${fromAddress}>`,
        to: OWNER_EMAIL,
        replyTo: payload.customerEmail,
        subject,
        text: plainText,
        html: htmlBody,
      });

      const refreshed = readBookings().map((b) =>
        b.id === bookingId ? { ...b, emailedDirectly: true } : b,
      );
      writeBookings(refreshed);

      res.json({
        ok: true,
        savedToInbox: true,
        emailedDirectly: true,
        ownerEmail: OWNER_EMAIL,
        mailtoUrl,
      });
    } catch (err) {
      const safeError = formatSafeSmtpError(err);
      res.json({
        ok: true,
        savedToInbox: true,
        emailedDirectly: false,
        ownerEmail: OWNER_EMAIL,
        mailtoUrl,
        emailError: safeError,
      });
    }
  });

  // Owner-only: View saved customer booking messages
  app.get('/api/bookings', requireOwnerAuth, async (_req, res) => {
    const bookings = readBookings();
    const smtpCheck = await verifySmtpConnection();
    res.json({
      ok: true,
      emailConfigured: smtpCheck.ready,
      ...(smtpCheck.error ? { smtpError: smtpCheck.error } : {}),
      ownerEmail: OWNER_EMAIL,
      bookings,
    });
  });

  // Owner-only: Update booking status (new / contacted)
  app.patch('/api/bookings/:id', requireOwnerAuth, smallJsonParser, (req, res) => {
    const targetId = cleanText(req.params.id, 80);
    const status = req.body?.status;
    if (!targetId || (status !== 'new' && status !== 'contacted')) {
      res.status(400).json({ ok: false, error: 'Invalid booking status update.' });
      return;
    }

    const bookings = readBookings();
    let found = false;
    const updated = bookings.map((b) => {
      if (b.id === targetId) {
        found = true;
        return { ...b, status };
      }
      return b;
    });

    if (!found) {
      res.status(404).json({ ok: false, error: 'Booking not found.' });
      return;
    }

    writeBookings(updated);
    res.json({ ok: true, bookings: updated });
  });

  // Owner-only: Delete all booking messages for a specific booked date
  app.delete('/api/bookings/date/:dateKey', requireOwnerAuth, (req, res) => {
    const dateKey = cleanText(req.params.dateKey, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      res.status(400).json({ ok: false, error: 'Invalid date format.' });
      return;
    }

    const bookings = readBookings();
    const updated = bookings.filter(
      (b) => extractBookingDateKey(b.preferredDate, b.preferredDateKey) !== dateKey,
    );
    writeBookings(updated);
    res.json({ ok: true, bookings: updated });
  });

  // Owner-only: Delete a booking message from inbox
  app.delete('/api/bookings/:id', requireOwnerAuth, (req, res) => {
    const targetId = cleanText(req.params.id, 80);
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Missing booking id.' });
      return;
    }

    const bookings = readBookings();
    const updated = bookings.filter((b) => b.id !== targetId);
    writeBookings(updated);
    res.json({ ok: true, bookings: updated });
  });

  const readReviews = (): StoredReviewRecord[] => {
    const rows = readJsonFile<StoredReviewRecord[]>(REVIEWS_FILE, []);
    return Array.isArray(rows) ? rows : [];
  };

  const writeReviews = (records: StoredReviewRecord[]): void => {
    writeJsonFile(REVIEWS_FILE, records.slice(0, 200));
  };

  // Public: Read customer-submitted 5-star reviews
  app.get('/api/reviews', (_req, res) => {
    res.json({ ok: true, reviews: readReviews() });
  });

  // Public: Submit a new review with 1-5 star rating
  app.post('/api/reviews', smallJsonParser, (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid review payload.' });
      return;
    }

    const author = cleanText(body.author, 80);
    const occasion = cleanText(body.occasion, 80);
    const quote = cleanMultiline(body.quote, 600);
    const rawRating = Number(body.rating);
    const rating =
      Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5
        ? rawRating
        : 5;

    if (!author) {
      res.status(400).json({ ok: false, error: 'Please enter your name.' });
      return;
    }
    if (quote.length < 5) {
      res.status(400).json({
        ok: false,
        error: 'Please write a short review (at least 5 characters).',
      });
      return;
    }

    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

    const record: StoredReviewRecord = {
      id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      author,
      ...(occasion ? { occasion } : {}),
      rating,
      quote,
      dateLabel,
      createdAt: Date.now(),
      isCustom: true,
    };

    const updated = [record, ...readReviews()];
    writeReviews(updated);
    res.json({ ok: true, review: record, reviews: updated });
  });

  // Owner-only: Delete a customer review
  app.delete('/api/reviews/:id', requireOwnerAuth, (req, res) => {
    const targetId = cleanText(req.params.id, 80);
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Missing review id.' });
      return;
    }
    const updated = readReviews().filter((r) => r.id !== targetId);
    writeReviews(updated);
    res.json({ ok: true, reviews: updated });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (!err || typeof err !== 'object') {
      next();
      return;
    }
    const errObj = err as { type?: string; status?: number; name?: string };
    if (
      errObj.type === 'entity.too.large' ||
      errObj.status === 413 ||
      errObj.name === 'PayloadTooLargeError'
    ) {
      res.status(413).json({
        ok: false,
        error:
          'Uploaded photos are too large for one batch. Please upload fewer photos at a time or smaller image files.',
      });
      return;
    }
    if (errObj.type === 'entity.parse.failed' || errObj.status === 400) {
      res.status(400).json({ ok: false, error: 'Invalid JSON request payload.' });
      return;
    }
    next(err);
  });

  if (options?.serveStaticFallback) {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API endpoint not found.' });
        return;
      }
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  return app;
}

async function startServer() {
  const app = createApiApp();

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndexHtml);
  const isRunningUnderTsx =
    process.execArgv.some((a) => a.includes('tsx')) ||
    process.argv.some((a) => a.includes('tsx'));
  const isDevMode =
    process.env.NODE_ENV !== 'production' &&
    (process.env.npm_lifecycle_event === 'dev' ||
      isRunningUnderTsx ||
      (!hasBuiltDist && process.env.npm_lifecycle_event !== 'start'));

  if (isDevMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API endpoint not found.' });
        return;
      }
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const fallbackAppPort =
    Number.isFinite(DEFAULT_APP_PORT) && DEFAULT_APP_PORT > 0
      ? DEFAULT_APP_PORT
      : 3000;
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const hasNginxProxy = Number.isFinite(nginxPort) && nginxPort > 0;

  // In nginx-proxied Cloud Run setups (NGINX_PORT is set), nginx owns NGINX_PORT (e.g. 8080)
  // and proxies to DEFAULT_APP_PORT (3000). In direct Cloud Run setups (no NGINX_PORT),
  // bind process.env.PORT (e.g. 8080) directly as the primary port.
  const primaryPort =
    CLI_PORT ??
    (!hasNginxProxy && Number.isFinite(envPort) && envPort > 0
      ? envPort
      : fallbackAppPort);

  const servers: http.Server[] = [];

  const listenOnPort = (
    srv: http.Server,
    port: number,
  ): Promise<'ok' | 'in-use'> =>
    new Promise((resolve, reject) => {
      const onError = (err: Error & { code?: string }) => {
        srv.off('listening', onListening);
        if (err.code === 'EADDRINUSE') {
          resolve('in-use');
          return;
        }
        reject(err);
      };
      const onListening = () => {
        srv.off('error', onError);
        resolve('ok');
      };
      srv.once('error', onError);
      srv.once('listening', onListening);
      srv.listen(port, '0.0.0.0');
    });

  const primaryServer = http.createServer(app);
  let boundPrimaryPort = primaryPort;
  const primaryResult = await listenOnPort(primaryServer, primaryPort);

  if (primaryResult === 'in-use') {
    const alternatePort =
      Number.isFinite(envPort) &&
      envPort > 0 &&
      envPort !== primaryPort &&
      (!hasNginxProxy || envPort !== nginxPort)
        ? envPort
        : fallbackAppPort !== primaryPort
          ? fallbackAppPort
          : null;

    if (
      alternatePort !== null &&
      (await listenOnPort(primaryServer, alternatePort)) === 'ok'
    ) {
      boundPrimaryPort = alternatePort;
    } else {
      throw new Error(`Port ${primaryPort} is already in use.`);
    }
  }

  servers.push(primaryServer);
  console.log(
    `Lumière Twinkle server listening on port ${boundPrimaryPort} (${isDevMode ? 'dev' : 'production'})`,
  );

  // When running directly without nginx or an explicit --port flag, also bind fallbackAppPort
  // if it differs from boundPrimaryPort (e.g. PORT=8080 primary + 3000 secondary).
  if (
    CLI_PORT === null &&
    !hasNginxProxy &&
    fallbackAppPort !== boundPrimaryPort
  ) {
    const secondaryServer = http.createServer(app);
    try {
      const secResult = await listenOnPort(secondaryServer, fallbackAppPort);
      if (secResult === 'ok') {
        servers.push(secondaryServer);
        console.log(
          `Lumière Twinkle server also listening on port ${fallbackAppPort} (${isDevMode ? 'dev' : 'production'})`,
        );
      } else {
        secondaryServer.close();
      }
    } catch (err) {
      secondaryServer.close();
      console.warn(
        'Secondary port warning:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  const shutdown = () => {
    let remaining = servers.length;
    if (remaining === 0) {
      process.exit(0);
    }
    const forceExitTimer = setTimeout(() => process.exit(0), 2000);
    forceExitTimer.unref();
    for (const s of servers) {
      s.close(() => {
        remaining -= 1;
        if (remaining <= 0) {
          process.exit(0);
        }
      });
      s.closeAllConnections?.();
    }
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (!IS_VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

const vercelDefaultApp = IS_VERCEL
  ? createApiApp({ serveStaticFallback: true })
  : undefined;

export default vercelDefaultApp;
