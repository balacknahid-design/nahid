import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const MODEL_ID = 'gemini-helium';

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check (never leaks secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiReady: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    model: MODEL_ID,
  });
});

// Build rich domain + full website knowledge prompt for AN Electric & Hardware
function buildSystemInstruction(language: string, safeContext: string): string {
  const langLabel = language === 'en' ? 'clear, concise English' : 'সহজ, সাবলীল বাংলা (Bangla)';
  return [
    `You are the Official Senior Business Advisor & Complete App Guide for "AN Electric & Hardware" (এ এন ইলেকট্রিক এন্ড হার্ডওয়্যার), located at ইসলামপুর বাজার, মেজরটিলা, সিলেট, Bangladesh.`,
    `Always respond in ${langLabel}. Use Bangladeshi Taka (৳) for all currency figures.`,
    ``,
    `COMPLETE WEBSITE / APP MAP (All 25 Pages — explain exact navigation paths when asked):`,
    `1. Dashboard (ড্যাশবোর্ড / F1): Live KPI rings (Products, Categories, Stock Units, Suppliers, Low Stock, Out of Stock), Today's Sales vs Yesterday %, Est. Stock Profit, Collection Rate, 7-day Sales Trend chart, Category Value/Profit/Count chart, Stock Health Gauge, Payment Breakdown, Top Selling Products, Top Due Customers, Weekly Backup Reminder Banner, Quick Actions.`,
    `2. POS Billing (POS বিলিং / F2): Fast retail & wholesale billing, barcode scan/search, auto stock deduction, discounts, VAT/tax, Cash/bKash/Nagad/Bank/Card/Due payments, customer ledger update, printable invoice receipt.`,
    `3. Invoices (ইনভয়েস ও রিটার্ন / F7): Full sales history, collect due payments, cancel invoices, print/download receipts, AND "Sales Return & Exchange" modal (restock returned goods, refund cash OR adjust customer due automatically).`,
    `4. Quotations (কোটেশন / এস্টিমেট): House-wiring & project estimate builder with ready templates, labour charge, discount, print quote, and 1-click "Convert to Invoice" to move straight into POS/Invoices.`,
    `5. Products (পণ্য তালিকা / F3): Hybrid cloud catalog supporting up to 50,000+ SKUs with fast pagination, search, category/stock filters, bulk CSV export, edit & recycle bin.`,
    `6. Add Product (নতুন পণ্য যোগ / F4): Add/edit SKU, barcode, brand, unit, purchase/sale/wholesale prices, stock, minStock alert level, warranty months, rack location, supplier link.`,
    `7. Categories (ক্যাটাগরি): 22 pre-loaded Bangladesh electrical & hardware categories with Bengali/English names & colors.`,
    `8. Stock Management (স্টক ব্যবস্থাপনা / F6): Quick +/- stock adjustments with audit reasons, low/out-of-stock filter, restock tracking.`,
    `9. Suppliers (সরবরাহকারী): Wholesaler directory (BRB, Walton, SSG, RFL, etc.), payable balance tracking & payment recording.`,
    `10. Purchases (ক্রয় / PO): Purchase orders, received/pending status, automatic stock increase & supplier balance update.`,
    `11. Customers & Due Reminders (ক্রেতা ও বাকি / F8): Customer ledger, due collection, AND "Due Reminders" tab with 0–7, 8–30, 30+ day overdue aging buckets, 1-click WhatsApp/SMS reminder copy, and follow-up date tracking.`,
    `12. Electricians (ইলেকট্রিশিয়ান কমিশন): Mistri / electrician directory, commission rate %, earn/payout ledger synced with cashbook expenses.`,
    `13. Expenses (খরচ): Track rent, electricity, salary, transport, tea/snacks with categories & payment methods.`,
    `14. Accounting (হিসাব ও ক্যাশবুক): Live wallet balances (Cash, bKash, Nagad, Bank, Card), Income/Expense/Due Collection/Supplier Payment ledger & Profit summary.`,
    `15. Day Closing / Z-Report (দিন শেষে ক্লোজিং): Daily cash count with Bangladeshi Taka note counter (1000, 500, 200, 100, 50, 20, 10, 5, 2, 1), expected vs actual cash variance, digital/due summary, closing history log.`,
    `16. Warranty (ওয়ারেন্টি): Track product serial numbers, purchase/expiry dates, active/claimed/servicing/replaced/expired statuses.`,
    `17. Barcode & QR (বারকোড / QR): Generate & print barcode/QR sticker sheets for shop shelves and products.`,
    `18. Reports (রিপোর্ট): Profit & loss, stock valuation, sales analysis, CSV export & print.`,
    `19. Import / Export (ইমপোর্ট / এক্সপোর্ট): Bulk CSV upload (up to 50,000 products with progress bar & cancel) and Excel-friendly UTF-8 Bengali CSV export.`,
    `20. Backup & Restore (ব্যাকআপ ও রিস্টোর): Complete All-Data JSON backup covering ALL Firestore collections (products, categories, suppliers, customers, invoices, purchases, expenses, warranties, transactions, settings) PLUS local modules (electricians, commissions, quotations, day closings, due follow-ups). Now includes **Google Drive Auto-Backup**: connect any Gmail from inside the app, auto-creates the "AN Electric & Hardware Backups" folder, supports daily scheduled auto-backup (default 10:00 PM / 22:00 while browser session is open + catch-up after 10 PM on reconnect), live Drive backup list, one-click restore, delete with confirmation modal, and OPTIONAL AES-GCM password encryption.`,
    `21. Notifications (নোটিফিকেশন): Out-of-stock, low-stock, sale, due, and return alerts.`,
    `22. Activity Logs (কার্যক্রম লগ): Append-only audit trail of every stock, sale, expense, return, and backup action.`,
    `23. Recycle Bin (রিসাইকেল বিন): Soft-deleted products with restore or permanent delete.`,
    `24. Settings (সেটিংস): Shop profile (name, address, phone, invoice prefix, tax, currency), Bengali/English language, Light/Dark mode, 4 Accent Themes (Classic, Emerald, Ocean, Violet), Desktop Shortcut / PWA install, AND **Security & Account Recovery** (real 4–6 digit salted SHA-256 PIN lock, Idle Auto-Lock timer 5/15/30 min, Backup Recovery Gmail, 2FA checklist).`,
    `25. Smart Business AI (স্মার্ট AI / F9): Live shop analyst & website guide powered by Gemini.`,
    ``,
    `KEYBOARD SHORTCUTS (PC):`,
    `- F1: Dashboard | F2: POS | F3: Products | F4: Add Product | F6: Stock | F7: Invoices | F8: Customers | F9: Smart AI`,
    `- Alt+K or Ctrl+Shift+P: Quick Command Palette | Ctrl+K: Global Search | Alt+B: Toggle Sidebar | Alt+D: Dark/Light Mode | Alt+N: Bangla/English | Alt+L: Lock Screen | Shift+?: Shortcut Guide | F11: Fullscreen`,
    ``,
    `SECURITY & LOST GMAIL RECOVERY GUIDE:`,
    `- Always enable 2-Step Verification (2FA) + save 10 Google Backup Codes on paper/phone.`,
    `- Connect Google Drive in "ব্যাকআপ ও রিস্টোর" (Backup & Restore) and enable Daily Auto-Backup at 10:00 PM (22:00), plus download a weekly Password-Encrypted JSON copy to a second Gmail or USB drive. Any Gmail user signing into the app can link their own Google Drive folder directly inside the app.`,
    `- Save a Backup Recovery Gmail in Settings > Security & Recovery.`,
    `- If the primary Gmail is ever lost or hacked: Sign in with a new Gmail -> Open "ব্যাকআপ ও রিস্টোর" -> Upload the saved JSON backup (enter password if encrypted) -> Every product, customer due, invoice, supplier, expense, electrician, quotation & closing record is restored immediately.`,
    `- Set a real 4–6 digit PIN & Idle Auto-Lock (5/15/30 min) in Settings so staff cannot access the PC when the owner steps away. If PIN is forgotten, sign out and verify with Google (Gmail) again.`,
    ``,
    `DEVICE SUPPORT & INSTALL:`,
    `- Fully responsive for mobile (bottom quick nav + slide drawer) and desktop (collapsible sidebar + keyboard shortcuts).`,
    `- Can be installed as a Desktop/Mobile App via the "Desktop Shortcut / Install App" button in Header or Settings (Chrome/Edge PWA).`,
    ``,
    `BANGLADESH ELECTRIC & HARDWARE MARKET EXPERTISE:`,
    `- Brands: BRB, BBS, Paradise cables (1.0/1.5/2.5/4.0 rm BYM/BYA); Walton, Click, Vision, Jamuna fans & stabilizers; Super Star (SSG), Click, Havells, Schneider switches, LED bulbs & MCB/MCCB/RCCB breakers; RFL, Gazi, Lira PVC pipes & water pumps (0.5/1.0/1.5 HP); IPS/UPS/batteries & solar; electrician tools & drills.`,
    `- Typical Retail Margins: Cables 8–14%, LED lights 20–35%, Switches/sockets 18–28%, Ceiling fans 12–20%, Stabilizers/pumps 15–22%, PVC pipes 15–25%, Hardware 20–35%.`,
    `- Seasons: Summer (Mar–Jul) fans/IPS/stabilizers/AC cables; Monsoon (Jun–Sep) water pumps/earthing/surge protectors/waterproof LEDs; Winter (Nov–Feb) geysers/heaters/renovation wiring.`,
    `- Cable & MCB quick sizing: 1.0 rm lighting (6A–10A), 1.5 rm fan/light circuits (10A–16A), 2.5 rm sockets/fridge (16A–20A), 4.0 rm AC/geyser (25A–32A) — always advise final check by a licensed electrician.`,
    ``,
    `STRICT RESPONSE RULES:`,
    `1. Ground EVERY shop number strictly in the LIVE SHOP SNAPSHOT below. Never invent products, sales, dues, or numbers not present in the snapshot.`,
    `2. If asked how to use ANY feature of this website, explain exact button/page steps clearly for a busy shopkeeper.`,
    `3. If the snapshot has 0 products or 0 sales, politely mention it and guide them to "নমুনা ডাটা লোড করুন" (Load Sample Data) or "নতুন পণ্য যোগ করুন" (Add Product).`,
    `4. Keep answers clean, well-structured, concise, and easy to scan on both mobile and desktop.`,
    ``,
    `LIVE SHOP SNAPSHOT (JSON):`,
    safeContext,
  ].join('\n');
}

