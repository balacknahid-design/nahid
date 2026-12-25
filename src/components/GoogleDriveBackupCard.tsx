import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudOff,
  FolderOpen,
  RefreshCw,
  UploadCloud,
  Clock,
  Trash2,
  RotateCcw,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Loader2,
  Info,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import {
  clearDriveAccessToken,
  connectGoogleDrive,
  getDriveAccessToken,
  subscribeDriveAuth,
  DriveAuthSnapshot,
} from '../firebase';
import {
  buildFullBackupPayload,
  createBackupFilename,
  deleteDriveBackup,
  downloadDriveBackup,
  DriveApiError,
  DriveBackupFile,
  ensureBackupFolder,
  formatDriveFileSize,
  listDriveBackups,
  mapDriveAuthErrorMessage,
  uploadJsonToDrive,
} from '../utils/googleDrive';
import {
  DEFAULT_DRIVE_BACKUP_FOLDER,
  DEFAULT_DRIVE_BACKUP_TIME,
  encryptBackupJson,
  getLocalDateKey,
  getLocalHHMM,
  getSecurityPrefs,
  isEncryptedBackup,
  saveSecurityPrefs,
  EncryptedBackupEnvelope,
} from '../utils/security';

interface GoogleDriveBackupCardProps {
  encryptEnabled: boolean;
  backupPassword: string;
  onClearPassword: () => void;
  onRestoreParsed: (payload: Record<string, unknown>) => Promise<void>;
  onEncryptedFileSelected: (envelope: EncryptedBackupEnvelope) => void;
  restoring: boolean;
}

function GoogleIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function formatTime12h(hhmm: string, lang: 'bn' | 'en'): string {
  const [hStr, mStr] = (hhmm || DEFAULT_DRIVE_BACKUP_TIME).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  if (lang === 'bn') {
    const period = h < 5 ? 'রাত' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
    return `${period} ${h12}:${mm}`;
  }
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h12}:${mm} ${ampm}`;
}

export const GoogleDriveBackupCard: React.FC<GoogleDriveBackupCardProps> = ({
  encryptEnabled,
  backupPassword,
  onClearPassword,
  onRestoreParsed,
  onEncryptedFileSelected,
  restoring,
}) => {
  const {
    user,
    lang,
    settings,
    products,
    categories,
    suppliers,
    customers,
    invoices,
    purchases,
    expenses,
    warranties,
    transactions,
    notify,
  } = useShop();

  const uid = user?.uid || '';
  const [authState, setAuthState] = useState<DriveAuthSnapshot>(() => ({
    connected: Boolean(getDriveAccessToken()),
    email: null,
    connectedAt: null,
  }));
  const [prefs, setPrefs] = useState(() => getSecurityPrefs(uid));
  const [connecting, setConnecting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [folderLink, setFolderLink] = useState<string>('');
  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DriveBackupFile | null>(null);

  useEffect(() => {
    setPrefs(getSecurityPrefs(uid));
    const onSecChanged = () => setPrefs(getSecurityPrefs(uid));
    window.addEventListener('an-electric-security-changed', onSecChanged);
    return () => window.removeEventListener('an-electric-security-changed', onSecChanged);
  }, [uid]);

  useEffect(() => {
    return subscribeDriveAuth((snap) => setAuthState(snap));
  }, []);

  const syncFolderAndFiles = useCallback(
    async (overrideToken?: string) => {
      const token = overrideToken || getDriveAccessToken();
      if (!token || !uid) return;
      setLoadingList(true);
      setErrorMsg(null);
      setNeedsReconnect(false);
      try {
        const currentPrefs = getSecurityPrefs(uid);
        const folder = await ensureBackupFolder(
          token,
          currentPrefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER,
          currentPrefs.driveFolderId
        );
        const updated = saveSecurityPrefs(uid, {
          driveFolderId: folder.id,
          driveFolderName: folder.name,
        });
        setPrefs(updated);
        setFolderLink(
          folder.webViewLink || `https://drive.google.com/drive/folders/${encodeURIComponent(folder.id)}`
        );
        const list = await listDriveBackups(token, folder.id);
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveApiError && err.isAuthError) {
          setNeedsReconnect(true);
          setErrorMsg(
            tx(
              lang,
              'Google Drive সেশনের মেয়াদ শেষ হয়েছে। আবার কানেক্ট করুন।',
              'Google Drive session expired. Please reconnect.'
            )
          );
        } else {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : tx(lang, 'Google Drive ফোল্ডার লোড করা যায়নি।', 'Failed to load Google Drive folder.')
          );
        }
      } finally {
        setLoadingList(false);
      }
    },
    [uid, lang]
  );

  useEffect(() => {
    if (authState.connected && uid) {
      void syncFolderAndFiles();
    } else {
      setFiles([]);
      setFolderLink('');
    }
  }, [authState.connected, uid, syncFolderAndFiles]);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    setNeedsReconnect(false);
    try {
      const { accessToken, email } = await connectGoogleDrive();
      const updated = saveSecurityPrefs(uid, {
        lastDriveAccountEmail: email || user?.email || '',
      });
      setPrefs(updated);
      notify(
        tx(
          lang,
          'Google Drive যুক্ত হয়েছে! ব্যাকআপ ফোল্ডার প্রস্তুত হচ্ছে...',
          'Google Drive connected! Preparing backup folder...'
        )
      );
      await syncFolderAndFiles(accessToken);
    } catch (err) {
      const msg = mapDriveAuthErrorMessage(err, lang);
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    clearDriveAccessToken(false);
    setFiles([]);
    setFolderLink('');
    setErrorMsg(null);
    setNeedsReconnect(false);
    notify(tx(lang, 'Google Drive সংযোগ বিচ্ছিন্ন করা হয়েছে।', 'Google Drive disconnected.'));
  };

  const handleBackupNow = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsReconnect(true);
      notify(tx(lang, 'আগে Google Drive কানেক্ট করুন।', 'Connect Google Drive first.'), 'error');
      return;
    }
    if (encryptEnabled && backupPassword.length < 4) {
      notify(
        tx(
          lang,
          'এনক্রিপ্টেড ব্যাকআপের জন্য অন্তত ৪ অক্ষরের পাসওয়ার্ড দিন।',
          'Enter a password of at least 4 characters.'
        ),
        'error'
      );
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    try {
      const currentPrefs = getSecurityPrefs(uid);
      const folder = await ensureBackupFolder(
        token,
        currentPrefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER,
        currentPrefs.driveFolderId
      );
      const rawPayload = buildFullBackupPayload({
        uid,
        primaryEmail: user?.email || '',
        recoveryEmail: currentPrefs.recoveryEmail,
        settings,
        products,
        categories,
        suppliers,
        customers,
        invoices,
        purchases,
        expenses,
        warranties,
        transactions,
      });

      const filename = createBackupFilename({ encrypted: encryptEnabled, auto: false });
      const content = encryptEnabled
        ? JSON.stringify(await encryptBackupJson(rawPayload, backupPassword), null, 2)
        : JSON.stringify(rawPayload, null, 2);

      await uploadJsonToDrive(token, folder.id, filename, content);
      if (encryptEnabled) onClearPassword();

      const nowIso = new Date().toISOString();
      const todayKey = getLocalDateKey();
      const updated = saveSecurityPrefs(uid, {
        driveFolderId: folder.id,
        driveFolderName: folder.name,
        lastBackupIso: nowIso,
        lastDriveBackupIso: nowIso,
        lastDriveBackupDate: todayKey,
      });
      setPrefs(updated);
      setFolderLink(
        folder.webViewLink || `https://drive.google.com/drive/folders/${encodeURIComponent(folder.id)}`
      );
      notify(
        tx(
          lang,
          'Google Drive ফোল্ডারে সম্পূর্ণ ব্যাকআপ সফলভাবে সংরক্ষিত হয়েছে!',
          'Full backup saved to Google Drive successfully!'
        )
      );
      const list = await listDriveBackups(token, folder.id);
      setFiles(list);
    } catch (err) {
      if (err instanceof DriveApiError && err.isAuthError) {
        setNeedsReconnect(true);
        const msg = tx(
          lang,
          'Google Drive সেশনের মেয়াদ শেষ হয়েছে। আবার কানেক্ট করে চেষ্টা করুন।',
          'Google Drive session expired. Please reconnect and try again.'
        );
        setErrorMsg(msg);
        notify(msg, 'error');
      } else {
        const msg = tx(
          lang,
          'Google Drive-এ ব্যাকআপ আপলোড ব্যর্থ হয়েছে।',
          'Failed to upload backup to Google Drive.'
        );
        setErrorMsg(msg);
        notify(msg, 'error');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleToggleAutoBackup = (enabled: boolean) => {
    const updated = saveSecurityPrefs(uid, { driveAutoBackupEnabled: enabled });
    setPrefs(updated);
    notify(
      enabled
        ? tx(
            lang,
            `দৈনিক অটো-ব্যাকআপ চালু হয়েছে (${formatTime12h(updated.driveAutoBackupTime, lang)})।`,
            `Daily auto-backup enabled (${formatTime12h(updated.driveAutoBackupTime, lang)}).`
          )
        : tx(lang, 'দৈনিক অটো-ব্যাকআপ বন্ধ করা হয়েছে।', 'Daily auto-backup paused.')
    );
  };

  const handleChangeAutoTime = (timeVal: string) => {
    if (!/^\d{2}:\d{2}$/.test(timeVal)) return;
    const updated = saveSecurityPrefs(uid, { driveAutoBackupTime: timeVal });
    setPrefs(updated);
  };

  const handleRestoreFromDrive = async (file: DriveBackupFile) => {
    const token = getDriveAccessToken();
    if (!token) {
      setNeedsReconnect(true);
      return;
    }
    setDownloadingId(file.id);
    setErrorMsg(null);
    try {
      const rawText = await downloadDriveBackup(token, file.id);
      const parsed = JSON.parse(rawText) as unknown;
      if (isEncryptedBackup(parsed)) {
        onEncryptedFileSelected(parsed);
        return;
      }
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      await onRestoreParsed(parsed as Record<string, unknown>);
    } catch (err) {
      if (err instanceof DriveApiError && err.isAuthError) {
        setNeedsReconnect(true);
        notify(
          tx(lang, 'সেশনের মেয়াদ শেষ হয়েছে। আবার কানেক্ট করুন।', 'Session expired. Please reconnect.'),
          'error'
        );
      } else {
        notify(
          tx(lang, 'ড্রাইভ থেকে ব্যাকআপ ফাইল পড়া যায়নি।', 'Failed to read backup file from Drive.'),
          'error'
        );
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const token = getDriveAccessToken();
    if (!token) {
      setDeleteTarget(null);
      setNeedsReconnect(true);
      return;
    }
    setDeleting(true);
    try {
      await deleteDriveBackup(token, deleteTarget.id);
      setFiles((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      notify(tx(lang, 'ব্যাকআপ ফাইলটি Google Drive থেকে মুছে ফেলা হয়েছে।', 'Backup deleted from Google Drive.'));
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof DriveApiError && err.isAuthError) {
        setNeedsReconnect(true);
        setDeleteTarget(null);
      } else {
        notify(tx(lang, 'ফাইলটি মুছতে সমস্যা হয়েছে।', 'Failed to delete file from Drive.'), 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  const alreadyBackedUpToday = prefs.lastDriveBackupDate === getLocalDateKey();
  const isPastScheduledTime = getLocalHHMM() >= (prefs.driveAutoBackupTime || DEFAULT_DRIVE_BACKUP_TIME);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              authState.connected
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                : 'bg-blue-50 dark:bg-blue-950/50 text-[#2563eb]'
            }`}
          >
            {authState.connected ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'Google Drive অটো-ব্যাকআপ ও ক্লাউড ফোল্ডার', 'Google Drive Auto-Backup')}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  authState.connected
                    ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {authState.connected
                  ? tx(lang, 'কানেক্টেড', 'Connected')
                  : tx(lang, 'ডিসকানেক্টেড', 'Not Connected')}
              </span>
            </div>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
              {tx(
                lang,
                'লিঙ্ক করলেই আপনার Drive-এ আলাদা ফোল্ডার তৈরি হবে এবং প্রতিদিন নির্ধারিত সময়ে (রাত ১০টা) পুরো দোকানের ব্যাকআপ যাবে।',
                'Creates a dedicated backup folder in your Google Drive and saves full shop snapshots daily at your chosen time.'
              )}
            </p>
          </div>
        </div>

        {/* Connect / Disconnect button */}
        <div className="flex flex-wrap items-center gap-2">
          {authState.connected ? (
            <>
              <button
                type="button"
                onClick={() => void syncFolderAndFiles()}
                disabled={loadingList}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-[12px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                {tx(lang, 'রিফ্রেশ', 'Refresh')}
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[12px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                {tx(lang, 'বিচ্ছিন্ন করুন', 'Disconnect')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="inline-flex items-center gap-2.5 h-10 px-4 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 text-[13px] font-semibold transition-colors disabled:opacity-60"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
              <span>
                {needsReconnect
                  ? tx(lang, 'Google Drive পুনরায় যুক্ত করুন', 'Reconnect Google Drive')
                  : tx(lang, 'Google Drive যুক্ত করুন', 'Connect Google Drive')}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Inline error / reconnect notice */}
      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-[12.5px] text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {needsReconnect && (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-semibold shrink-0"
            >
              {tx(lang, 'পুনরায় যুক্ত করুন', 'Reconnect')}
            </button>
          )}
        </div>
      )}

      {/* Folder & Backup Action Row */}
      {authState.connected && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <FolderOpen className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                  {prefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER}
                </span>
                {folderLink && (
                  <a
                    href={folderLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563eb] hover:underline shrink-0"
                  >
                    {tx(lang, 'Drive-এ খুলুন', 'Open in Drive')}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="text-[11.5px] text-slate-600 dark:text-slate-300 truncate">
                {tx(lang, 'অ্যাকাউন্ট:', 'Account:')}{' '}
                {authState.email || prefs.lastDriveAccountEmail || user?.email || '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackupNow}
            disabled={uploading || loadingList}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold transition-colors shadow-xs disabled:opacity-60 shrink-0"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UploadCloud className="w-4 h-4" />
            )}
            {uploading
              ? tx(lang, 'আপলোড হচ্ছে...', 'Uploading...')
              : encryptEnabled
                ? tx(lang, 'এনক্রিপ্টেড Drive ব্যাকআপ নিন', 'Back up Encrypted to Drive')
                : tx(lang, 'এখনই Drive-এ ব্যাকআপ নিন', 'Back up to Drive Now')}
          </button>
        </div>
      )}

      {/* Daily 10 PM Auto-Backup Schedule Settings */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4.5 h-4.5 text-[#2563eb] shrink-0" />
            <div>
              <div className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'প্রতিদিন অটো-ব্যাকআপ শিডিউল', 'Daily Auto-Backup Schedule')}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {prefs.driveAutoBackupEnabled
                  ? alreadyBackedUpToday
                    ? tx(
                        lang,
                        'আজকের ড্রাইভ ব্যাকআপ সম্পন্ন হয়েছে!',
                        "Today's Drive backup is complete!"
                      )
                    : isPastScheduledTime
                      ? tx(
                          lang,
                          authState.connected
                            ? 'আজকের নির্ধারিত সময় পার হয়েছে — স্বয়ংক্রিয়ভাবে ব্যাকআপ হবে।'
                            : 'আজকের নির্ধারিত সময় পার হয়েছে — Google Drive যুক্ত করলেই ব্যাকআপ হবে।',
                          authState.connected
                            ? 'Scheduled time passed — running catch-up backup automatically.'
                            : 'Scheduled time passed — connect Drive to run catch-up backup.'
                        )
                      : tx(
                          lang,
                          `পরবর্তী ব্যাকআপ: আজ ${formatTime12h(prefs.driveAutoBackupTime, lang)}`,
                          `Next backup: Today at ${formatTime12h(prefs.driveAutoBackupTime, lang)}`
                        )
                  : tx(lang, 'অটো-ব্যাকআপ বর্তমানে বন্ধ আছে।', 'Auto-backup is currently turned off.')}
              </div>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={prefs.driveAutoBackupEnabled}
              onChange={(e) => handleToggleAutoBackup(e.target.checked)}
            />
            <div className="w-11 h-6 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:bg-[#2563eb] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-slate-700 dark:text-slate-200">
            <span>{tx(lang, 'প্রতিদিনের সময়:', 'Daily time:')}</span>
            <input
              type="time"
              value={prefs.driveAutoBackupTime || DEFAULT_DRIVE_BACKUP_TIME}
              onChange={(e) => handleChangeAutoTime(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold"
            />
          </label>
          <button
            type="button"
            onClick={() => handleChangeAutoTime('22:00')}
            className={`h-8 px-2.5 rounded-lg text-[11.5px] font-semibold border transition-colors ${
              prefs.driveAutoBackupTime === '22:00'
                ? 'bg-[#2563eb]/10 text-[#2563eb] border-[#2563eb]/30'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            {tx(lang, 'রাত ১০:০০ (প্রস্তাবিত)', '10:00 PM (Default)')}
          </button>
          {prefs.lastDriveBackupIso && (
            <span className="inline-flex items-center gap-1 text-[11.5px] text-emerald-700 dark:text-emerald-300 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tx(lang, 'সর্বশেষ Drive ব্যাকআপ:', 'Last Drive backup:')}{' '}
              {new Date(prefs.lastDriveBackupIso).toLocaleString()}
            </span>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 p-2.5 text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <span>
            {tx(
              lang,
              'নিরাপত্তার জন্য Google Drive সংযোগ শুধু ব্রাউজার সেশন চালু থাকা অবস্থায় কাজ করে। রাত ১০টায় অ্যাপ খোলা থাকলে অটো-ব্যাকআপ নিজে থেকেই হবে; বন্ধ থাকলে পরেরবার অ্যাপ খুলে Drive যুক্ত করলেই বাকি ব্যাকআপ সম্পন্ন হবে। যেকোনো Gmail দিয়ে লগইন করলে সেই Gmail নিজেই এখানে নিজের Drive যুক্ত করতে পারবে।',
              'For account safety, your Google Drive session stays in memory only. While the app is open at your scheduled time it uploads automatically; if closed, it runs a catch-up backup as soon as you reconnect Drive. Any Gmail user signing into this app can link their own Drive folder here.'
            )}
          </span>
        </div>
      </div>

      {/* Live Google Drive Backup History */}
      {authState.connected && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-slate-900 dark:text-white">
              {tx(lang, 'Google Drive-এ সংরক্ষিত ব্যাকআপ তালিকা', 'Saved Backups in Google Drive')}
            </h3>
            <span className="text-[11.5px] text-slate-500 tabular-nums">
              {files.length} {tx(lang, 'টি ফাইল', 'file(s)')}
            </span>
          </div>

          {loadingList ? (
            <div className="space-y-2">
              <div className="h-14 rounded-xl skeleton-shimmer" />
              <div className="h-14 rounded-xl skeleton-shimmer" />
            </div>
          ) : files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-1.5">
              <FolderOpen className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                {tx(lang, 'এই ফোল্ডারে এখনো কোনো ব্যাকআপ ফাইল নেই', 'No backup files in this folder yet')}
              </div>
              <p className="text-[12px] text-slate-500">
                {tx(
                  lang,
                  '"এখনই Drive-এ ব্যাকআপ নিন" বাটনে ক্লিক করে প্রথম ব্যাকআপ সংরক্ষণ করুন।',
                  'Click "Back up to Drive Now" to save your first backup.'
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              {files.map((file) => {
                const isEnc = file.name.toUpperCase().includes('ENCRYPTED');
                const isAuto = file.name.includes('auto-backup');
                const busy = downloadingId === file.id || restoring;
                return (
                  <div
                    key={file.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[280px] sm:max-w-md">
                          {file.name}
                        </span>
                        {isEnc && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] text-[10px] font-bold">
                            <Lock className="w-2.5 h-2.5" />
                            AES-256
                          </span>
                        )}
                        {isAuto && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                            {tx(lang, 'অটো', 'Auto')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {file.createdTime ? new Date(file.createdTime).toLocaleString() : '—'} ·{' '}
                        {formatDriveFileSize(file.size)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRestoreFromDrive(file)}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-[12px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        {downloadingId === file.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        {tx(lang, 'রিস্টোর', 'Restore')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(file)}
                        aria-label={tx(lang, 'ফাইল মুছুন', 'Delete file')}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Explicit Confirmation Modal for Deleting Drive File */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-[15px] font-bold">
                  {tx(lang, 'Google Drive ব্যাকআপ মুছবেন?', 'Delete Google Drive backup?')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {tx(
                lang,
                `নিচের ব্যাকআপ ফাইলটি স্থায়ীভাবে আপনার Google Drive থেকে মুছে ফেলা হবে। এই কাজটি ফেরত আনা যাবে না:`,
                'The following backup file will be permanently deleted from your Google Drive. This cannot be undone:'
              )}
            </p>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 break-all">
              {deleteTarget.name}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-[12.5px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {tx(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12.5px] font-semibold disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {tx(lang, 'হ্যাঁ, মুছে ফেলুন', 'Confirm Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
