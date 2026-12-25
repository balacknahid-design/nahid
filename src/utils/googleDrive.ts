// Client-side Google Drive v3 helpers for app-scoped shop backups (drive.file)
// Uses in-memory OAuth access tokens only — never persists tokens in storage.

import { clearDriveAccessToken } from '../firebase';
import { ShopSettings } from '../types';
import { collectLocalShopData, DEFAULT_DRIVE_BACKUP_FOLDER } from './security';

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveApiError extends Error {
  status: number;
  isAuthError: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
    this.isAuthError = status === 401;
  }
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearDriveAccessToken(false);
    throw new DriveApiError('Google Drive session expired. Please reconnect.', 401);
  }
  if (!res.ok) {
    let message = `Google Drive request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // keep default message
    }
    throw new DriveApiError(message, res.status);
  }
  return res;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function verifyFolderExists(
  token: string,
  folderId: string
): Promise<DriveFolderInfo | null> {
  if (!folderId) return null;
  try {
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed,webViewLink`,
      token
    );
    const data = (await res.json()) as DriveFolderInfo & { mimeType?: string; trashed?: boolean };
    if (data.trashed || data.mimeType !== 'application/vnd.google-apps.folder') {
      return null;
    }
    return {
      id: data.id,
      name: data.name,
      webViewLink: data.webViewLink,
    };
  } catch (err) {
    if (err instanceof DriveApiError && err.status === 404) return null;
    throw err;
  }
}

export async function ensureBackupFolder(
  token: string,
  folderName: string = DEFAULT_DRIVE_BACKUP_FOLDER,
  preferredFolderId?: string
): Promise<DriveFolderInfo> {
  const safeName = folderName.trim() || DEFAULT_DRIVE_BACKUP_FOLDER;

  if (preferredFolderId) {
    const existingById = await verifyFolderExists(token, preferredFolderId);
    if (existingById) return existingById;
  }

  const query = `name = '${escapeDriveQueryValue(safeName)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=5&spaces=drive`,
    token
  );
  const searchData = (await searchRes.json()) as { files?: DriveFolderInfo[] };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: safeName,
        mimeType: 'application/vnd.google-apps.folder',
        appProperties: {
          app: 'an-electric-hardware',
          purpose: 'backup-folder',
        },
      }),
    }
  );
  return (await createRes.json()) as DriveFolderInfo;
}

export async function uploadJsonToDrive(
  token: string,
  folderId: string,
  filename: string,
  jsonContent: string
): Promise<DriveBackupFile> {
  const boundary = `an_electric_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const metadata = {
    name: filename,
    mimeType: 'application/json',
    parents: [folderId],
    appProperties: {
      app: 'an-electric-hardware',
      type: 'backup',
    },
  };

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonContent,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,createdTime,modifiedTime,webViewLink',
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return (await res.json()) as DriveBackupFile;
}

export async function listDriveBackups(token: string, folderId: string): Promise<DriveBackupFile[]> {
  if (!folderId) return [];
  const query = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false and mimeType = 'application/json'`;
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=createdTime%20desc&pageSize=50&fields=files(id,name,size,createdTime,modifiedTime,webViewLink)`,
    token
  );
  const data = (await res.json()) as { files?: DriveBackupFile[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function downloadDriveBackup(token: string, fileId: string): Promise<string> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    token
  );
  return res.text();
}

export async function deleteDriveBackup(token: string, fileId: string): Promise<void> {
  await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, token, {
    method: 'DELETE',
  });
}

export interface FullBackupSource {
  uid: string;
  primaryEmail: string;
  recoveryEmail: string;
  settings: ShopSettings;
  products: unknown[];
  categories: unknown[];
  suppliers: unknown[];
  customers: unknown[];
  invoices: unknown[];
  purchases: unknown[];
  expenses: unknown[];
  warranties: unknown[];
  transactions: unknown[];
}

export function buildFullBackupPayload(source: FullBackupSource): Record<string, unknown> {
  const { ownerId: _o, createdAt: _c, updatedAt: _u, ...safeSettings } = source.settings;
  return {
    format: 'an-electric-full-backup-v2',
    exportedAt: new Date().toISOString(),
    shop: source.settings.name,
    primaryEmail: source.primaryEmail,
    recoveryEmail: source.recoveryEmail.trim(),
    settings: safeSettings,
    products: source.products,
    categories: source.categories,
    suppliers: source.suppliers,
    customers: source.customers,
    invoices: source.invoices,
    purchases: source.purchases,
    expenses: source.expenses,
    warranties: source.warranties,
    transactions: source.transactions,
    localModules: collectLocalShopData(source.uid),
  };
}

export function createBackupFilename(
  options: { encrypted?: boolean; auto?: boolean; date?: Date } = {}
): string {
  const d = options.date || new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const prefix = options.auto ? 'an-electric-auto-backup' : 'an-electric-full-backup';
  const encTag = options.encrypted ? '-ENCRYPTED' : '';
  return `${prefix}${encTag}-${yyyy}-${mm}-${dd}_${hh}-${min}.json`;
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function mapDriveAuthErrorMessage(err: unknown, lang: 'bn' | 'en'): string {
  const code = (err as { code?: string; message?: string })?.code || '';
  const msg = (err as { message?: string })?.message || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return lang === 'bn'
      ? 'Google সাইন-ইন পপআপটি বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।'
      : 'Google sign-in popup was closed. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return lang === 'bn'
      ? 'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
      : 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
  }
  if (code === 'auth/user-mismatch') {
    return lang === 'bn'
      ? 'আপনি যে Gmail দিয়ে অ্যাপে লগইন আছেন সেটি সিলেক্ট করুন। অন্য Gmail-এ ব্যাকআপ রাখতে লগআউট করে সেই Gmail দিয়ে লগইন করুন।'
      : 'Please select the same Gmail currently signed in to this shop, or sign out and sign in with the other Gmail.';
  }
  if (code === 'auth/credential-already-in-use') {
    return lang === 'bn'
      ? 'এই Gmail অ্যাকাউন্টটি ইতোমধ্যে অন্য একটি শপ অ্যাকাউন্টের সাথে যুক্ত।'
      : 'This Gmail is already linked to another shop account.';
  }
  if (msg === 'NO_ACCESS_TOKEN') {
    return lang === 'bn'
      ? 'Google Drive অনুমতি টোকেন পাওয়া যায়নি। আবার কানেক্ট করুন।'
      : 'Could not retrieve Google Drive permission. Please reconnect.';
  }
  return lang === 'bn'
    ? 'Google Drive যুক্ত করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
    : 'Failed to connect Google Drive. Please try again.';
}
