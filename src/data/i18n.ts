import { Language, PageId } from '../types';

export const NAV_LABELS: Record<PageId, { bn: string; en: string }> = {
  dashboard: { bn: 'ড্যাশবোর্ড', en: 'Dashboard' },
  products: { bn: 'পণ্য তালিকা', en: 'Product List' },
  'add-product': { bn: 'পণ্য যোগ করুন', en: 'Add Product' },
  categories: { bn: 'ক্যাটাগরি', en: 'Categories' },
  stock: { bn: 'স্টক ব্যবস্থাপনা', en: 'Stock Management' },
  suppliers: { bn: 'সরবরাহকারী', en: 'Suppliers' },
  'import-export': { bn: 'ইমপোর্ট / এক্সপোর্ট', en: 'Import / Export' },
  backup: { bn: 'ব্যাকআপ ও রিস্টোর', en: 'Backup & Restore' },
  reports: { bn: 'রিপোর্ট', en: 'Reports' },
  notifications: { bn: 'নোটিফিকেশন', en: 'Notifications' },
  logs: { bn: 'অ্যাক্টিভিটি লগ', en: 'Activity Log' },
  'recycle-bin': { bn: 'রিসাইকেল বিন', en: 'Recycle Bin' },
  settings: { bn: 'সেটিংস', en: 'Settings' },
  pos: { bn: 'পস বিলিং (POS)', en: 'POS Billing' },
  invoices: { bn: 'বিক্রয় ইনভয়েস', en: 'Sales Invoices' },
  purchases: { bn: 'ক্রয় ও অর্ডার', en: 'Purchases & Orders' },
  customers: { bn: 'ক্রেতা ও বাকি', en: 'Customers & Dues' },
  expenses: { bn: 'খরচ ব্যবস্থাপনা', en: 'Expense Management' },
  accounting: { bn: 'হিসাব ও অর্থায়ন', en: 'Accounting & Finance' },
  warranty: { bn: 'ওয়ারেন্টি সেন্টার', en: 'Warranty Center' },
  barcode: { bn: 'বারকোড ও QR', en: 'Barcode & QR' },
  ai: { bn: 'স্মার্ট বিজনেস AI', en: 'Smart Business AI' },
  electricians: { bn: 'মিস্ত্রি কমিশন', en: 'Electrician Commission' },
  quotations: { bn: 'কোটেসন ও এস্টিমেট', en: 'Quotations & Estimates' },
  closing: { bn: 'দৈনিক ক্যাশ ক্লোজিং', en: 'Day-End Closing' },
};

export function tx(lang: Language, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
}

export const PAYMENT_LABELS: Record<string, { bn: string; en: string }> = {
  cash: { bn: 'নগদ (Cash)', en: 'Cash' },
  bkash: { bn: 'বিকাশ (bKash)', en: 'bKash' },
  nagad: { bn: 'নগদ অ্যাপ (Nagad)', en: 'Nagad' },
  bank: { bn: 'ব্যাংক ট্রান্সফার', en: 'Bank Transfer' },
  card: { bn: 'কার্ড (Card)', en: 'Card' },
  due: { bn: 'বাকি (Due)', en: 'Due' },
};

export const STATUS_LABELS: Record<string, { bn: string; en: string; cls: string }> = {
  paid: { bn: 'পরিশোধিত', en: 'Paid', cls: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60' },
  partial: { bn: 'আংশিক', en: 'Partial', cls: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60' },
  due: { bn: 'বাকি', en: 'Due', cls: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled', cls: 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800' },
  received: { bn: 'গৃহীত', en: 'Received', cls: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60' },
  pending: { bn: 'অপেক্ষমান', en: 'Pending', cls: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60' },
  active: { bn: 'সক্রিয়', en: 'Active', cls: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60' },
  claimed: { bn: 'দাবিকৃত', en: 'Claimed', cls: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60' },
  servicing: { bn: 'সার্ভিসিংয়ে', en: 'Servicing', cls: 'text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/60' },
  replaced: { bn: 'পরিবর্তিত', en: 'Replaced', cls: 'text-indigo-700 bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/60' },
  expired: { bn: 'মেয়াদোত্তীর্ণ', en: 'Expired', cls: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60' },
};

export const EXPENSE_CATEGORIES = [
  { bn: 'দোকান ভাড়া', en: 'Shop Rent' },
  { bn: 'বিদ্যুৎ বিল', en: 'Electricity Bill' },
  { bn: 'কর্মচারী বেতন', en: 'Staff Salary' },
  { bn: 'পরিবহন ও ভাড়া', en: 'Transport & Delivery' },
  { bn: 'চা-নাস্তা ও আপ্যায়ন', en: 'Refreshments' },
  { bn: 'মেরামত ও রক্ষণাবেক্ষণ', en: 'Maintenance' },
  { bn: 'ইন্টারনেট ও মোবাইল', en: 'Internet & Mobile' },
  { bn: 'অন্যান্য খরচ', en: 'Miscellaneous' },
];
