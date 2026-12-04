import { EventPhoto, WhatsAppConfig } from '../types/events';

const DB_NAME = 'lumiere_twinkle_events_db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'custom_photos';
const WHATSAPP_STORAGE_KEY = 'lumiere_twinkle_whatsapp_config_v1';

export const OFFICE_MAPS_URL =
  'https://maps.app.goo.gl/xcywv1ArWrXB4kf6A?g_st=iwb';
export const OFFICE_ADDRESS =
  'Ramanthapur, Hyderabad, Telangana 500013';

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppConfig = {
  phoneNumber: '918519878450',
  displayPhone: '+91 85198 78450',
  defaultGreeting:
    'Hello Lumière Twinkle Events! I would love to plan a bespoke birthday celebration with your team.',
  studioLocation: OFFICE_ADDRESS,
  email: 'lumineretwinkleevents@gmail.com',
};

export const INSTAGRAM_HANDLE = 'lumiere_twinkle_events';
export const INSTAGRAM_URL =
  'https://www.instagram.com/lumiere_twinkle_events/';
export const INSTAGRAM_DM_URL = 'https://ig.me/m/lumiere_twinkle_events';
export const PUBLIC_APP_URL =
  'https://ais-pre-blzfdfjwwklt5n5ivxo74p-945928209161.asia-northeast1.run.app';

export function getShareableWebsiteUrl(): string {
  if (typeof window === 'undefined') return PUBLIC_APP_URL;
  const host = window.location.hostname;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('ais-dev-')
  ) {
    return PUBLIC_APP_URL;
  }
  return window.location.origin;
}

export function buildWhatsAppShareUrl(): string {
  const siteUrl = getShareableWebsiteUrl();
  const text = `Explore Lumière Twinkle Events in interactive 3D — Birthday Parties, Custom Styling & Instant Booking:\n${siteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

const AVAILABILITY_STORAGE_KEY = 'lumiere_twinkle_availability_v1';

export type DayAvailabilityStatus = 'available' | 'limited' | 'booked';

export function loadAvailabilityOverrides(): Record<string, DayAvailabilityStatus> {
  try {
    const raw = localStorage.getItem(AVAILABILITY_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DayAvailabilityStatus>;
  } catch {
    return {};
  }
}

export function saveAvailabilityOverrides(
  overrides: Record<string, DayAvailabilityStatus>,
): void {
  try {
    localStorage.setItem(AVAILABILITY_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function sanitizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function buildWhatsAppUrl(
  config: WhatsAppConfig,
  customMessage?: string,
): string {
  const digits = sanitizePhoneDigits(config.phoneNumber);
  const message = encodeURIComponent(customMessage || config.defaultGreeting);
  if (!digits) {
    return `https://wa.me/?text=${message}`;
  }
  return `https://wa.me/${digits}?text=${message}`;
}

export function buildInstagramDmUrl(): string {
  return INSTAGRAM_DM_URL;
}

export function buildMailtoUrl(
  email: string,
  subject: string,
  body: string,
): string {
  const target = (email || 'lumineretwinkleevents@gmail.com')
    .trim()
    .replace(/[\r\n\s]+/g, '');
  const normalizedBody = body.replace(/\r?\n/g, '\r\n');
  return `mailto:${target}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(normalizedBody)}`;
}

