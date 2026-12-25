import React, { useCallback, useEffect, useRef } from 'react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { getDriveAccessToken, subscribeDriveAuth } from '../firebase';
import {
  buildFullBackupPayload,
  createBackupFilename,
  DriveApiError,
  ensureBackupFolder,
  uploadJsonToDrive,
} from '../utils/googleDrive';
import {
  DEFAULT_DRIVE_BACKUP_FOLDER,
  DEFAULT_DRIVE_BACKUP_TIME,
  getLocalDateKey,
  getLocalHHMM,
  getSecurityPrefs,
  saveSecurityPrefs,
} from '../utils/security';

/**
 * Runs a lightweight client-side scheduler that automatically backs up
 * the entire shop snapshot to the user's Google Drive folder once per day
 * at the configured time (default 22:00 / 10:00 PM) while Drive is connected.
 * If opened/reconnected after the scheduled time and today's backup hasn't
 * uploaded yet, it runs a catch-up backup automatically.
 */
export const DriveAutoBackupWatcher: React.FC = () => {
  const {
    user,
    dataLoading,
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

  const inFlightRef = useRef(false);
  const authWarnedRef = useRef(false);
  const latestDataRef = useRef({
    user,
    dataLoading,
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
  });

  latestDataRef.current = {
    user,
    dataLoading,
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
  };

  const maybeRunAutoBackup = useCallback(async () => {
    const snap = latestDataRef.current;
    const uid = snap.user?.uid;
    if (!uid || !snap.user?.emailVerified || snap.dataLoading) return;
    if (inFlightRef.current) return;

    const token = getDriveAccessToken();
    if (!token) return;

    const prefs = getSecurityPrefs(uid);
    if (!prefs.driveAutoBackupEnabled) return;

    const todayKey = getLocalDateKey();
    if (prefs.lastDriveBackupDate === todayKey) return;

    const targetTime = prefs.driveAutoBackupTime || DEFAULT_DRIVE_BACKUP_TIME;
    if (getLocalHHMM() < targetTime) return;

    inFlightRef.current = true;
    try {
      const folder = await ensureBackupFolder(
        token,
        prefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER,
        prefs.driveFolderId
      );
      const payload = buildFullBackupPayload({
        uid,
        primaryEmail: snap.user.email || '',
        recoveryEmail: prefs.recoveryEmail,
        settings: snap.settings,
        products: snap.products,
        categories: snap.categories,
        suppliers: snap.suppliers,
        customers: snap.customers,
        invoices: snap.invoices,
        purchases: snap.purchases,
        expenses: snap.expenses,
        warranties: snap.warranties,
        transactions: snap.transactions,
      });

      const filename = createBackupFilename({ auto: true });
      await uploadJsonToDrive(token, folder.id, filename, JSON.stringify(payload, null, 2));

      const nowIso = new Date().toISOString();
      saveSecurityPrefs(uid, {
        driveFolderId: folder.id,
        driveFolderName: folder.name,
        lastDriveBackupDate: todayKey,
        lastDriveBackupIso: nowIso,
        lastBackupIso: nowIso,
      });
      authWarnedRef.current = false;
      snap.notify(
        tx(
          snap.lang,
          'দৈনিক অটো-ব্যাকআপ Google Drive-এ সফলভাবে সংরক্ষিত হয়েছে!',
          'Daily auto-backup saved to Google Drive successfully!'
        )
      );
    } catch (err) {
      if (err instanceof DriveApiError && err.isAuthError && !authWarnedRef.current) {
        authWarnedRef.current = true;
        snap.notify(
          tx(
            snap.lang,
            'অটো-ব্যাকআপের জন্য Google Drive আবার কানেক্ট করুন (ব্যাকআপ ও রিস্টোর পেজ থেকে)।',
            'Please reconnect Google Drive from Backup & Restore for daily auto-backup.'
          ),
          'error'
        );
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    const check = () => void maybeRunAutoBackup();
    const interval = window.setInterval(check, 30_000);
    const unsubDrive = subscribeDriveAuth((state) => {
      if (state.connected) {
        authWarnedRef.current = false;
        check();
      }
    });
    window.addEventListener('an-electric-security-changed', check);
    check();
    return () => {
      window.clearInterval(interval);
      unsubDrive();
      window.removeEventListener('an-electric-security-changed', check);
    };
  }, [maybeRunAutoBackup]);

  return null;
};
