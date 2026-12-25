// Security, PIN hashing, AES-GCM encrypted backups, and local module backup helpers

export type AutoLockMinutes = 0 | 5 | 15 | 30;

export interface SecurityPrefs {
  pinEnabled: boolean;
  pinHash: string;
  pinSalt: string;
  autoLockMinutes: AutoLockMinutes;
  recoveryEmail: string;
  lastBackupIso: string;
  backupReminderDismissedDate: string;
  driveAutoBackupEnabled: boolean;
  driveAutoBackupTime: string;
  driveFolderId: string;
  driveFolderName: string;
  driveRetentionCount: number;
  lastDriveBackupDate: string;
  lastDriveBackupIso: string;
  lastDriveAccountEmail: string;
}

export const DEFAULT_DRIVE_BACKUP_FOLDER = 'AN Electric & Hardware Backups';
export const DEFAULT_DRIVE_BACKUP_TIME = '22:00';

const DEFAULT_PREFS: SecurityPrefs = {
  pinEnabled: false,
  pinHash: '',
  pinSalt: '',
  autoLockMinutes: 0,
  recoveryEmail: '',
  lastBackupIso: '',
  backupReminderDismissedDate: '',
  driveAutoBackupEnabled: false,
  driveAutoBackupTime: DEFAULT_DRIVE_BACKUP_TIME,
  driveFolderId: '',
  driveFolderName: DEFAULT_DRIVE_BACKUP_FOLDER,
  driveRetentionCount: 30,
  lastDriveBackupDate: '',
  lastDriveBackupIso: '',
  lastDriveAccountEmail: '',
};

const prefsKey = (uid: string) => `an_electric_security_${uid}`;

function sanitizeTimeHHMM(val: unknown): string {
  if (typeof val !== 'string') return DEFAULT_DRIVE_BACKUP_TIME;
  return /^\d{2}:\d{2}$/.test(val.trim()) ? val.trim() : DEFAULT_DRIVE_BACKUP_TIME;
}