export function buildGmailComposeUrl(
  email: string,
  subject: string,
  body: string,
): string {
  const target = (email || 'lumineretwinkleevents@gmail.com')
    .trim()
    .replace(/[\r\n\s]+/g, '');
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(target)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getMailtoTargetProps(): {
  target?: '_blank';
  rel?: string;
} {
  try {
    if (typeof window !== 'undefined' && window.self !== window.top) {
      return { target: '_blank', rel: 'noopener noreferrer' };
    }
  } catch {
    return { target: '_blank', rel: 'noopener noreferrer' };
  }
  return {};
}

export interface BookingSubmissionPayload {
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

export function parsePreferredDateKey(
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

export function formatDateKeyDisplay(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(dt.getTime())) return dateKey;
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface BookingSubmissionResult {
  ok: boolean;
  savedToInbox?: boolean;
  emailedDirectly: boolean;
  ownerEmail: string;
  mailtoUrl: string;
  emailError?: string;
  error?: string;
}

export async function submitBookingEmail(
  payload: BookingSubmissionPayload,
  ownerEmail: string,
): Promise<BookingSubmissionResult> {
  const subject = `New Booking Inquiry: ${payload.occasion} — ${payload.customerName}`;
  const body = [
    'New Event Booking Inquiry — Lumière Twinkle Events',
    `Client Name: ${payload.customerName}`,
    `Client Email: ${payload.customerEmail}`,
    `Phone / WhatsApp: ${payload.customerPhone || 'Not provided'}`,
    `Celebration Style: ${payload.occasion}`,
    `Preferred Date: ${payload.preferredDate || 'Flexible'}`,
    `Time Window: ${payload.timeWindow || 'Flexible'}`,
    `Location: ${payload.eventLocation || payload.guestCount || 'Not specified'}`,
    '',
    `Notes: ${payload.notes || 'None provided.'}`,
  ].join('\n');
  const fallbackMailto = buildMailtoUrl(ownerEmail, subject, body);

  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    const data = text
      ? (JSON.parse(text) as Partial<BookingSubmissionResult>)
      : {};
    if (!res.ok) {
      return {
        ok: false,
        savedToInbox: false,
        emailedDirectly: false,
        ownerEmail,
        mailtoUrl: fallbackMailto,
        error: data.error || 'Please check your booking details.',
      };
    }
    return {
      ok: true,
      savedToInbox: Boolean(data.savedToInbox),
      emailedDirectly: Boolean(data.emailedDirectly),
      ownerEmail: data.ownerEmail || ownerEmail,
      mailtoUrl: data.mailtoUrl || fallbackMailto,
      emailError: data.emailError,
    };
  } catch {
    return {
      ok: true,
      savedToInbox: false,
      emailedDirectly: false,
      ownerEmail,
      mailtoUrl: fallbackMailto,
    };
  }
}

export function loadWhatsAppConfig(): WhatsAppConfig {
  try {
    const raw = localStorage.getItem(WHATSAPP_STORAGE_KEY);
    if (!raw) return DEFAULT_WHATSAPP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WhatsAppConfig>;
    // Upgrade legacy placeholder number automatically
    if (parsed.phoneNumber === '15550192834') {
      return {
        ...DEFAULT_WHATSAPP_CONFIG,
        ...parsed,
        phoneNumber: DEFAULT_WHATSAPP_CONFIG.phoneNumber,
        displayPhone: DEFAULT_WHATSAPP_CONFIG.displayPhone,
      };
    }
    return {
      ...DEFAULT_WHATSAPP_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_WHATSAPP_CONFIG;
  }
}

export function saveWhatsAppConfig(config: WhatsAppConfig): void {
  try {
    localStorage.setItem(WHATSAPP_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadCustomPhotos(): Promise<EventPhoto[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as EventPhoto[]) || [];
        rows.sort((a, b) => b.createdAt - a.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCustomPhoto(photo: EventPhoto): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    const req = store.put(photo);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCustomPhoto(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Resizes and compresses uploaded images to a crisp WebGL-friendly 1280px max edge
 * while keeping payload sizes compact for fast gallery and 3D rotunda loading.
 */
export function processImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        const needsResize = width > maxDim || height > maxDim;
        const needsCompress =
          file.size > 300_000 ||
          dataUrl.length > 420_000 ||
          (file.type !== 'image/jpeg' && file.type !== 'image/webp');

        if (!needsResize && !needsCompress) {
          resolve(dataUrl);
          return;
        }

        if (needsResize) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
