import React, { useEffect, useState } from 'react';
import {
  DatabaseBackup,
  Download,
  Upload,
  ShieldCheck,
  Lock,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Copy,
  KeyRound,
  Save,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { downloadTextFile } from '../utils/format';
import { copyTextSafely } from '../utils/exportCsv';
import {
  collectLocalShopData,
  decryptBackupJson,
  encryptBackupJson,
  EncryptedBackupEnvelope,
  getDaysSinceBackup,
  getSecurityPrefs,
  isEncryptedBackup,
  restoreLocalShopData,
  saveSecurityPrefs,
} from '../utils/security';
import { buildFullBackupPayload, createBackupFilename } from '../utils/googleDrive';
import { GoogleDriveBackupCard } from '../components/GoogleDriveBackupCard';

export const BackupRestore: React.FC = () => {
  const {
    user,
    lang,
    settings,
    products,
    totalProductCount,
    categories,
    suppliers,
    customers,
    invoices,
    purchases,
    expenses,
    warranties,
    transactions,
    restoreFromBackup,
    notify,
  } = useShop();

  const uid = user?.uid || '';
  const [restoring, setRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<{ done: number; total: number } | null>(null);
  const [encryptEnabled, setEncryptEnabled] = useState(false);
  const [backupPassword, setBackupPassword] = useState('');
  const [pendingEncrypted, setPendingEncrypted] = useState<EncryptedBackupEnvelope | null>(null);
  const [decryptPassword, setDecryptPassword] = useState('');
  const [decryptError, setDecryptError] = useState('');

  const [lastBackupIso, setLastBackupIso] = useState(() => getSecurityPrefs(uid).lastBackupIso);
  const [recoveryEmail, setRecoveryEmail] = useState(() => getSecurityPrefs(uid).recoveryEmail);

  useEffect(() => {
    const sync = () => {
      const p = getSecurityPrefs(uid);
      setLastBackupIso(p.lastBackupIso);
      setRecoveryEmail(p.recoveryEmail);
    };
    sync();
    window.addEventListener('an-electric-security-changed', sync);
    return () => window.removeEventListener('an-electric-security-changed', sync);
  }, [uid]);

  const localSummary = collectLocalShopData(uid);
  const daysAgo = getDaysSinceBackup(lastBackupIso);

  const handleSaveRecoveryEmail = () => {
    const clean = recoveryEmail.trim();
    if (clean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      notify(tx(lang, 'সঠিক Gmail ঠিকানা লিখুন।', 'Enter a valid email address.'), 'error');
      return;
    }
    saveSecurityPrefs(uid, { recoveryEmail: clean });
    notify(tx(lang, 'রিকভারি Gmail সংরক্ষিত হয়েছে!', 'Recovery Gmail saved!'));
  };

  const handleDownloadBackup = async () => {
    if (encryptEnabled && backupPassword.length < 4) {
      notify(
        tx(lang, 'এনক্রিপ্টেড ব্যাকআপের জন্য অন্তত ৪ অক্ষরের পাসওয়ার্ড দিন।', 'Enter a password of at least 4 characters.'),
        'error'
      );
      return;
    }

    const rawPayload = buildFullBackupPayload({
      uid,
      primaryEmail: user?.email || '',
      recoveryEmail,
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

    try {
      const filename = createBackupFilename({ encrypted: encryptEnabled, auto: false });
      if (encryptEnabled) {
        const encrypted = await encryptBackupJson(rawPayload, backupPassword);
        downloadTextFile(
          filename,
          JSON.stringify(encrypted, null, 2),
          'application/json'
        );
        setBackupPassword('');
        notify(
          tx(
            lang,
            'পাসওয়ার্ড-সুরক্ষিত (Encrypted) সম্পূর্ণ ব্যাকআপ ডাউনলোড হয়েছে!',
            'Password-encrypted full backup downloaded!'
          )
        );
      } else {
        downloadTextFile(
          filename,
          JSON.stringify(rawPayload, null, 2),
          'application/json'
        );
        notify(tx(lang, 'সম্পূর্ণ All-Data JSON ব্যাকআপ ডাউনলোড হয়েছে।', 'Complete All-Data JSON backup downloaded.'));
      }
      const nowIso = new Date().toISOString();
      saveSecurityPrefs(uid, { lastBackupIso: nowIso });
      setLastBackupIso(nowIso);
    } catch {
      notify(tx(lang, 'ব্যাকআপ তৈরি করতে সমস্যা হয়েছে।', 'Failed to create backup.'), 'error');
    }
  };

  const runFullRestore = async (parsed: Record<string, unknown>) => {
    setRestoring(true);
    setRestoreProgress({ done: 0, total: 0 });
    try {
      await restoreFromBackup(parsed, (done, total) => setRestoreProgress({ done, total }));
      const localCount = restoreLocalShopData(uid, parsed);
      notify(
        tx(
          lang,
          `সব ডাটা সফলভাবে রিস্টোর হয়েছে! (লোকাল রেকর্ড: ${localCount})`,
          `All shop records restored! (Local records: ${localCount})`
        )
      );
    } catch {
      notify(tx(lang, 'রিস্টোর করতে সমস্যা হয়েছে। ফাইলটি চেক করুন।', 'Restore failed. Please check the file.'), 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (isEncryptedBackup(parsed)) {
        setPendingEncrypted(parsed);
        setDecryptPassword('');
        setDecryptError('');
        e.target.value = '';
        return;
      }
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
      await runFullRestore(parsed as Record<string, unknown>);
    } catch {
      notify(tx(lang, 'ব্যাকআপ ফাইলটি সঠিক JSON নয়।', 'Invalid JSON backup file.'), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleDecryptAndRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncrypted) return;
    setDecryptError('');
    try {
      const decrypted = await decryptBackupJson(pendingEncrypted, decryptPassword);
      setPendingEncrypted(null);
      setDecryptPassword('');
      await runFullRestore(decrypted);
    } catch {
      setDecryptError(
        tx(lang, 'পাসওয়ার্ড ভুল হয়েছে! সঠিক পাসওয়ার্ড দিন।', 'Wrong password! Please try again.')
      );
    }
  };

  const handleCopyRecoverySteps = async () => {
    const text = [
      `AN Electric & Hardware — Emergency Gmail Recovery Guide`,
      `Primary Gmail: ${user?.email || '—'}`,
      `Backup Recovery Gmail: ${recoveryEmail || 'Not set yet'}`,
      `Last Full Backup: ${lastBackupIso ? new Date(lastBackupIso).toLocaleString() : 'Never'}`,
      ``,
      `1. Enable 2-Step Verification (2FA) on Google Account.`,
      `2. Save 10 Google Backup Codes offline.`,
      `3. Download a Password-Encrypted JSON backup weekly & save it to your Backup Gmail's Google Drive / USB.`,
      `4. If Primary Gmail is ever lost/hacked: Login with a new Gmail -> Open "Backup & Restore" -> Upload JSON file (enter password if encrypted). All shop data returns immediately.`,
    ].join('\n');
    const ok = await copyTextSafely(text);
    if (ok) notify(tx(lang, 'রিকভারি গাইড কপি হয়েছে!', 'Recovery guide copied!'));
  };

  const coverageCards = [
    { label: tx(lang, 'পণ্য', 'Products'), count: Math.max(products.length, totalProductCount) },
    { label: tx(lang, 'ইনভয়েস', 'Invoices'), count: invoices.length },
    { label: tx(lang, 'ক্রেতা ও বাকি', 'Customers'), count: customers.length },
    { label: tx(lang, 'সরবরাহকারী', 'Suppliers'), count: suppliers.length },
    { label: tx(lang, 'ক্রয় (PO)', 'Purchases'), count: purchases.length },
    { label: tx(lang, 'খরচ', 'Expenses'), count: expenses.length },
    { label: tx(lang, 'ওয়ারেন্টি', 'Warranties'), count: warranties.length },
    { label: tx(lang, 'ক্যাশবুক', 'Cashbook'), count: transactions.length },
    { label: tx(lang, 'মিস্ত্রি তালিকা', 'Electricians'), count: localSummary.electricians.length },
    { label: tx(lang, 'কোটেশন', 'Quotations'), count: localSummary.quotations.length },
    { label: tx(lang, 'ক্লোজিং লগ', 'Day Closings'), count: localSummary.closingHistory.length },
    { label: tx(lang, 'ক্যাটাগরি', 'Categories'), count: categories.length },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'অল-ডাটা ব্যাকআপ ও Gmail রিকভারি ভল্ট', 'All-Data Backup & Recovery Vault')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'আপনার Primary Gmail নষ্ট বা হ্যাক হলেও দোকানের সব হিসাব নিরাপদে ফিরে পাওয়ার পূর্ণ ব্যবস্থা।',
              'Complete encrypted backup & recovery system so your shop records are always safe.'
            )}
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12px] font-semibold border ${
            daysAgo !== null && daysAgo <= 7
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
          }`}
        >
          {daysAgo !== null && daysAgo <= 7 ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>
            {daysAgo === null
              ? tx(lang, 'এখনো ব্যাকআপ নেওয়া হয়নি', 'No backup taken yet')
              : daysAgo === 0
                ? tx(lang, 'আজ ব্যাকআপ নেওয়া হয়েছে', 'Backed up today')
                : tx(lang, `${daysAgo} দিন আগে ব্যাকআপ নেওয়া হয়েছে`, `Last backup: ${daysAgo}d ago`)}
          </span>
        </div>
      </div>

      {/* Coverage Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {coverageCards.map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 text-center"
          >
            <div className="text-[19px] font-bold tabular-nums text-slate-900 dark:text-white">
              {item.count.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Google Drive Folder & Daily 10 PM Auto-Backup */}
      <GoogleDriveBackupCard
        encryptEnabled={encryptEnabled}
        backupPassword={backupPassword}
        onClearPassword={() => setBackupPassword('')}
        onRestoreParsed={runFullRestore}
        onEncryptedFileSelected={(env) => {
          setPendingEncrypted(env);
          setDecryptPassword('');
          setDecryptError('');
        }}
        restoring={restoring}
      />

      {/* Export / Restore Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              {tx(lang, 'সম্পূর্ণ ডাটাবেস ব্যাকআপ (ক্লাউড + লোকাল)', 'Full Database Snapshot (Cloud + Local)')}
            </h2>
            <p className="text-[12.5px] text-slate-500">
              {tx(
                lang,
                'পণ্য, ইনভয়েস, বাকি, ক্যাশবুক, ক্রয়, খরচ, ওয়ারেন্টি, মিস্ত্রি কমিশন, কোটেশন ও ক্লোজিং লগ — সব এক ফাইলে!',
                'Products, invoices, dues, cashbook, purchases, expenses, warranties, electricians, quotes & closings in one file.'
              )}
            </p>
          </div>
        </div>

        {/* Optional Password Encryption */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={encryptEnabled}
              onChange={(e) => setEncryptEnabled(e.target.checked)}
              className="w-4 h-4 rounded accent-[#2563eb]"
            />
            <Lock className="w-4 h-4 text-[#2563eb] shrink-0" />
            <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              {tx(
                lang,
                'পাসওয়ার্ড দিয়ে ব্যাকআপ ফাইল লক করুন (AES-256 Encryption)',
                'Protect backup file with a password (AES-256 Encryption)'
              )}
            </span>
          </label>
          {encryptEnabled && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pl-6">
              <input
                type="password"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder={tx(lang, 'শক্তিশালী পাসওয়ার্ড দিন (কমপক্ষে ৪ অক্ষর)', 'Strong password (min 4 chars)')}
                className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/25"
              />
              <span className="text-[11px] text-amber-700 dark:text-amber-300">
                {tx(lang, 'পাসওয়ার্ডটি মনে রাখুন বা খাতায় লিখুন!', 'Write this password down safely!')}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            {encryptEnabled
              ? tx(lang, 'এনক্রিপ্টেড ব্যাকআপ ডাউনলোড', 'Download Encrypted Backup')
              : tx(lang, 'সম্পূর্ণ ব্যাকআপ ডাউনলোড করুন', 'Download Full JSON Backup')}
          </button>
          <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <Upload className="w-4 h-4" />
            {restoring ? tx(lang, 'রিস্টোর হচ্ছে...', 'Restoring...') : tx(lang, 'ব্যাকআপ ফাইল রিস্টোর করুন', 'Restore from Backup')}
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreFile}
              className="hidden"
              disabled={restoring}
            />
          </label>
        </div>

        {pendingEncrypted && (
          <form
            onSubmit={handleDecryptAndRestore}
            className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-4 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-[13px] font-bold text-blue-900 dark:text-blue-200">
              <KeyRound className="w-4 h-4" />
              <span>
                {tx(
                  lang,
                  'এটি একটি পাসওয়ার্ড-লকড ব্যাকআপ ফাইল — রিস্টোর করতে পাসওয়ার্ড দিন',
                  'This backup is encrypted — enter password to restore'
                )}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                required
                value={decryptPassword}
                onChange={(e) => setDecryptPassword(e.target.value)}
                placeholder={tx(lang, 'ব্যাকআপ পাসওয়ার্ড লিখুন', 'Enter backup password')}
                className="flex-1 h-10 px-3.5 rounded-xl border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 text-[13px]"
              />
              <button
                type="submit"
                disabled={restoring}
                className="h-10 px-4 rounded-xl bg-[#2563eb] text-white text-[13px] font-semibold hover:bg-[#1d4ed8]"
              >
                {tx(lang, 'আনলক ও রিস্টোর', 'Unlock & Restore')}
              </button>
              <button
                type="button"
                onClick={() => setPendingEncrypted(null)}
                className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-[12.5px] font-medium"
              >
                {tx(lang, 'বাতিল', 'Cancel')}
              </button>
            </div>
            {decryptError && <p className="text-[12px] text-rose-600 font-medium">{decryptError}</p>}
          </form>
        )}

        {restoreProgress && restoreProgress.total > 0 && (
          <div className="pt-2 space-y-1.5">
            <div className="flex justify-between text-[12px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              <span>{tx(lang, 'রিস্টোর অগ্রগতি', 'Restore progress')}</span>
              <span>
                {restoreProgress.done.toLocaleString()} / {restoreProgress.total.toLocaleString()} (
                {Math.round((restoreProgress.done / restoreProgress.total) * 100)}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#2563eb] transition-all duration-200"
                style={{ width: `${Math.round((restoreProgress.done / restoreProgress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Recovery Gmail & Checklist Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'ব্যাকআপ রিকভারি Gmail ও নিরাপত্তা গাইড', 'Recovery Gmail & Safety Checklist')}
              </h2>
              <p className="text-[12px] text-slate-500">
                {tx(lang, `বর্তমান মূল Gmail: ${user?.email || '—'}`, `Primary Gmail: ${user?.email || '—'}`)}
              </p>
            </div>
          </div>
          <button
            onClick={handleCopyRecoverySteps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[12px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            {tx(lang, 'গাইড কপি', 'Copy Guide')}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="email"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder={tx(lang, 'দ্বিতীয় বিশ্বস্ত Gmail (যেমন: backup@gmail.com)', 'Trusted backup Gmail (e.g. backup@gmail.com)')}
              className="w-full bg-transparent text-[13px] focus:outline-none"
            />
          </div>
          <button
            onClick={handleSaveRecoveryEmail}
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Save className="w-4 h-4" />
            {tx(lang, 'সংরক্ষণ', 'Save')}
          </button>
        </div>

        <ul className="space-y-2 text-[12.5px] text-slate-600 dark:text-slate-300 pt-1">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              {tx(
                lang,
                'Google অ্যাকাউন্টে 2-Step Verification (2FA) চালু করুন এবং ১০টি Backup Code খাতায় লিখে রাখুন।',
                'Enable Google 2-Step Verification (2FA) and write down your 10 Google Backup Codes.'
              )}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              {tx(
                lang,
                'সপ্তাহে ১ বার পাসওয়ার্ড-সুরক্ষিত JSON ব্যাকআপ ডাউনলোড করে আপনার দ্বিতীয় Gmail-এর Google Drive বা পেনড্রাইভে রাখুন।',
                'Once a week, save an encrypted JSON backup to your second Gmail Drive or a USB drive.'
              )}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              {tx(
                lang,
                'মূল Gmail কখনো নষ্ট বা হ্যাক হলে: নতুন Gmail দিয়ে লগইন করে "ব্যাকআপ ফাইল রিস্টোর করুন" বাটনে ফাইলটি আপলোড দিলেই সব ডাটা ফিরে পাবেন।',
                'If your primary Gmail is ever lost: sign in with a new Gmail and upload the saved backup file here to restore everything.'
              )}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};
