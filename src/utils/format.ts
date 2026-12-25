import { Language } from '../types';

export const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toLocalDigits(value: string | number, lang: Language): string {
  const s = String(value);
  if (lang === 'en') return s;
  return s.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatCurrency(amount: number, lang: Language = 'bn', symbol = '৳'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = safe.toLocaleString('en-US');
  return `${symbol} ${formatted}`;
}

export function formatCurrencyBn(amount: number, symbol = '৳'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${symbol} ${safe.toLocaleString('en-US')}`;
}

export function formatNumber(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('en-US');
}

export function safeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const BN_DAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EN_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatTodayBanner(lang: Language, d = new Date()) {
  if (lang === 'bn') {
    const day = toLocalDigits(d.getDate(), 'bn');
    const month = BN_MONTHS[d.getMonth()];
    const year = toLocalDigits(d.getFullYear(), 'bn');
    return {
      label: 'আজকের তারিখ',
      date: `${day} ${month}, ${year}`,
      weekday: BN_DAYS[d.getDay()],
    };
  }
  return {
    label: "Today's Date",
    date: `${d.getDate()} ${EN_MONTHS[d.getMonth()]}, ${d.getFullYear()}`,
    weekday: EN_DAYS[d.getDay()],
  };
}

export function formatDateTime(ts: { toDate?: () => Date } | string | Date | undefined, lang: Language): string {
  if (!ts) return '—';
  const d =
    typeof ts === 'string'
      ? new Date(ts)
      : ts instanceof Date
        ? ts
        : typeof ts.toDate === 'function'
          ? ts.toDate()
          : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}