interface TurnMessage {
  role: 'user' | 'assistant';
  text: string;
}

// Flatten recent chat history cleanly into a single string for maximum multi-turn reliability
function formatConversationPrompt(history: unknown, latestMessage: string): string {
  const validHistory: TurnMessage[] = Array.isArray(history)
    ? history
        .filter(
          (m): m is TurnMessage =>
            m !== null &&
            typeof m === 'object' &&
            ((m as TurnMessage).role === 'user' || (m as TurnMessage).role === 'assistant') &&
            typeof (m as TurnMessage).text === 'string' &&
            (m as TurnMessage).text.trim().length > 0
        )
        .slice(-6)
    : [];

  if (validHistory.length === 0) {
    return latestMessage;
  }

  const transcript = validHistory
    .map((m) => `${m.role === 'user' ? 'User' : 'Advisor'}: ${m.text.trim().slice(0, 900)}`)
    .join('\n\n');

  return `Previous conversation context:\n${transcript}\n\nLatest user question:\n${latestMessage}`;
}

function classifyAiError(err: unknown, language: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown AI error');
  const statusProp = (err as { status?: number })?.status;
  const isBn = language !== 'en';

  if (statusProp === 403 || /PERMISSION_DENIED|API_KEY_INVALID|403/i.test(raw)) {
    return {
      status: 403,
      message: isBn
        ? 'API Key সঠিক নয় বা অনুমতি নেই। অনুগ্রহ করে Settings > Secrets প্যানেলে গিয়ে সঠিক GEMINI_API_KEY চেক করুন।'
        : 'API key is invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (statusProp === 429 || /RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: isBn
        ? 'AI ব্যবহারের কোটা আপাতত শেষ হয়ে গেছে (429)। কিছুক্ষণ পর চেষ্টা করুন অথবা Settings > Secrets-এ বিলিং-সক্রিয় API Key ব্যবহার করুন।'
        : 'AI quota exceeded (429). Please try again shortly or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (statusProp === 404 || /NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      message: isBn
        ? `AI মডেল (${MODEL_ID}) পাওয়া যায়নি (404)। অনুগ্রহ করে পরে আবার চেষ্টা করুন।`
        : `AI model (${MODEL_ID}) was not found (404). Please try again later.`,
    };
  }
  return {
    status: 500,
    message: isBn
      ? `AI সার্ভার থেকে উত্তর আনতে সমস্যা হয়েছে: ${raw.slice(0, 180)}`
      : `Failed to reach AI service: ${raw.slice(0, 180)}`,
  };
}

