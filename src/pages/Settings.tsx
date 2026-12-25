import React, { useEffect, useState } from 'react';
import { Save, Monitor, Smartphone, CheckCircle2, Palette, ShieldCheck, Lock, Mail, Cloud, Loader2 } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Language, PageId, ThemeMode } from '../types';
import { tx } from '../data/i18n';
import { ACCENT_THEMES, AccentThemeId, applyAccentTheme, getSavedAccentTheme } from '../utils/theme';
import { DesktopShortcutButton } from '../components/DesktopShortcutButton';
import {
  AutoLockMinutes,
  DEFAULT_DRIVE_BACKUP_FOLDER,
  generateSalt,
  getSecurityPrefs,
  hashPin,
  saveSecurityPrefs,
} from '../utils/security';
import { connectGoogleDrive, getDriveAccessToken, subscribeDriveAuth } from '../firebase';
import { ensureBackupFolder, mapDriveAuthErrorMessage } from '../utils/googleDrive';

interface SettingsPageProps {
  onNavigate?: (page: PageId) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onNavigate }) => {
  const { user, lang, settings, updateSettings, notify } = useShop();
  const [form, setForm] = useState({
    name: settings.name,
    nameBn: settings.nameBn,
    tagline: settings.tagline,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    currency: settings.currency,
    invoicePrefix: settings.invoicePrefix,
    taxRate: String(settings.taxRate || 0),
    defaultLowStock: String(settings.defaultLowStock || 5),
    footerText: settings.footerText,
    language: settings.language as Language,
    theme: settings.theme as ThemeMode,
  });
  const [saving, setSaving] = useState(false);
  const [accent, setAccent] = useState<AccentThemeId>(() => getSavedAccentTheme());

  const uid = user?.uid || '';
  const [secPrefs, setSecPrefs] = useState(() => getSecurityPrefs(uid));
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState(() => getSecurityPrefs(uid).recoveryEmail);
  const [driveConnected, setDriveConnected] = useState(() => Boolean(getDriveAccessToken()));
  const [driveConnecting, setDriveConnecting] = useState(false);

  useEffect(() => {
    const p = getSecurityPrefs(uid);
    setSecPrefs(p);
    setRecoveryEmail(p.recoveryEmail);
  }, [uid]);

  useEffect(() => {
    return subscribeDriveAuth((snap) => setDriveConnected(snap.connected));
  }, []);

  const handleConnectDrive = async () => {
    setDriveConnecting(true);
    try {
      const { accessToken, email } = await connectGoogleDrive();
      const prefs = getSecurityPrefs(uid);
      const folder = await ensureBackupFolder(
        accessToken,
        prefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER,
        prefs.driveFolderId
      );
      const updated = saveSecurityPrefs(uid, {
        driveFolderId: folder.id,
        driveFolderName: folder.name,
        lastDriveAccountEmail: email || user?.email || '',
        driveAutoBackupEnabled: true,
      });
      setSecPrefs(updated);
      notify(
        tx(
          lang,
          'Google Drive যুক্ত হয়েছে ও রাত ১০টায় অটো-ব্যাকআপ চালু হয়েছে!',
          'Google Drive connected & daily 10 PM auto-backup enabled!'
        )
      );
    } catch (err) {
      notify(mapDriveAuthErrorMessage(err, lang), 'error');
    } finally {
      setDriveConnecting(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      notify(tx(lang, 'পিন অবশ্যই ৪ থেকে ৬ সংখ্যার হতে হবে।', 'PIN must be 4 to 6 digits.'), 'error');
      return;
    }
    if (newPin !== confirmPin) {
      notify(tx(lang, 'দুইটি পিন এক নয়।', 'PINs do not match.'), 'error');
      return;
    }
    const salt = generateSalt();
    const hash = await hashPin(newPin, salt);
    const updated = saveSecurityPrefs(uid, { pinEnabled: true, pinSalt: salt, pinHash: hash });
    setSecPrefs(updated);
    setNewPin('');
    setConfirmPin('');
    notify(tx(lang, 'নিরাপত্তা পিন সফলভাবে চালু হয়েছে!', 'Security PIN enabled!'));
  };

  const handleDisablePin = () => {
    const updated = saveSecurityPrefs(uid, { pinEnabled: false, pinSalt: '', pinHash: '', autoLockMinutes: 0 });
    setSecPrefs(updated);
    notify(tx(lang, 'নিরাপত্তা পিন বন্ধ করা হয়েছে।', 'Security PIN disabled.'));
  };

  const handleAutoLockChange = (mins: AutoLockMinutes) => {
    const updated = saveSecurityPrefs(uid, { autoLockMinutes: mins });
    setSecPrefs(updated);
    notify(tx(lang, 'অটো-লক সময় আপডেট হয়েছে।', 'Auto-lock timer updated.'));
  };

  const handleSaveRecoveryEmail = () => {
    const clean = recoveryEmail.trim();
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      notify(tx(lang, 'সঠিক Gmail ঠিকানা দিন।', 'Enter a valid email address.'), 'error');
      return;
    }
    const updated = saveSecurityPrefs(uid, { recoveryEmail: clean });
    setSecPrefs(updated);
    notify(tx(lang, 'রিকভারি Gmail সংরক্ষিত হয়েছে!', 'Recovery Gmail saved!'));
  };

  useEffect(() => {
    setForm({
      name: settings.name,
      nameBn: settings.nameBn,
      tagline: settings.tagline,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      currency: settings.currency,
      invoicePrefix: settings.invoicePrefix,
      taxRate: String(settings.taxRate || 0),
      defaultLowStock: String(settings.defaultLowStock || 5),
      footerText: settings.footerText,
      language: settings.language,
      theme: settings.theme,
    });
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        name: form.name.trim() || 'AN Electric & Hardware',
        nameBn: form.nameBn.trim(),
        tagline: form.tagline.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        currency: form.currency.trim() || '৳',
        invoicePrefix: form.invoicePrefix.trim() || 'INV-',
        taxRate: Math.max(0, Math.min(100, Number(form.taxRate) || 0)),
        defaultLowStock: Math.max(0, Math.floor(Number(form.defaultLowStock) || 5)),
        footerText: form.footerText.trim(),
        language: form.language,
        theme: form.theme,
      });
      notify(tx(lang, 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে!', 'Settings saved successfully!'));
    } catch {
      notify(tx(lang, 'সেটিংস সংরক্ষণে সমস্যা হয়েছে।', 'Failed to save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
          {tx(lang, 'দোকান সেটিংস', 'Shop Settings')}
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          {tx(lang, 'দোকানের নাম, ঠিকানা, ইনভয়েস প্রিফিক্স ও ভাষা পরিবর্তন করুন।', 'Customize shop profile, address, invoice prefix, and preferences.')}
        </p>
      </div>

      {/* Connected Gmail Cross-Device Sync Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-[14px] font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{tx(lang, 'ক্লাউড ও ক্রস-ডিভাইস সিঙ্ক সক্রিয়', 'Cloud & Cross-Device Sync Active')}</span>
          </div>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              `সংযুক্ত Gmail: ${user?.email || '—'} — PC এবং মোবাইলে একই Gmail দিয়ে লগইন করলে সব ডাটা লাইভ সিঙ্ক থাকবে।`,
              `Connected Gmail: ${user?.email || '—'} — Log in with this same Gmail on desktop or mobile to see identical live data.`
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          <Monitor className="w-4 h-4 text-[#2563eb]" />
          <span className="text-[#ff6600]">⇄</span>
          <Smartphone className="w-4 h-4 text-emerald-600" />
        </div>
      </div>

      {/* Desktop Shortcut & App Install Card */}
      <DesktopShortcutButton variant="card" />

      {/* Professional Accent Theme Picker */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-[14px] font-bold text-slate-900 dark:text-white">
          <Palette className="w-4 h-4 text-[var(--brand-primary)]" />
          <span>{tx(lang, 'প্রফেশনাল কালার থিম নির্বাচন করুন', 'Choose Professional Accent Theme')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ACCENT_THEMES.map((t) => {
            const active = accent === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAccent(t.id);
                  applyAccentTheme(t.id);
                  notify(tx(lang, `${t.labelBn} থিম চালু হয়েছে!`, `${t.labelEn} applied!`));
                }}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-[var(--brand-primary)] bg-slate-50 dark:bg-slate-800/80 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex -space-x-1.5 shrink-0">
                    <span
                      className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 shadow-2xs"
                      style={{ backgroundColor: t.primary }}
                    />
                    <span
                      className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 shadow-2xs"
                      style={{ backgroundColor: t.cta }}
                    />
                  </div>
                  <span className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {lang === 'bn' ? t.labelBn : t.labelEn}
                  </span>
                </div>
                {active && <CheckCircle2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Security & Account Recovery Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{tx(lang, 'নিরাপত্তা, PIN লক ও অটো-লক', 'Security, PIN Lock & Auto-Lock')}</span>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
              secPrefs.pinEnabled
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}
          >
            {secPrefs.pinEnabled ? tx(lang, 'PIN সক্রিয়', 'PIN Active') : tx(lang, 'PIN বন্ধ', 'PIN Off')}
          </span>
        </div>

        <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="block text-[11.5px] font-semibold mb-1 text-slate-600 dark:text-slate-300">
              {secPrefs.pinEnabled ? tx(lang, 'নতুন PIN (৪–৬ সংখ্যা)', 'New PIN (4–6 digits)') : tx(lang, 'PIN সেট করুন (৪–৬ সংখ্যা)', 'Set PIN (4–6 digits)')}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tracking-widest"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold mb-1 text-slate-600 dark:text-slate-300">
              {tx(lang, 'PIN নিশ্চিত করুন', 'Confirm PIN')}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tracking-widest"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 h-10 px-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              {secPrefs.pinEnabled ? tx(lang, 'পরিবর্তন', 'Update') : tx(lang, 'চালু করুন', 'Enable')}
            </button>
            {secPrefs.pinEnabled && (
              <button
                type="button"
                onClick={handleDisablePin}
                className="h-10 px-3 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 text-[12.5px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                {tx(lang, 'বন্ধ', 'Off')}
              </button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-[11.5px] font-semibold mb-1 text-slate-600 dark:text-slate-300">
              {tx(lang, 'নিষ্ক্রিয় থাকলে অটো-লক (Idle Auto-Lock)', 'Idle Auto-Lock Timer')}
            </label>
            <select
              disabled={!secPrefs.pinEnabled}
              value={secPrefs.autoLockMinutes}
              onChange={(e) => handleAutoLockChange(Number(e.target.value) as AutoLockMinutes)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] disabled:opacity-50"
            >
              <option value={0}>{tx(lang, 'বন্ধ (শুধু ম্যানুয়াল লক)', 'Off (Manual only)')}</option>
              <option value={5}>{tx(lang, '৫ মিনিট পর অটো-লক', 'After 5 minutes')}</option>
              <option value={15}>{tx(lang, '১৫ মিনিট পর অটো-লক', 'After 15 minutes')}</option>
              <option value={30}>{tx(lang, '৩০ মিনিট পর অটো-লক', 'After 30 minutes')}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold mb-1 text-slate-600 dark:text-slate-300">
              {tx(lang, 'ব্যাকআপ রিকভারি Gmail', 'Backup Recovery Gmail')}
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 min-w-0">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="backup@gmail.com"
                  className="w-full bg-transparent text-[12.5px] focus:outline-none min-w-0"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveRecoveryEmail}
                className="h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-semibold shrink-0"
              >
                {tx(lang, 'সেভ', 'Save')}
              </button>
            </div>
          </div>
        </div>

        {/* Google Drive Auto-Backup Quick Link */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className={`w-4.5 h-4.5 shrink-0 ${driveConnected ? 'text-emerald-600' : 'text-[#2563eb]'}`} />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                {tx(lang, 'Google Drive অটো-ব্যাকআপ (রাত ১০:০০)', 'Google Drive Auto-Backup (10:00 PM)')}
              </div>
              <div className="text-[11.5px] text-slate-500 truncate">
                {driveConnected
                  ? tx(lang, `কানেক্টেড — ফোল্ডার: ${secPrefs.driveFolderName}`, `Connected — Folder: ${secPrefs.driveFolderName}`)
                  : tx(lang, 'কানেক্ট করলে ফোল্ডার তৈরি হয়ে প্রতিদিন রাত ১০টায় ব্যাকআপ হবে।', 'Connect to auto-create folder and back up daily at 10 PM.')}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!driveConnected && (
              <button
                type="button"
                onClick={() => void handleConnectDrive()}
                disabled={driveConnecting}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold disabled:opacity-60"
              >
                {driveConnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                {tx(lang, 'Google Drive যুক্ত করুন', 'Connect Google Drive')}
              </button>
            )}
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('backup')}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-[12px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {tx(lang, 'ব্যাকআপ সেটিংস', 'Manage')}
              </button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'দোকানের নাম (ইংরেজি)', 'Shop Name (English)')}</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'দোকানের নাম (বাংলা)', 'Shop Name (Bengali)')}</label>
            <input value={form.nameBn} onChange={(e) => setForm({ ...form, nameBn: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ঠিকানা', 'Address')}</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'মোবাইল নম্বর', 'Phone')}</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ইমেইল', 'Email')}</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ইনভয়েস প্রিফিক্স', 'Invoice Prefix')}</label>
            <input value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'মুদ্রা প্রতীক', 'Currency Symbol')}</label>
            <input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ডিফল্ট কম স্টক সীমা', 'Default Low Stock')}</label>
            <input type="number" min="0" value={form.defaultLowStock} onChange={(e) => setForm({ ...form, defaultLowStock: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ভ্যাট / ট্যাক্স (%)', 'Tax Rate (%)')}</label>
            <input type="number" min="0" max="100" step="0.1" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'ভাষা', 'Language')}</label>
            <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as Language })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              <option value="bn">বাংলা (Bengali)</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'থিম', 'Theme')}</label>
            <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as ThemeMode })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              <option value="light">{tx(lang, 'লাইট মোড', 'Light Mode')}</option>
              <option value="dark">{tx(lang, 'ডার্ক মোড', 'Dark Mode')}</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'রিসিট ফুটার মেসেজ', 'Receipt Footer Note')}</label>
            <input value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold transition-colors">
            <Save className="w-4 h-4" />
            {saving ? tx(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : tx(lang, 'সেটিংস সংরক্ষণ করুন', 'Save Settings')}
          </button>
        </div>
      </form>
    </section>
  );
};
