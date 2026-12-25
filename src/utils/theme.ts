export type AccentThemeId = 'classic' | 'emerald' | 'ocean' | 'violet';

export interface AccentThemeOption {
  id: AccentThemeId;
  labelBn: string;
  labelEn: string;
  primary: string;
  cta: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: 'classic',
    labelBn: 'রয়্যাল ব্লু ও অরেঞ্জ (ডিফল্ট)',
    labelEn: 'Royal Blue & Electric Orange',
    primary: '#2563eb',
    cta: '#ff6600',
  },
  {
    id: 'emerald',
    labelBn: 'এমেরাল্ড প্রোফেশনাল',
    labelEn: 'Emerald Professional',
    primary: '#059669',
    cta: '#0f766e',
  },
  {
    id: 'ocean',
    labelBn: 'ওশান স্লেট কর্পোরেট',
    labelEn: 'Ocean Corporate',
    primary: '#0284c7',
    cta: '#0f172a',
  },
  {
    id: 'violet',
    labelBn: 'ইন্ডিগো এক্সিকিউটিভ',
    labelEn: 'Indigo Executive',
    primary: '#4f46e5',
    cta: '#ea580c',
  },
];

const STORAGE_KEY = 'an_electric_accent_theme';

export function getSavedAccentTheme(): AccentThemeId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) as AccentThemeId | null;
    if (raw && ACCENT_THEMES.some((t) => t.id === raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'classic';
}

export function applyAccentTheme(id: AccentThemeId): void {
  document.documentElement.setAttribute('data-accent', id);
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}
