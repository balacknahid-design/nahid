import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  RotateCcw,
  Copy,
  Check,
  Zap,
  AlertTriangle,
  Square,
  RefreshCw,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { copyTextSafely } from '../utils/exportCsv';
import { collectLocalShopData } from '../utils/security';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
  promptForRetry?: string;
}

const mkId = () => `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

// Safe inline markdown renderer (bold **text** and inline `code`, zero dangerouslySetInnerHTML)
function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <React.Fragment key={i}>
        {segments.map((seg, j) => {
          if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
            return (
              <strong key={j} className="font-bold">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
            return (
              <code
                key={j}
                className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700/80 font-mono text-[12px]"
              >
                {seg.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={j}>{seg}</React.Fragment>;
        })}
        {i < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const SmartAI: React.FC = () => {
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
    notify,
  } = useShop();

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<'checking' | 'ready' | 'missing_key' | 'offline'>('checking');
  const [promptTab, setPromptTab] = useState<'business' | 'guide'>('business');
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('health'))))
      .then((data: { aiReady?: boolean }) => {
        if (!active) return;
        setAiStatus(data.aiReady ? 'ready' : 'missing_key');
      })
      .catch(() => {
        if (active) setAiStatus('offline');
      });
    return () => {
      active = false;
      abortRef.current?.abort();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const shopSnapshot = useMemo(() => {
    const outOfStock = products
      .filter((p) => p.stock === 0)
      .slice(0, 12)
      .map((p) => ({ name: p.name, sku: p.sku, supplier: p.supplierName || '—', min: p.minStock }));
    const lowStock = products
      .filter((p) => p.stock > 0 && p.stock <= p.minStock)
      .slice(0, 12)
      .map((p) => ({
        name: p.name,
        sku: p.sku,
        stock: p.stock,
        min: p.minStock,
        unit: p.unit,
        supplier: p.supplierName || '—',
      }));
    const topValueProducts = [...products]
      .sort((a, b) => b.salePrice * b.stock - a.salePrice * a.stock)
      .slice(0, 8)
      .map((p) => ({
        name: p.name,
        stock: p.stock,
        cost: p.purchasePrice,
        sale: p.salePrice,
        marginPct: p.salePrice > 0 ? Math.round(((p.salePrice - p.purchasePrice) / p.salePrice) * 100) : 0,
      }));
    const validInv = invoices.filter((i) => i.status !== 'cancelled');
    const totalSales = validInv.reduce((s, i) => s + i.total, 0);
    const totalCogs = validInv.reduce(
      (s, i) => s + (i.items || []).reduce((acc, it) => acc + (it.purchasePrice || 0) * it.qty, 0),
      0
    );
    const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);
    const expenseByCat: Record<string, number> = {};
    for (const e of expenses) {
      expenseByCat[e.category] = (expenseByCat[e.category] || 0) + e.amount;
    }

    // Cashbook wallet balances
    const wallets: Record<string, number> = { cash: 0, bkash: 0, nagad: 0, bank: 0, card: 0 };
    for (const t of transactions) {
      const sign = t.type === 'income' || t.type === 'due_collection' ? 1 : -1;
      wallets[t.paymentMethod] = (wallets[t.paymentMethod] || 0) + sign * t.amount;
    }

    const topDueCustomers = [...customers]
      .filter((c) => c.totalDue > 0)
      .sort((a, b) => b.totalDue - a.totalDue)
      .slice(0, 8)
      .map((c) => ({ name: c.name, phone: c.phone, due: c.totalDue, spent: c.totalSpent }));
    const topPayableSuppliers = [...suppliers]
      .filter((s) => s.balanceDue > 0)
      .sort((a, b) => b.balanceDue - a.balanceDue)
      .slice(0, 6)
      .map((s) => ({ company: s.company || s.name, phone: s.phone, balanceDue: s.balanceDue }));

    // Local module summaries (Electricians, Quotations, Day Closing)
    const local = collectLocalShopData(user?.uid || '');
    const electriciansList = local.electricians as Array<{
      name?: string;
      totalCommissionEarned?: number;
      totalCommissionPaid?: number;
    }>;
    const commissionPending = electriciansList.reduce(
      (s, e) => s + Math.max(0, (e.totalCommissionEarned || 0) - (e.totalCommissionPaid || 0)),
      0
    );
    const quotesList = local.quotations as Array<{ status?: string; total?: number }>;
    const openQuotes = quotesList.filter((q) => q.status !== 'converted');
    const closingsList = local.closingHistory as Array<{ date?: string; actualCash?: number; variance?: number }>;

    return {
      shopName: settings.name,
      address: settings.address,
      totalProducts: Math.max(products.length, totalProductCount),
      loadedProducts: products.length,
      totalCategories: categories.length,
      totalUnits: products.reduce((s, p) => s + p.stock, 0),
      stockCostValue: products.reduce((s, p) => s + p.purchasePrice * p.stock, 0),
      stockSaleValue: products.reduce((s, p) => s + p.salePrice * p.stock, 0),
      totalInvoices: validInv.length,
      totalPurchases: purchases.length,
      totalSales,
      grossProfit: totalSales - totalCogs,
      totalExpense,
      netProfit: totalSales - totalCogs - totalExpense,
      walletBalances: wallets,
      expenseBreakdown: expenseByCat,
      totalCustomerDue: customers.reduce((s, c) => s + c.totalDue, 0),
      totalSupplierDue: suppliers.reduce((s, x) => s + Math.max(0, x.balanceDue), 0),
      activeWarranties: warranties.filter((w) => w.status === 'active').length,
      claimedWarranties: warranties.filter((w) => w.status === 'claimed' || w.status === 'servicing').length,
      electriciansCount: electriciansList.length,
      electricianCommissionDue: commissionPending,
      openQuotationsCount: openQuotes.length,
      openQuotationsTotal: openQuotes.reduce((s, q) => s + (q.total || 0), 0),
      lastClosing: closingsList[0] || null,
      outOfStockItems: outOfStock,
      lowStockItems: lowStock,
      topValueProducts,
      topDueCustomers,
      topPayableSuppliers,
    };
  }, [
    user?.uid,
    settings.name,
    settings.address,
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
  ]);

  const businessPrompts =
    lang === 'bn'
      ? [
          'কোন পণ্যগুলো এখনই রিস্টক করা জরুরি? সরবরাহকারীসহ লিস্ট দাও।',
          'আমার দোকানের লাভ-ক্ষতি, স্টক ভ্যালু ও ক্যাশবুক বিশ্লেষণ করো।',
          'বাকি থাকা ক্রেতাদের জন্য ভদ্র WhatsApp/SMS রিমাইন্ডার লিখে দাও।',
          'গরম ও বর্ষা মৌসুমে কোন ইলেকট্রিক পণ্যে বেশি লাভ হবে?',
          'কোন তারে (1.5 / 2.5 / 4.0 rm) কোন MCB লাগানো ভালো?',
          'আজকের ব্যবসা উন্নতির জন্য ৩টি কার্যকর পদক্ষেপ বলো।',
        ]
      : [
          'Give me a priority restock list with supplier names.',
          'Analyze my profit margins, stock value, and cashbook balances.',
          'Draft a polite due reminder SMS for my top due customers.',
          'Which seasonal electric items drive highest margin?',
          'Quick cable gauge & MCB pairing guide for common loads.',
          'Give me 3 actionable steps to grow shop cashflow today.',
        ];

  const guidePrompts =
    lang === 'bn'
      ? [
          'এই ওয়েবসাইটের সব ফিচার ও পেজ সংক্ষেপে বুঝিয়ে দাও।',
          'Gmail নষ্ট বা হারিয়ে গেলে দোকানের ডাটা রিকভার করবো কীভাবে?',
          'কম্পিউটারে দ্রুত কাজ করার সব কীবোর্ড শর্টকাট বলো।',
          'পণ্য রিটার্ন, কোটেশন থেকে বিল ও ইলেকট্রিশিয়ান কমিশন কীভাবে চালাবো?',
          'PIN লক ও অটো-লক চালু করার নিয়ম কী?',
          'মোবাইল ও ডেস্কটপে অ্যাপ শর্টকাট ইনস্টল করবো কীভাবে?',
        ]
      : [
          'Explain all pages and features of this website clearly.',
          'How do I recover my shop data if my Gmail is ever lost?',
          'List all PC keyboard shortcuts for fast billing.',
          'How do Sales Return, Quotations, and Electrician Commission work?',
          'How do I enable PIN Lock and Idle Auto-Lock?',
          'How do I install this app on desktop and mobile?',
        ];

  const activePrompts = promptTab === 'business' ? businessPrompts : guidePrompts;

  const scrollToBottom = () => {
    window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
  };

  const stopTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopTimer();
    setLoading(false);
  };

  const handleCopy = async (text: string, id: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(id);
      notify(tx(lang, 'উত্তর কপি করা হয়েছে!', 'Response copied!'));
      window.setTimeout(() => setCopiedId(null), 1600);
    } else {
      notify(tx(lang, 'কপি করা যায়নি।', 'Copy failed.'), 'error');
    }
  };

  const updateMsgById = (id: string, patch: Partial<ChatMsg>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    const priorHistory = messages
      .filter((m) => !m.error && m.text.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMsg = { id: mkId(), role: 'user', text: content };
    const assistantId = mkId();
    const assistantPlaceholder: ChatMsg = { id: assistantId, role: 'assistant', text: '' };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setInput('');
    setLoading(true);
    setElapsedSec(0);
    stopTimer();
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    const controller = new AbortController();
    abortRef.current = controller;
    scrollToBottom();

    const fetchNonStreamFallback = async (): Promise<{ ok: boolean; text: string }> => {
      const resp = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: content,
          history: priorHistory,
          language: lang,
          shopContext: shopSnapshot,
          stream: false,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!resp.ok) {
        return {
          ok: false,
          text:
            data.error ||
            tx(lang, 'AI সার্ভার থেকে উত্তর পাওয়া যায়নি।', 'Unable to reach AI advisor.'),
        };
      }
      return { ok: true, text: (data.reply || '').trim() };
    };

    try {
      const resp = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: content,
          history: priorHistory,
          language: lang,
          shopContext: shopSnapshot,
          stream: true,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        updateMsgById(assistantId, {
          text:
            errData.error ||
            tx(lang, 'AI সার্ভার থেকে উত্তর পাওয়া যায়নি।', 'Unable to reach AI advisor.'),
          error: true,
          promptForRetry: content,
        });
        return;
      }

      if (contentType.includes('text/event-stream') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';
        let streamError = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith(':') || !trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const payload = JSON.parse(jsonStr) as { delta?: string; error?: string; done?: boolean };
              if (payload.error) {
                streamError = payload.error;
              } else if (payload.delta) {
                fullText += payload.delta;
                updateMsgById(assistantId, { text: fullText });
                scrollToBottom();
              }
            } catch {
              // ignore malformed SSE line
            }
          }
        }

        if (streamError && !fullText.trim()) {
          updateMsgById(assistantId, {
            text: streamError,
            error: true,
            promptForRetry: content,
          });
        } else if (!fullText.trim()) {
          // Automatic non-streaming fallback if SSE closed empty
          const fb = await fetchNonStreamFallback();
          if (fb.ok && fb.text) {
            updateMsgById(assistantId, { text: fb.text });
          } else {
            updateMsgById(assistantId, {
              text:
                fb.text ||
                tx(
                  lang,
                  'AI থেকে কোনো উত্তর আসেনি। অনুগ্রহ করে আবার চেষ্টা করুন।',
                  'No reply received from AI. Please try again.'
                ),
              error: true,
              promptForRetry: content,
            });
          }
        }
      } else {
        const data = (await resp.json().catch(() => ({}))) as { reply?: string; error?: string };
        const replyText = (data.reply || '').trim();
        if (replyText) {
          updateMsgById(assistantId, { text: replyText });
        } else {
          updateMsgById(assistantId, {
            text:
              data.error ||
              tx(lang, 'AI থেকে কোনো উত্তর আসেনি।', 'No reply received from AI.'),
            error: true,
            promptForRetry: content,
          });
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        updateMsgById(assistantId, {
          text: tx(lang, 'উত্তর তৈরি থামানো হয়েছে।', 'Generation stopped.'),
          error: true,
          promptForRetry: content,
        });
      } else {
        try {
          const fb = await fetchNonStreamFallback();
          if (fb.ok && fb.text) {
            updateMsgById(assistantId, { text: fb.text });
            return;
          }
          updateMsgById(assistantId, {
            text:
              fb.text ||
              tx(
                lang,
                'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।',
                'Network error. Please try again.'
              ),
            error: true,
            promptForRetry: content,
          });
        } catch {
          updateMsgById(assistantId, {
            text: tx(
              lang,
              'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।',
              'Network error. Please try again.'
            ),
            error: true,
            promptForRetry: content,
          });
        }
      }
    } finally {
      stopTimer();
      abortRef.current = null;
      setLoading(false);
      scrollToBottom();
    }
  };

  return (
    <section className="space-y-3.5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="truncate">{tx(lang, 'স্মার্ট বিজনেস AI ও গাইড', 'Smart Business AI & Guide')}</span>
          </h1>
          <p className="text-[12.5px] sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            {tx(
              lang,
              'আপনার লাইভ স্টক, বাকি, ক্যাশবুক ও পুরো ওয়েবসাইটের সব ফিচার ও শর্টকাট সম্পর্কে জানুন।',
              'Grounded in your live shop records and trained on every page, shortcut, and workflow.'
            )}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            onClick={() => {
              handleStop();
              setMessages([]);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {tx(lang, 'নতুন চ্যাট', 'New Chat')}
          </button>
        )}
      </div>

      {/* Honest Server Status Alert (only shown if AI key missing or unreachable) */}
      {(aiStatus === 'missing_key' || aiStatus === 'offline') && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex items-start gap-2.5 text-[12.5px] text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            {aiStatus === 'missing_key'
              ? tx(
                  lang,
                  'সার্ভারে GEMINI_API_KEY পাওয়া যায়নি। অনুগ্রহ করে Settings > Secrets প্যানেলে API Key চেক করুন।',
                  'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.'
                )
              : tx(
                  lang,
                  'AI সার্ভারের সাথে সংযোগ পাওয়া যাচ্ছে না। ইন্টারনেট চেক করে পেজটি রিফ্রেশ করুন।',
                  'Cannot reach the AI server right now. Check your connection or refresh.'
                )}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[calc(100dvh-235px)] sm:h-[calc(100dvh-225px)] min-h-[400px] max-h-[680px] shadow-2xs">
        <div ref={scrollRef} className="flex-1 p-3.5 sm:p-5 space-y-4 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="py-4 sm:py-6 text-center space-y-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#ff7a1a] to-[#ff5500] text-white flex items-center justify-center mx-auto shadow-md animate-float-slow">
                <Zap className="w-6 h-6 sm:w-7 sm:h-7 fill-white" />
              </div>
              <div className="space-y-1 px-2">
                <h2 className="text-[15.5px] sm:text-[16.5px] font-bold text-slate-900 dark:text-white">
                  {tx(lang, 'যেকোনো ব্যবসার বা ওয়েবসাইটের প্রশ্ন করুন', 'Ask anything about your shop or app')}
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {tx(
                    lang,
                    `সংযুক্ত: ${products.length}টি পণ্য · ${customers.length}জন ক্রেতা · ${invoices.length}টি ইনভয়েস · ২৫টি ফিচার গাইড।`,
                    `Connected: ${products.length} products · ${customers.length} customers · ${invoices.length} invoices · 25-page app guide.`
                  )}
                </p>
              </div>

              {/* Prompt Category Switch */}
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[12px] font-semibold">
                <button
                  onClick={() => setPromptTab('business')}
                  className={`px-3.5 py-1.5 rounded-lg transition-colors ${
                    promptTab === 'business'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'ব্যবসার হিসাব ও বাজার', 'Shop & Market')}
                </button>
                <button
                  onClick={() => setPromptTab('guide')}
                  className={`px-3.5 py-1.5 rounded-lg transition-colors ${
                    promptTab === 'guide'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'ওয়েবসাইট গাইড ও নিরাপত্তা', 'App Guide & Security')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto text-left">
                {activePrompts.map((p) => (
                  <button
                    key={p}
                    onClick={() => sendMessage(p)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-[#ff6600] text-[12.5px] font-medium text-slate-700 dark:text-slate-200 transition-colors card-hover"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <article
                key={m.id}
                className={`flex gap-2.5 sm:gap-3 animate-page-enter ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      m.error
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600'
                        : 'bg-orange-50 dark:bg-orange-950/50 text-[#ff6600]'
                    }`}
                  >
                    {m.error ? <AlertTriangle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-[13px] sm:text-[13.5px] leading-relaxed break-words ${
                    m.role === 'user'
                      ? 'bg-[#2563eb] text-white'
                      : m.error
                        ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text ? (
                    <div>{renderFormattedText(m.text)}</div>
                  ) : loading && idx === messages.length - 1 ? (
                    <span className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="w-2 h-2 rounded-full bg-[#ff6600] animate-ping" />
                      {tx(
                        lang,
                        `বিশ্লেষণ চলছে... (${elapsedSec}s)`,
                        `Thinking... (${elapsedSec}s)`
                      )}
                    </span>
                  ) : null}

                  {m.role === 'assistant' && m.text && !loading && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-end gap-3">
                      {m.error && m.promptForRetry && (
                        <button
                          onClick={() => sendMessage(m.promptForRetry)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563eb] hover:underline"
                        >
                          <RefreshCw className="w-3 h-3" />
                          {tx(lang, 'আবার চেষ্টা করুন', 'Retry')}
                        </button>
                      )}
                      {!m.error && (
                        <button
                          onClick={() => handleCopy(m.text, m.id)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedId === m.id ? tx(lang, 'কপি হয়েছে', 'Copied') : tx(lang, 'কপি', 'Copy')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {m.role === 'user' && (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </article>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-2.5 sm:p-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/60 dark:bg-slate-900"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={tx(
              lang,
              'স্টক, লাভ, বাকি, শর্টকাট বা রিকভারি জানতে লিখুন...',
              'Ask about stock, profit, shortcuts or recovery...'
            )}
            className="flex-1 min-w-0 h-11 px-3.5 sm:px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[13px] sm:text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/25"
          />
          {loading ? (
            <button
              type="button"
              onClick={handleStop}
              className="h-11 px-3.5 sm:px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              <span className="hidden sm:inline">{tx(lang, 'থামান', 'Stop')}</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="h-11 px-3.5 sm:px-5 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] disabled:opacity-50 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{tx(lang, 'পাঠান', 'Send')}</span>
            </button>
          )}
        </form>
      </div>
    </section>
  );
};
