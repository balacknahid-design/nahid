import React, { useState } from 'react';
import {
  Zap,
  ArrowRight,
  Boxes,
  ReceiptText,
  BarChart3,
  Globe,
  Smartphone,
  Monitor,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Database,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  registerWithEmail,
  resetUserPassword,
  signInWithEmail,
  signInWithGoogle,
} from '../firebase';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';

function GoogleGIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export const LoginScreen: React.FC = () => {
  const { lang, setLanguage } = useShop();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    switch (code) {
      case 'auth/popup-blocked':
        return tx(
          lang,
          'ব্রাউজার পপ-আপ ব্লক করেছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।',
          'Popup was blocked by your browser. Please allow popups and try again.'
        );
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return tx(lang, 'Google সাইন-ইন বাতিল করা হয়েছে।', 'Google sign-in was cancelled.');
      case 'auth/email-already-in-use':
        return tx(
          lang,
          'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।',
          'This email is already registered. Please sign in instead.'
        );
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return tx(
          lang,
          'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।',
          'Invalid email or password. Please try again.'
        );
      case 'auth/weak-password':
        return tx(
          lang,
          'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।',
          'Password must be at least 6 characters long.'
        );
      case 'auth/invalid-email':
        return tx(lang, 'সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.');
      case 'auth/too-many-requests':
        return tx(
          lang,
          'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
          'Too many attempts. Please wait a moment and try again.'
        );
      case 'auth/operation-not-allowed':
        return tx(
          lang,
          'ইমেইল/পাসওয়ার্ড লগইন বর্তমানে সক্রিয় নেই। অনুগ্রহ করে Google দিয়ে লগইন করুন।',
          'Email/password login is currently disabled. Please continue with Google.'
        );
      default:
        return err instanceof Error
          ? err.message
          : tx(lang, 'প্রবেশ করতে সমস্যা হয়েছে।', 'Authentication failed.');
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setSuccessMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (mode === 'reset') {
      if (!email.trim()) {
        setError(tx(lang, 'আপনার ইমেইল ঠিকানা লিখুন।', 'Enter your email address.'));
        return;
      }
      setLoading(true);
      try {
        await resetUserPassword(email);
        setSuccessMsg(
          tx(
            lang,
            'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইনবক্স/স্প্যাম চেক করুন।',
            'Password reset link sent to your email. Please check your inbox or spam folder.'
          )
        );
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'register') {
      if (password.length < 6) {
        setError(tx(lang, 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'));
        return;
      }
      if (password !== confirmPassword) {
        setError(tx(lang, 'পাসওয়ার্ড দুইটি এক নয়।', 'Passwords do not match.'));
        return;
      }
      setLoading(true);
      try {
        await registerWithEmail(name, email, password);
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    // Login mode
    setLoading(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: 'login' | 'register' | 'reset') => {
    setMode(next);
    setError('');
    setSuccessMsg('');
  };

  return (
    <div className="min-h-screen auth-backdrop bg-[#f3f6fb] dark:bg-[#090f1d] flex flex-col">
      <header className="flex items-center justify-between px-5 sm:px-8 py-4 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ff7a1a] to-[#ff5200] text-white flex items-center justify-center shadow-md shadow-orange-500/20 animate-zap-glow">
            <Zap className="w-5 h-5 fill-white" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-bold text-slate-900 dark:text-white">
              {tx(lang, 'এ এন ইলেকট্রিক এন্ড হার্ডওয়্যার', 'AN Electric & Hardware')}
            </div>
            <div className="text-[12px] text-[#ff6600] font-medium">
              {tx(lang, 'স্মার্ট শপ ও ইনভেন্টরি ম্যানেজার', 'Smart Shop & Inventory Suite')}
            </div>
          </div>
        </div>
        <button
          onClick={() => setLanguage(lang === 'bn' ? 'en' : 'bn')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-2xs transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
          {lang === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-8 sm:py-12">
        <section className="max-w-5xl w-full grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left brand presentation */}
          <div className="lg:col-span-6 space-y-6 animate-page-enter">
            <h1 className="text-3xl sm:text-[40px] font-extrabold text-slate-900 dark:text-white leading-[1.18] tracking-tight [text-wrap:balance]">
              {tx(
                lang,
                'আপনার ইলেকট্রিক ও হার্ডওয়্যার দোকানের সম্পূর্ণ আধুনিক হিসাব',
                'Modern command center for your electric & hardware business'
              )}
            </h1>
            <p className="text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              {tx(
                lang,
                'একই Google (Gmail) অ্যাকাউন্টে পিসি ও মোবাইলে লগইন করুন—৫০,০০০+ পণ্য, POS বিলিং, বাকি খাতা, সরবরাহকারী, ওয়ারেন্টি ও স্মার্ট AI পরামর্শ সবসময় লাইভ সিঙ্কে থাকবে।',
                'Sign in with one Google (Gmail) account across PC and mobile—manage 50,000+ products, fast POS billing, customer dues, warranties, and Smart Business AI in real time.'
              )}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              {[
                {
                  icon: Database,
                  color: 'text-[#2563eb] bg-blue-50 dark:bg-blue-950/60',
                  title: tx(lang, '৫০,০০০+ পণ্য সক্ষমতা', '50,000+ SKU Capacity'),
                  sub: tx(lang, 'বাল্ক CSV ও দ্রুত সার্চ', 'Bulk CSV & fast search'),
                },
                {
                  icon: ReceiptText,
                  color: 'text-[#ff6600] bg-orange-50 dark:bg-orange-950/60',
                  title: tx(lang, 'দ্রুত POS ও বারকোড', 'Fast POS & Barcode'),
                  sub: tx(lang, 'খুচরা ও পাইকারি বিল', 'Retail & wholesale billing'),
                },
                {
                  icon: Sparkles,
                  color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60',
                  title: tx(lang, 'স্মার্ট বিজনেস AI', 'Smart Business AI'),
                  sub: tx(lang, 'বাংলাদেশ বাজার বিশ্লেষণ', 'Live shop insights'),
                },
                {
                  icon: BarChart3,
                  color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60',
                  title: tx(lang, 'লাভ, খরচ ও বাকি', 'Profit & Due Ledger'),
                  sub: tx(lang, 'অটো হিসাব ও রিপোর্ট', 'Auto reports & exports'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs card-hover"
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2.5 ${item.color}`}>
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.sub}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-[12.5px] text-slate-600 dark:text-slate-300 shadow-2xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Monitor className="w-4 h-4 text-[#2563eb]" />
                {tx(lang, 'ডেস্কটপ', 'Desktop')}
              </span>
              <span className="text-[#ff6600] font-bold">⇄</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                {tx(lang, 'মোবাইল', 'Mobile')}
              </span>
              <span className="text-slate-400 hidden sm:inline">
                · {tx(lang, 'রিয়েল-টাইম ক্লাউড সিঙ্ক', 'Real-time cloud sync')}
              </span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 animate-card-pop">
            {/* Login / Register Segmented Tabs */}
            {mode !== 'reset' && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-xl text-[13.5px] font-bold transition-all ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'লগইন (Sign In)', 'Sign In')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`h-10 rounded-xl text-[13.5px] font-bold transition-all ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'রেজিস্টার (Register)', 'Register')}
                </button>
              </div>
            )}

            <div className="mb-5">
              <h2 className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
                {mode === 'login'
                  ? tx(lang, 'আপনার দোকানে স্বাগতম', 'Welcome back')
                  : mode === 'register'
                    ? tx(lang, 'নতুন অ্যাকাউন্ট তৈরি করুন', 'Create your shop account')
                    : tx(lang, 'পাসওয়ার্ড রিসেট করুন', 'Reset your password')}
              </h2>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'login'
                  ? tx(
                      lang,
                      'Google বা ইমেইল দিয়ে প্রবেশ করে দোকানের সব হিসাব পরিচালনা করুন।',
                      'Sign in with Google or email to access your live shop dashboard.'
                    )
                  : mode === 'register'
                    ? tx(
                        lang,
                        'এক ক্লিকে Google (Gmail) দিয়ে রেজিস্টার করুন অথবা ইমেইল ব্যবহার করুন।',
                        'Register instantly with Google (Gmail) or your email address.'
                      )
                    : tx(
                        lang,
                        'আপনার নিবন্ধিত ইমেইল লিখুন—আমরা রিসেট লিংক পাঠিয়ে দেবো।',
                        'Enter your email address and we will send a reset link.'
                      )}
              </p>
            </div>

            {/* Primary Google Login / Register Button */}
            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={googleLoading || loading}
                  className="w-full flex items-center justify-center gap-3 h-12 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white text-[14px] font-bold transition-all shadow-2xs disabled:opacity-60"
                >
                  <GoogleGIcon />
                  <span>
                    {googleLoading
                      ? tx(lang, 'সংযুক্ত হচ্ছে...', 'Connecting to Google...')
                      : mode === 'register'
                        ? tx(lang, 'Google (Gmail) দিয়ে রেজিস্টার করুন', 'Sign up with Google (Gmail)')
                        : tx(lang, 'Google (Gmail) দিয়ে লগইন করুন', 'Continue with Google (Gmail)')}
                  </span>
                </button>

                <div className="relative my-5 flex items-center justify-center">
                  <div className="absolute inset-x-0 border-t border-slate-200 dark:border-slate-800" />
                  <span className="relative px-3 bg-white dark:bg-slate-900 text-[11.5px] font-medium text-slate-400">
                    {tx(lang, 'অথবা ইমেইল দিয়ে', 'OR WITH EMAIL')}
                  </span>
                </div>
              </>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-[12.5px] text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-[12.5px] text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {tx(lang, 'মালিকের নাম / দোকানের নাম', 'Owner / Full Name')}
                  </label>
                  <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-[#2563eb]/25 focus-within:border-[#2563eb]">
                    <User className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={tx(lang, 'যেমন: বালক নাহিদ', 'e.g., Balack Nahid')}
                      className="w-full bg-transparent text-[13.5px] focus:outline-none text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {tx(lang, 'ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-[#2563eb]/25 focus-within:border-[#2563eb]">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full bg-transparent text-[13.5px] focus:outline-none text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                      {tx(lang, 'পাসওয়ার্ড', 'Password')}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-[11.5px] font-semibold text-[#2563eb] hover:underline"
                      >
                        {tx(lang, 'পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?')}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-[#2563eb]/25 focus-within:border-[#2563eb]">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-transparent text-[13.5px] focus:outline-none text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {tx(lang, 'পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Password')}
                  </label>
                  <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-[#2563eb]/25 focus-within:border-[#2563eb]">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-transparent text-[13.5px] focus:outline-none text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full flex items-center justify-center gap-2 h-12 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-60 text-white text-[14px] font-bold transition-colors shadow-sm mt-2"
              >
                <span>
                  {loading
                    ? tx(lang, 'অপেক্ষা করুন...', 'Please wait...')
                    : mode === 'login'
                      ? tx(lang, 'ইমেইল দিয়ে লগইন করুন', 'Sign In with Email')
                      : mode === 'register'
                        ? tx(lang, 'নতুন অ্যাকাউন্ট খুলুন', 'Create Account')
                        : tx(lang, 'রিসেট লিংক পাঠান', 'Send Reset Link')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full text-center text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:underline pt-1"
                >
                  {tx(lang, '← লগইন পেজে ফিরে যান', '← Back to Sign In')}
                </button>
              )}
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11.5px] text-slate-400 dark:text-slate-500">
              <div className="flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-[#ff6600] shrink-0" />
                <span>AN Electric &amp; Hardware · সিলেট</span>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryOpen(true)}
                className="inline-flex items-center gap-1 font-semibold text-[#2563eb] hover:underline"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {tx(lang, 'Gmail হারালে রিকভারি?', 'Lost Gmail recovery?')}
              </button>
            </div>
          </div>
        </section>
      </main>

      {recoveryOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                  {tx(lang, 'Gmail নষ্ট বা হারিয়ে গেলে কী করবেন?', 'Lost or hacked Gmail recovery')}
                </h3>
              </div>
              <button
                onClick={() => setRecoveryOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-[13px] text-slate-600 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
              <li>
                {tx(
                  lang,
                  'প্রথমে যেকোনো নতুন একটি Google (Gmail) অ্যাকাউন্ট দিয়ে এখানে সাইন-ইন করুন।',
                  'First, sign in here using a new Google (Gmail) account.'
                )}
              </li>
              <li>
                {tx(
                  lang,
                  'বাম মেনু থেকে "ব্যাকআপ ও রিস্টোর" (Backup & Restore) পেজে যান।',
                  'Open "Backup & Restore" from the menu.'
                )}
              </li>
              <li>
                {tx(
                  lang,
                  'আপনার সংরক্ষিত JSON ব্যাকআপ ফাইলটি আপলোড দিন (পাসওয়ার্ড লক করা থাকলে পাসওয়ার্ড দিন)।',
                  'Upload your saved JSON backup file (enter password if encrypted).'
                )}
              </li>
              <li>
                {tx(
                  lang,
                  'সব পণ্য, ক্রেতার বাকি, ইনভয়েস, সরবরাহকারী, খরচ, মিস্ত্রি কমিশন ও কোটেশন সঙ্গে সঙ্গে ফিরে আসবে!',
                  'All products, dues, invoices, suppliers, expenses, commissions & quotes will return immediately!'
                )}
              </li>
            </ol>
            <button
              onClick={() => setRecoveryOpen(false)}
              className="w-full h-11 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold"
            >
              {tx(lang, 'বুঝেছি', 'Got it')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
