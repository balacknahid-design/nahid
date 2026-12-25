import React, { useState } from 'react';
import { MailCheck, RefreshCw, LogOut, Send, CheckCircle2 } from 'lucide-react';
import { resendVerificationEmail } from '../firebase';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';

export const VerifyEmailScreen: React.FC = () => {
  const { user, lang, signOut } = useShop();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleResend = async () => {
    setError('');
    setMsg('');
    setSending(true);
    try {
      await resendVerificationEmail();
      setMsg(
        tx(
          lang,
          'ভেরিফিকেশন ইমেইল আবার পাঠানো হয়েছে। ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।',
          'Verification email resent. Please check your inbox or spam folder.'
        )
      );
    } catch {
      setError(
        tx(
          lang,
          'ইমেইল পাঠাতে একটু সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
          'Could not resend email right now. Please try again shortly.'
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleRefresh = async () => {
    setError('');
    setMsg('');
    setChecking(true);
    try {
      await user?.reload();
      if (user?.emailVerified) {
        window.location.reload();
      } else {
        setError(
          tx(
            lang,
            'ইমেইল এখনো ভেরিফাই হয়নি। অনুগ্রহ করে ইমেইলের লিংকে ক্লিক করে আবার চেষ্টা করুন।',
            'Email is not verified yet. Please click the verification link in your email first.'
          )
        );
      }
    } catch {
      setError(tx(lang, 'স্ট্যাটাস চেক করা যায়নি।', 'Failed to refresh verification status.'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen auth-backdrop bg-[#f3f6fb] dark:bg-[#090f1d] flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-8 text-center shadow-xl space-y-5 animate-card-pop">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] flex items-center justify-center">
          <MailCheck className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {tx(lang, 'আপনার ইমেইল ভেরিফাই করুন', 'Verify your email address')}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-2">
            {tx(
              lang,
              `আমরা ${user?.email || 'আপনার ইমেইলে'} একটি ভেরিফিকেশন লিংক পাঠিয়েছি। নিরাপত্তার জন্য লিংকে ক্লিক করে অ্যাকাউন্ট সক্রিয় করুন।`,
              `We sent a verification link to ${user?.email || 'your email'}. Please confirm it to unlock your cloud shop data.`
            )}
          </p>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 text-left">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            onClick={handleRefresh}
            disabled={checking}
            className="w-full h-11 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {tx(lang, 'আমি ভেরিফাই করেছি (প্রবেশ করুন)', "I've verified — Continue")}
          </button>
          <button
            onClick={handleResend}
            disabled={sending}
            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            {sending
              ? tx(lang, 'পাঠানো হচ্ছে...', 'Sending...')
              : tx(lang, 'ভেরিফিকেশন ইমেইল আবার পাঠান', 'Resend verification email')}
          </button>
          <button
            onClick={signOut}
            className="w-full h-10 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            {tx(lang, 'অন্য অ্যাকাউন্টে লগইন / লগ আউট', 'Sign out & switch account')}
          </button>
        </div>
      </div>
    </div>
  );
};
