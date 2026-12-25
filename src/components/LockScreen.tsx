import React, { useEffect, useState } from 'react';
import { Lock, Unlock, Zap, LogOut, ShieldAlert, Settings } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { getSecurityPrefs, verifyPin } from '../utils/security';

interface LockScreenProps {
  onUnlock: () => void;
  onGoToSecurity?: () => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_SEC = 30;

export const LockScreen: React.FC<LockScreenProps> = ({ onUnlock, onGoToSecurity }) => {
  const { user, lang, settings, signOut } = useShop();
  const uid = user?.uid || '';
  const prefs = getSecurityPrefs(uid);

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const t = window.setInterval(() => {
      setCooldownLeft((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownLeft]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownLeft > 0) return;

    // If user hasn't configured a real PIN yet, allow instant unlock without faking security
    if (!prefs.pinEnabled) {
      onUnlock();
      return;
    }

    if (!pin.trim()) {
      setError(tx(lang, 'আপনার নিরাপত্তা পিন লিখুন।', 'Please enter your security PIN.'));
      return;
    }

    setChecking(true);
    setError('');
    try {
      const ok = await verifyPin(pin.trim(), prefs.pinHash, prefs.pinSalt);
      if (ok) {
        setAttempts(0);
        setPin('');
        onUnlock();
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        setPin('');
        if (nextAttempts >= MAX_ATTEMPTS) {
          setCooldownLeft(COOLDOWN_SEC);
          setAttempts(0);
          setError(
            tx(
              lang,
              `অনেকবার ভুল পিন দেওয়া হয়েছে! ${COOLDOWN_SEC} সেকেন্ড অপেক্ষা করুন।`,
              `Too many wrong attempts! Wait ${COOLDOWN_SEC}s.`
            )
          );
        } else {
          setError(
            tx(
              lang,
              `ভুল পিন! আর ${MAX_ATTEMPTS - nextAttempts} বার চেষ্টা করতে পারবেন।`,
              `Incorrect PIN! ${MAX_ATTEMPTS - nextAttempts} attempts remaining.`
            )
          );
        }
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <form
        onSubmit={handleUnlock}
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 text-center shadow-2xl space-y-3"
      >
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff7a1a] to-[#ff5500] text-white flex items-center justify-center mx-auto shadow-md">
          <Zap className="w-6 h-6 fill-white" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? settings.nameBn || settings.name : settings.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-center gap-1.5 truncate">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{user?.displayName || user?.email}</span>
          </p>
        </div>

        {prefs.pinEnabled ? (
          <>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={6}
              disabled={cooldownLeft > 0 || checking}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder={tx(lang, '৪–৬ সংখ্যার পিন দিন', 'Enter 4–6 digit PIN')}
              className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center tracking-[0.45em] text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#2563eb]/30 disabled:opacity-50"
            />
            {error && (
              <p className="text-[12px] text-rose-600 font-medium flex items-center justify-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}
            <button
              type="submit"
              disabled={cooldownLeft > 0 || checking}
              className="w-full h-11 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Unlock className="w-4 h-4" />
              {cooldownLeft > 0
                ? tx(lang, `অপেক্ষা করুন (${cooldownLeft}s)`, `Wait (${cooldownLeft}s)`)
                : checking
                  ? tx(lang, 'যাচাই হচ্ছে...', 'Verifying...')
                  : tx(lang, 'আনলক করুন', 'Unlock Dashboard')}
            </button>

            <button
              type="button"
              onClick={async () => {
                await signOut();
                onUnlock();
              }}
              className="w-full pt-2 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-rose-600 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {tx(
                lang,
                'পিন ভুলে গেছেন? লগআউট করে Gmail দিয়ে ঢুকুন',
                'Forgot PIN? Sign out & verify with Gmail'
              )}
            </button>
          </>
        ) : (
          <div className="space-y-3 pt-1">
            <p className="text-[12.5px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
              {tx(
                lang,
                'এখনো কোনো নিরাপত্তা পিন সেট করা হয়নি। পিন সেট করলে কর্মচারী বা অন্য কেউ আপনার পিসি খুলতে পারবে না।',
                'No security PIN is configured yet. Set a 4–6 digit PIN in Settings to protect this screen.'
              )}
            </p>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Unlock className="w-4 h-4" />
              {tx(lang, 'ড্যাশবোর্ডে ফিরুন', 'Unlock Dashboard')}
            </button>
            {onGoToSecurity && (
              <button
                type="button"
                onClick={() => {
                  onUnlock();
                  onGoToSecurity();
                }}
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
              >
                <Settings className="w-3.5 h-3.5" />
                {tx(lang, 'এখনই PIN সেট করুন', 'Set a PIN Now')}
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
};