export function getSecurityPrefs(uid: string): SecurityPrefs {
  if (!uid) return { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(prefsKey(uid));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SecurityPrefs>;
    const autoLock =
      parsed.autoLockMinutes === 5 ||
      parsed.autoLockMinutes === 15 ||
      parsed.autoLockMinutes === 30
        ? parsed.autoLockMinutes
        : 0;
    const rawRetention = Number(parsed.driveRetentionCount);
    const retention =
      Number.isFinite(rawRetention) && rawRetention >= 5 && rawRetention <= 365
        ? Math.floor(rawRetention)
        : 30;
    return {
      pinEnabled: Boolean(parsed.pinEnabled && parsed.pinHash && parsed.pinSalt),
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : '',
      pinSalt: typeof parsed.pinSalt === 'string' ? parsed.pinSalt : '',
      autoLockMinutes: autoLock,
      recoveryEmail: typeof parsed.recoveryEmail === 'string' ? parsed.recoveryEmail : '',
      lastBackupIso: typeof parsed.lastBackupIso === 'string' ? parsed.lastBackupIso : '',
      backupReminderDismissedDate:
        typeof parsed.backupReminderDismissedDate === 'string'
          ? parsed.backupReminderDismissedDate
          : '',
      driveAutoBackupEnabled: Boolean(parsed.driveAutoBackupEnabled),
      driveAutoBackupTime: sanitizeTimeHHMM(parsed.driveAutoBackupTime),
      driveFolderId: typeof parsed.driveFolderId === 'string' ? parsed.driveFolderId : '',
      driveFolderName:
        typeof parsed.driveFolderName === 'string' && parsed.driveFolderName.trim()
          ? parsed.driveFolderName.trim().slice(0, 80)
          : DEFAULT_DRIVE_BACKUP_FOLDER,
      driveRetentionCount: retention,
      lastDriveBackupDate:
        typeof parsed.lastDriveBackupDate === 'string' ? parsed.lastDriveBackupDate : '',
      lastDriveBackupIso:
        typeof parsed.lastDriveBackupIso === 'string' ? parsed.lastDriveBackupIso : '',
      lastDriveAccountEmail:
        typeof parsed.lastDriveAccountEmail === 'string' ? parsed.lastDriveAccountEmail : '',
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveSecurityPrefs(uid: string, partial: Partial<SecurityPrefs>): SecurityPrefs {
  const next: SecurityPrefs = { ...getSecurityPrefs(uid), ...partial };
  if (!uid) return next;
  try {
    localStorage.setItem(prefsKey(uid), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('an-electric-security-changed', { detail: next }));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function generateSalt(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return bytesToBase64(arr);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

// Pure JS FNV-1a + mixing fallback ONLY if crypto.subtle is unavailable on non-HTTPS origins
function fallbackDigestHex(str: string): string {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `an_electric_pin_v1:${salt}:${pin.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  return `fb_${fallbackDigestHex(input)}_${fallbackDigestHex(input + salt)}`;
}

export async function verifyPin(pin: string, storedHash: string, salt: string): Promise<boolean> {
  if (!storedHash || !salt || !pin.trim()) return false;
  const candidate = await hashPin(pin, salt);
  if (candidate.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

export interface EncryptedBackupEnvelope {
  __encrypted: true;
  format: 'an-electric-aes-gcm-v1';
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

export function isEncryptedBackup(val: unknown): val is EncryptedBackupEnvelope {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    obj.__encrypted === true &&
    obj.format === 'an-electric-aes-gcm-v1' &&
    typeof obj.salt === 'string' &&
    typeof obj.iv === 'string' &&
    typeof obj.ciphertext === 'string'
  );
}

async function deriveBackupKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackupJson(
  payload: Record<string, unknown>,
  password: string
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Encryption is not supported in this browser.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(password, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    __encrypted: true,
    format: 'an-electric-aes-gcm-v1',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    exportedAt: new Date().toISOString(),
  };
}

export async function decryptBackupJson(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<Record<string, unknown>> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Decryption is not supported in this browser.');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveBackupKey(password, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  const text = new TextDecoder().decode(decrypted);
  return JSON.parse(text) as Record<string, unknown>;
}

// Local-module shop records stored per user UID
export interface LocalModulesSnapshot {
  electricians: unknown[];
  commissionEntries: unknown[];
  quotations: unknown[];
  closingHistory: unknown[];
  dueFollowUps: Record<string, unknown>;
  recoveryEmail?: string;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function collectLocalShopData(uid: string): LocalModulesSnapshot {
  const sec = getSecurityPrefs(uid);
  return {
    electricians: readLocalJson<unknown[]>(`an_electric_mistri_list_${uid}`, []),
    commissionEntries: readLocalJson<unknown[]>(`an_electric_mistri_log_${uid}`, []),
    quotations: readLocalJson<unknown[]>(`an_electric_quotes_${uid}`, []),
    closingHistory: readLocalJson<unknown[]>(`an_electric_closings_${uid}`, []),
    dueFollowUps: readLocalJson<Record<string, unknown>>(`an_electric_followup_${uid}`, {}),
    recoveryEmail: sec.recoveryEmail || '',
  };
}

export function restoreLocalShopData(uid: string, backup: Record<string, unknown>): number {
  if (!uid) return 0;
  const lm = (backup.localModules && typeof backup.localModules === 'object'
    ? (backup.localModules as Record<string, unknown>)
    : backup) as Record<string, unknown>;
  let restored = 0;
  try {
    if (Array.isArray(lm.electricians)) {
      localStorage.setItem(`an_electric_mistri_list_${uid}`, JSON.stringify(lm.electricians));
      restored += lm.electricians.length;
    }
    if (Array.isArray(lm.commissionEntries)) {
      localStorage.setItem(`an_electric_mistri_log_${uid}`, JSON.stringify(lm.commissionEntries));
      restored += lm.commissionEntries.length;
    }
    if (Array.isArray(lm.quotations)) {
      localStorage.setItem(`an_electric_quotes_${uid}`, JSON.stringify(lm.quotations));
      restored += lm.quotations.length;
    }
    if (Array.isArray(lm.closingHistory)) {
      localStorage.setItem(`an_electric_closings_${uid}`, JSON.stringify(lm.closingHistory));
      restored += lm.closingHistory.length;
    }
    if (lm.dueFollowUps && typeof lm.dueFollowUps === 'object' && !Array.isArray(lm.dueFollowUps)) {
      localStorage.setItem(`an_electric_followup_${uid}`, JSON.stringify(lm.dueFollowUps));
      restored += Object.keys(lm.dueFollowUps as Record<string, unknown>).length;
    }
    if (typeof lm.recoveryEmail === 'string' && lm.recoveryEmail.trim()) {
      const current = getSecurityPrefs(uid);
      if (!current.recoveryEmail) {
        saveSecurityPrefs(uid, { recoveryEmail: lm.recoveryEmail.trim() });
      }
    }
  } catch {
    // ignore storage errors
  }
  return restored;
}

export function getDaysSinceBackup(lastBackupIso: string): number | null {
  if (!lastBackupIso) return null;
  const ms = Date.parse(lastBackupIso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24)));
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalHHMM(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}