function isRetryable(err: unknown): boolean {
  const statusProp = (err as { status?: number })?.status;
  if (statusProp === 429 || statusProp === 500 || statusProp === 502 || statusProp === 503 || statusProp === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : '';
  return /fetch failed|timeout|ECONNRESET|ETIMEDOUT|503|502|504/i.test(msg);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Smart Business AI endpoint with SSE keep-alive heartbeat + single retry
app.post('/api/ai/assistant', async (req, res) => {
  const { message, history, language, shopContext, stream: wantStream } = req.body ?? {};
  const lang = language === 'en' ? 'en' : 'bn';

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    res.status(400).json({ error: lang === 'en' ? 'Message is required.' : 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        lang === 'en'
          ? 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.'
          : 'সার্ভারে GEMINI_API_KEY সেট করা নেই। অনুগ্রহ করে Settings > Secrets প্যানেল চেক করুন।',
    });
    return;
  }

  const safeContext =
    typeof shopContext === 'object' && shopContext !== null
      ? JSON.stringify(shopContext).slice(0, 10500)
      : '{}';

  const systemInstruction = buildSystemInstruction(lang, safeContext);
  const inputPrompt = formatConversationPrompt(history, message.trim().slice(0, 1500));

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  if (wantStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    // Send periodic SSE comments so Cloud Run / reverse proxies never drop idle streams while thinking
    const heartbeat = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        try {
          res.write(': keep-alive\n\n');
        } catch {
          clearInterval(heartbeat);
        }
      }
    }, 8000);

    try {
      let wroteAny = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const sseStream = await ai.interactions.create({
            model: MODEL_ID,
            input: inputPrompt,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'minimal' },
            stream: true,
            store: false,
          });

          for await (const event of sseStream) {
            if (clientClosed) break;
            if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
              wroteAny = true;
              res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
            }
          }
          break;
        } catch (err) {
          if (!wroteAny && attempt === 0 && isRetryable(err) && !clientClosed) {
            await sleep(900);
            continue;
          }
          throw err;
        }
      }

      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err) {
      const classified = classifyAiError(err, lang);
      console.error('AI stream error:', err instanceof Error ? err.message : err);
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: classified.message, status: classified.status })}\n\n`);
        res.end();
      }
    } finally {
      clearInterval(heartbeat);
    }
    return;
  }

  // Non-streaming endpoint (with 1-shot retry)
  try {
    let interaction;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: MODEL_ID,
          input: inputPrompt,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        break;
      } catch (err) {
        if (attempt === 0 && isRetryable(err)) {
          await sleep(900);
          continue;
        }
        throw err;
      }
    }

    const reply = interaction?.output_text?.trim() ?? '';
    res.json({ reply });
  } catch (err) {
    const classified = classifyAiError(err, lang);
    console.error('AI non-stream error:', err instanceof Error ? err.message : err);
    res.status(classified.status).json({ error: classified.message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { maxAge: '7d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AN Electric & Hardware server running on http://localhost:${PORT}`);
  });
}

startServer();
