import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  signOutUser,
  testFirestoreConnection,
} from '../firebase';
import {
  ActivityLog,
  AppNotification,
  CashTransaction,
  CashTxType,
  Category,
  Customer,
  Expense,
  ExpensePaymentMethod,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  Language,
  NotificationType,
  OperationType,
  PaymentMethod,
  Product,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
  ShopSettings,
  Supplier,
  ThemeMode,
  Warranty,
  WarrantyStatus,
} from '../types';
import {
  DEFAULT_CATEGORIES,
  SAMPLE_CUSTOMERS,
  SAMPLE_PRODUCTS,
  SAMPLE_SUPPLIERS,
} from '../data/defaultCategories';
import { safeId, todayIsoDate } from '../utils/format';

export const MAX_CATALOG_CAPACITY = 50000;
const LIVE_PRODUCT_WINDOW = 2500;
const PAGE_LOAD_CHUNK = 1000;
const BATCH_CHUNK_SIZE = 400;

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

const DEFAULT_SETTINGS = (uid: string, email: string | null): ShopSettings => ({
  ownerId: uid,
  name: 'AN Electric & Hardware',
  nameBn: 'এ এন ইলেকট্রিক এন্ড হার্ডওয়্যার',
  tagline: 'প্রোডাক্ট ম্যানেজার',
  address: 'ইসলামপুর বাজার, মেজরটিলা, সিলেট',
  phone: '01700-000000',
  email: email || '',
  currency: '৳',
  defaultLowStock: 5,
  taxRate: 0,
  invoicePrefix: 'INV-',
  footerText: 'ধন্যবাদ! আবার আসবেন।',
  language: 'bn',
  theme: 'light',
  nextInvoiceNumber: 1001,
  nextPoNumber: 5001,
});

interface ShopContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  settings: ShopSettings;
  products: Product[];
  deletedProducts: Product[];
  totalProductCount: number;
  hasMoreProducts: boolean;
  loadingMoreProducts: boolean;
  loadMoreProducts: () => Promise<number>;
  categories: Category[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
  purchases: Purchase[];
  expenses: Expense[];
  warranties: Warranty[];
  logs: ActivityLog[];
  notifications: AppNotification[];
  transactions: CashTransaction[];
  lang: Language;
  theme: ThemeMode;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  setLanguage: (lang: Language) => Promise<void>;
  toggleTheme: () => Promise<void>;
  updateSettings: (partial: Partial<ShopSettings>) => Promise<void>;
  signOut: () => Promise<void>;
  // Data operations
  saveProduct: (data: Omit<Product, 'id' | 'ownerId' | 'isDeleted' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  softDeleteProduct: (product: Product) => Promise<void>;
  restoreProduct: (product: Product) => Promise<void>;
  hardDeleteProduct: (product: Product) => Promise<void>;
  adjustStock: (product: Product, delta: number, reason: string) => Promise<void>;
  saveCategory: (data: { name: string; nameBn: string; color: string; description: string }, existingId?: string) => Promise<void>;
  deleteCategory: (cat: Category) => Promise<void>;
  saveSupplier: (data: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteSupplier: (sup: Supplier) => Promise<void>;
  paySupplier: (sup: Supplier, amount: number, method: ExpensePaymentMethod, notes: string) => Promise<void>;
  saveCustomer: (data: Omit<Customer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteCustomer: (cust: Customer) => Promise<void>;
  collectCustomerDue: (cust: Customer, amount: number, method: ExpensePaymentMethod, notes: string) => Promise<void>;
  createInvoice: (payload: {
    customerId: string;
    customerName: string;
    customerPhone: string;
    items: InvoiceItem[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paidAmount: number;
    dueAmount: number;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => Promise<Invoice>;
  updateInvoicePayment: (inv: Invoice, additionalPay: number, method: PaymentMethod) => Promise<void>;
  cancelInvoice: (inv: Invoice) => Promise<void>;
  recordSalesReturn: (payload: {
    invoice: Invoice;
    items: Array<{ productId: string; name: string; qty: number; refundAmount: number }>;
    refundTotal: number;
    settleMode: 'refund' | 'due_adjust';
    refundMethod: ExpensePaymentMethod;
    restock: boolean;
    reason: string;
  }) => Promise<void>;
  logCustomAction: (action: string, entityType: string, entityName: string, details?: string) => Promise<void>;
  createPurchase: (payload: {
    supplierId: string;
    supplierName: string;
    items: PurchaseItem[];
    subtotal: number;
    total: number;
    paidAmount: number;
    dueAmount: number;
    status: PurchaseStatus;
    notes: string;
  }) => Promise<void>;
  updatePurchaseStatus: (po: Purchase, status: PurchaseStatus, paidAdd?: number) => Promise<void>;
  saveExpense: (data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteExpense: (exp: Expense) => Promise<void>;
  saveWarranty: (data: Omit<Warranty, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  updateWarrantyStatus: (w: Warranty, status: WarrantyStatus, issueNotes: string) => Promise<void>;
  deleteWarranty: (w: Warranty) => Promise<void>;
  addCashTransaction: (txData: {
    type: CashTxType;
    partyName: string;
    amount: number;
    paymentMethod: ExpensePaymentMethod;
    reference: string;
    notes: string;
  }) => Promise<void>;
  markNotificationRead: (n: AppNotification) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (n: AppNotification) => Promise<void>;
  loadSampleData: () => Promise<void>;
  importProductsBatch: (
    rows: Array<Partial<Product> & { name: string; sku: string; category: string }>,
    options?: {
      onProgress?: (done: number, total: number) => void;
      cancelRef?: { current: boolean };
    }
  ) => Promise<number>;
  restoreFromBackup: (
    backup: Record<string, unknown>,
    onProgress?: (done: number, total: number) => void
  ) => Promise<void>;
  clearRecycleBin: () => Promise<void>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [settings, setSettings] = useState<ShopSettings>(() => DEFAULT_SETTINGS('local', null));
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [extraProducts, setExtraProducts] = useState<Product[]>([]);
  const [totalProductCount, setTotalProductCount] = useState<number>(0);
  const [hasMoreProducts, setHasMoreProducts] = useState<boolean>(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState<boolean>(false);
  const productCursorRef = React.useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = safeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync Tailwind dark class immediately whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // Boot connection check & Auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setLiveProducts([]);
        setExtraProducts([]);
        setTotalProductCount(0);
        setHasMoreProducts(false);
        productCursorRef.current = null;
        setCategories([]);
        setSuppliers([]);
        setCustomers([]);
        setInvoices([]);
        setPurchases([]);
        setExpenses([]);
        setWarranties([]);
        setLogs([]);
        setNotifications([]);
        setTransactions([]);
        setSettings((prev) => ({
          ...DEFAULT_SETTINGS('local', null),
          language: prev.language,
          theme: prev.theme,
        }));
      }
    });
    return unsub;
  }, []);

  // Helper to bootstrap shop doc & 22 default categories on first verified sign-in
  // Uses getDocFromServer & skips existing IDs so we never violate immutable createdAt rules
  const ensureShopInitialized = useCallback(async (uid: string, email: string | null) => {
    const shopRef = doc(db, 'shops', uid);
    try {
      let shopExists = false;
      try {
        const snap = await getDocFromServer(shopRef);
        shopExists = snap.exists();
      } catch {
        const snap = await getDoc(shopRef);
        shopExists = snap.exists();
      }

      const existingCatIds = new Set<string>();
      try {
        const catSnap = await getDocs(
          query(collection(db, `shops/${uid}/categories`), where('ownerId', '==', uid), limit(200))
        );
        catSnap.forEach((d) => existingCatIds.add(d.id));
      } catch {
        // Proceed carefully if cache/network temporarily fails
      }

      const missingCats = DEFAULT_CATEGORIES.filter((cat) => !existingCatIds.has(cat.id));
      if (!shopExists || missingCats.length > 0) {
        const batch = writeBatch(db);
        if (!shopExists) {
          const initSettings = DEFAULT_SETTINGS(uid, email);
          batch.set(shopRef, {
            ...initSettings,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const cat of missingCats) {
          const catRef = doc(db, `shops/${uid}/categories`, cat.id);
          batch.set(catRef, {
            ownerId: uid,
            name: cat.name,
            nameBn: cat.nameBn,
            color: cat.color,
            description: cat.description,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shops/${uid}`);
    }
  }, []);

  const uid = user?.uid ?? '';
  const emailVerified = user?.emailVerified ?? false;

  // Live Firestore subscriptions scoped to ownerId
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    let active = true;
    setDataLoading(true);
    ensureShopInitialized(uid, user?.email ?? null).finally(() => {
      if (active) setDataLoading(false);
    });

    const unsubs: Array<() => void> = [];

    // Shop settings
    unsubs.push(
      onSnapshot(
        doc(db, 'shops', uid),
        (snap) => {
          if (snap.exists()) {
            setSettings({ ...DEFAULT_SETTINGS(uid, user?.email ?? null), ...(snap.data() as Partial<ShopSettings>) });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `shops/${uid}`)
      )
    );

    const subCollection = <T extends { id: string }>(
      name: string,
      maxDocs: number,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const path = `shops/${uid}/${name}`;
      const q = query(collection(db, path), where('ownerId', '==', uid), limit(maxDocs));
      const u = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
          list.sort((a, b) => {
            const ta = (a as { createdAt?: { toMillis?: () => number } }).createdAt?.toMillis?.() ?? 0;
            const tb = (b as { createdAt?: { toMillis?: () => number } }).createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setter(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, path)
      );
      unsubs.push(u);
    };

    // Products: live real-time window for instant PC <-> Mobile sync, plus cursor pagination up to 50,000 SKUs
    const prodPath = `shops/${uid}/products`;
    const prodQuery = query(collection(db, prodPath), where('ownerId', '==', uid), limit(LIVE_PRODUCT_WINDOW));
    unsubs.push(
      onSnapshot(
        prodQuery,
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })) as Product[];
          list.sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setLiveProducts(list);
          if (!productCursorRef.current && snap.docs.length > 0) {
            productCursorRef.current = snap.docs[snap.docs.length - 1];
          }
          setHasMoreProducts((prev) => prev || snap.docs.length >= LIVE_PRODUCT_WINDOW);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, prodPath)
      )
    );

    // Lightweight server-side count so shops with up to 50,000 SKUs know exact DB total
    getCountFromServer(query(collection(db, prodPath), where('ownerId', '==', uid)))
      .then((countSnap) => {
        if (!active) return;
        const count = countSnap.data().count;
        setTotalProductCount(count);
        setHasMoreProducts(count > LIVE_PRODUCT_WINDOW);
      })
      .catch(() => {
        // Fallback silently to loaded count
      });

    subCollection<Category>('categories', 200, setCategories);
    subCollection<Supplier>('suppliers', 300, setSuppliers);
    subCollection<Customer>('customers', 500, setCustomers);
    subCollection<Invoice>('invoices', 300, setInvoices);
    subCollection<Purchase>('purchases', 250, setPurchases);
    subCollection<Expense>('expenses', 300, setExpenses);
    subCollection<Warranty>('warranties', 250, setWarranties);
    subCollection<ActivityLog>('logs', 100, setLogs);
    subCollection<AppNotification>('notifications', 80, setNotifications);
    subCollection<CashTransaction>('transactions', 300, setTransactions);

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, emailVerified, ensureShopInitialized, user?.email]);

  const loadMoreProducts = useCallback(async (): Promise<number> => {
    if (!uid || loadingMoreProducts || !productCursorRef.current) return 0;
    setLoadingMoreProducts(true);
    try {
      const prodPath = `shops/${uid}/products`;
      const q = query(
        collection(db, prodPath),
        where('ownerId', '==', uid),
        startAfter(productCursorRef.current),
        limit(PAGE_LOAD_CHUNK)
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        setHasMoreProducts(false);
        return 0;
      }
      const nextChunk = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })) as Product[];
      productCursorRef.current = snap.docs[snap.docs.length - 1];
      setExtraProducts((prev) => {
        const map = new Map<string, Product>();
        for (const p of prev) map.set(p.id, p);
        for (const p of nextChunk) map.set(p.id, p);
        return Array.from(map.values());
      });
      setHasMoreProducts(snap.docs.length >= PAGE_LOAD_CHUNK);
      return nextChunk.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `shops/${uid}/products`);
      return 0;
    } finally {
      setLoadingMoreProducts(false);
    }
  }, [uid, loadingMoreProducts]);

  const allProducts = useMemo(() => {
    if (extraProducts.length === 0) return liveProducts;
    const map = new Map<string, Product>();
    for (const p of extraProducts) map.set(p.id, p);
    for (const p of liveProducts) map.set(p.id, p);
    const merged = Array.from(map.values());
    merged.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return merged;
  }, [liveProducts, extraProducts]);

  const products = useMemo(() => allProducts.filter((p) => !p.isDeleted), [allProducts]);
  const deletedProducts = useMemo(() => allProducts.filter((p) => p.isDeleted), [allProducts]);

  const effectiveTotalProducts = Math.max(totalProductCount, allProducts.length);

  const writeLog = useCallback(
    async (action: string, entityType: string, entityName: string, details = '') => {
      if (!uid) return;
      const logId = safeId('log');
      const path = `shops/${uid}/logs/${logId}`;
      try {
        await setDoc(doc(db, path), {
          ownerId: uid,
          action: action.slice(0, 100),
          entityType: entityType.slice(0, 40),
          entityName: entityName.slice(0, 160),
          details: details.slice(0, 400),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Log write failed:', err);
      }
    },
    [uid]
  );

  const pushNotif = useCallback(
    async (title: string, message: string, type: NotificationType) => {
      if (!uid) return;
      const id = safeId('ntf');
      try {
        await setDoc(doc(db, `shops/${uid}/notifications/${id}`), {
          ownerId: uid,
          title: title.slice(0, 140),
          message: message.slice(0, 400),
          type,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Notification write failed:', err);
      }
    },
    [uid]
  );

  const updateSettings = useCallback(
    async (partial: Partial<ShopSettings>) => {
      if (!uid) return;
      const allowed: Record<string, unknown> = {};
      const keys: Array<keyof ShopSettings> = [
        'name', 'nameBn', 'tagline', 'address', 'phone', 'email',
        'currency', 'defaultLowStock', 'taxRate', 'invoicePrefix',
        'footerText', 'language', 'theme', 'nextInvoiceNumber', 'nextPoNumber',
      ];
      for (const k of keys) {
        if (partial[k] !== undefined) allowed[k] = partial[k];
      }
      const next = { ...settings, ...allowed, ownerId: uid };
      setSettings(next as ShopSettings);
      const path = `shops/${uid}`;
      try {
        await updateDoc(doc(db, path), {
          ...allowed,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/not-found|No document to update/i.test(msg)) {
          try {
            await setDoc(doc(db, path), {
              ...DEFAULT_SETTINGS(uid, user?.email ?? null),
              ...allowed,
              ownerId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            return;
          } catch (innerErr) {
            handleFirestoreError(innerErr, OperationType.WRITE, path);
          }
        }
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, settings, user?.email]
  );

  const setLanguage = useCallback(
    async (language: Language) => {
      setSettings((prev) => ({ ...prev, language }));
      if (uid) await updateSettings({ language });
    },
    [uid, updateSettings]
  );

  const toggleTheme = useCallback(async () => {
    const theme: ThemeMode = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme }));
    if (uid) await updateSettings({ theme });
  }, [settings.theme, uid, updateSettings]);

  const saveProduct: ShopContextValue['saveProduct'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('prod');
      const path = `shops/${uid}/products/${id}`;
      const clean = {
        ownerId: uid,
        name: data.name.trim().slice(0, 160),
        sku: data.sku.trim().slice(0, 64),
        barcode: (data.barcode || '').trim().slice(0, 64),
        category: data.category.trim().slice(0, 100),
        brand: (data.brand || '').trim().slice(0, 80),
        unit: (data.unit || 'Pcs').trim().slice(0, 32),
        purchasePrice: Math.max(0, Number(data.purchasePrice) || 0),
        salePrice: Math.max(0, Number(data.salePrice) || 0),
        wholesalePrice: Math.max(0, Number(data.wholesalePrice) || 0),
        stock: Math.max(0, Math.floor(Number(data.stock) || 0)),
        minStock: Math.max(0, Math.floor(Number(data.minStock) || 0)),
        supplierId: (data.supplierId || '').trim().slice(0, 128),
        supplierName: (data.supplierName || '').trim().slice(0, 120),
        warrantyMonths: Math.max(0, Math.floor(Number(data.warrantyMonths) || 0)),
        location: (data.location || '').trim().slice(0, 80),
        description: (data.description || '').trim().slice(0, 1000),
        isDeleted: false,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
          setExtraProducts((prev) =>
            prev.some((item) => item.id === existingId)
              ? prev.map((item) => (item.id === existingId ? { ...item, ...clean } : item))
              : prev
          );
          await writeLog('পণ্য আপডেট', 'product', clean.name, `SKU: ${clean.sku}`);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setTotalProductCount((c) => c + 1);
          await writeLog('নতুন পণ্য যোগ', 'product', clean.name, `SKU: ${clean.sku}, স্টক: ${clean.stock}`);
        }
        if (clean.stock === 0) {
          await pushNotif('স্টক শেষ সতর্কতা', `${clean.name} এর স্টক শূন্য (0)।`, 'out_of_stock');
        } else if (clean.stock <= clean.minStock) {
          await pushNotif('কম স্টক সতর্কতা', `${clean.name} এর স্টক মাত্র ${clean.stock} ${clean.unit}।`, 'low_stock');
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, writeLog, pushNotif]
  );

  const softDeleteProduct = useCallback(
    async (p: Product) => {
      if (!uid) return;
      const path = `shops/${uid}/products/${p.id}`;
      try {
        await updateDoc(doc(db, path), { isDeleted: true, updatedAt: serverTimestamp() });
        setExtraProducts((prev) =>
          prev.some((item) => item.id === p.id)
            ? prev.map((item) => (item.id === p.id ? { ...item, isDeleted: true } : item))
            : prev
        );
        await writeLog('রিসাইকেল বিনে প্রেরণ', 'product', p.name, p.sku);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, writeLog]
  );

  const restoreProduct = useCallback(
    async (p: Product) => {
      if (!uid) return;
      const path = `shops/${uid}/products/${p.id}`;
      try {
        await updateDoc(doc(db, path), { isDeleted: false, updatedAt: serverTimestamp() });
        setExtraProducts((prev) =>
          prev.some((item) => item.id === p.id)
            ? prev.map((item) => (item.id === p.id ? { ...item, isDeleted: false } : item))
            : prev
        );
        await writeLog('পণ্য রিস্টোর', 'product', p.name, p.sku);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, writeLog]
  );

  const hardDeleteProduct = useCallback(
    async (p: Product) => {
      if (!uid) return;
      const path = `shops/${uid}/products/${p.id}`;
      try {
        await deleteDoc(doc(db, path));
        setExtraProducts((prev) => prev.filter((item) => item.id !== p.id));
        setTotalProductCount((c) => Math.max(0, c - 1));
        await writeLog('স্থায়ীভাবে মুছে ফেলা', 'product', p.name, p.sku);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const clearRecycleBin = useCallback(async () => {
    if (!uid || deletedProducts.length === 0) return;
    try {
      const total = deletedProducts.length;
      for (let i = 0; i < total; i += BATCH_CHUNK_SIZE) {
        const chunk = deletedProducts.slice(i, i + BATCH_CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const p of chunk) {
          batch.delete(doc(db, `shops/${uid}/products/${p.id}`));
        }
        await batch.commit();
        if (i + BATCH_CHUNK_SIZE < total) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      const deletedIds = new Set(deletedProducts.map((d) => d.id));
      setExtraProducts((prev) => prev.filter((item) => !deletedIds.has(item.id)));
      setTotalProductCount((c) => Math.max(0, c - total));
      await writeLog('রিসাইকেল বিন খালি', 'product', `${total} টি পণ্য`, '');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shops/${uid}/products`);
    }
  }, [uid, deletedProducts, writeLog]);

  const adjustStock = useCallback(
    async (p: Product, delta: number, reason: string) => {
      if (!uid) return;
      const nextStock = Math.max(0, p.stock + delta);
      const path = `shops/${uid}/products/${p.id}`;
      try {
        await updateDoc(doc(db, path), { stock: nextStock, updatedAt: serverTimestamp() });
        setExtraProducts((prev) =>
          prev.some((item) => item.id === p.id)
            ? prev.map((item) => (item.id === p.id ? { ...item, stock: nextStock } : item))
            : prev
        );
        await writeLog(
          delta >= 0 ? 'স্টক বৃদ্ধি' : 'স্টক কমানো',
          'stock',
          p.name,
          `${p.stock} → ${nextStock} (${reason})`
        );
        if (nextStock === 0) {
          await pushNotif('স্টক শেষ সতর্কতা', `${p.name} এর স্টক শেষ হয়ে গেছে।`, 'out_of_stock');
        } else if (nextStock <= p.minStock) {
          await pushNotif('কম স্টক সতর্কতা', `${p.name} এর বর্তমান স্টক: ${nextStock} ${p.unit}।`, 'low_stock');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, writeLog, pushNotif]
  );

  const saveCategory: ShopContextValue['saveCategory'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('cat');
      const path = `shops/${uid}/categories/${id}`;
      const clean = {
        ownerId: uid,
        name: data.name.trim().slice(0, 100),
        nameBn: data.nameBn.trim().slice(0, 100),
        color: (data.color || '#2563eb').slice(0, 24),
        description: data.description.trim().slice(0, 240),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
          await writeLog('ক্যাটাগরি আপডেট', 'category', clean.nameBn || clean.name);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await writeLog('নতুন ক্যাটাগরি যোগ', 'category', clean.nameBn || clean.name);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, writeLog]
  );

  const deleteCategory = useCallback(
    async (cat: Category) => {
      if (!uid) return;
      const path = `shops/${uid}/categories/${cat.id}`;
      try {
        await deleteDoc(doc(db, path));
        await writeLog('ক্যাটাগরি মুছে ফেলা', 'category', cat.nameBn || cat.name);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const saveSupplier: ShopContextValue['saveSupplier'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('sup');
      const path = `shops/${uid}/suppliers/${id}`;
      const clean = {
        ownerId: uid,
        name: data.name.trim().slice(0, 120),
        company: (data.company || '').trim().slice(0, 140),
        phone: (data.phone || '').trim().slice(0, 40),
        email: (data.email || '').trim().slice(0, 120),
        address: (data.address || '').trim().slice(0, 240),
        balanceDue: Number(data.balanceDue) || 0,
        notes: (data.notes || '').trim().slice(0, 500),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
          await writeLog('সরবরাহকারী আপডেট', 'supplier', clean.company || clean.name);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await writeLog('নতুন সরবরাহকারী যোগ', 'supplier', clean.company || clean.name);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, writeLog]
  );

  const deleteSupplier = useCallback(
    async (sup: Supplier) => {
      if (!uid) return;
      const path = `shops/${uid}/suppliers/${sup.id}`;
      try {
        await deleteDoc(doc(db, path));
        await writeLog('সরবরাহকারী মুছে ফেলা', 'supplier', sup.company || sup.name);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const addCashTransaction: ShopContextValue['addCashTransaction'] = useCallback(
    async (txData) => {
      if (!uid) return;
      const id = safeId('tx');
      const path = `shops/${uid}/transactions/${id}`;
      try {
        await setDoc(doc(db, path), {
          ownerId: uid,
          type: txData.type,
          partyName: txData.partyName.trim().slice(0, 140),
          amount: Math.max(0, Number(txData.amount) || 0),
          paymentMethod: txData.paymentMethod,
          reference: (txData.reference || '').trim().slice(0, 80),
          notes: (txData.notes || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const paySupplier = useCallback(
    async (sup: Supplier, amount: number, method: ExpensePaymentMethod, notes: string) => {
      if (!uid || amount <= 0) return;
      const newDue = Math.max(0, sup.balanceDue - amount);
      const path = `shops/${uid}/suppliers/${sup.id}`;
      try {
        await updateDoc(doc(db, path), { balanceDue: newDue, updatedAt: serverTimestamp() });
        await addCashTransaction({
          type: 'supplier_payment',
          partyName: sup.company || sup.name,
          amount,
          paymentMethod: method,
          reference: sup.id,
          notes: notes || 'Supplier payment',
        });
        await writeLog('সরবরাহকারী পেমেন্ট', 'supplier', sup.company || sup.name, `৳ ${amount}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, addCashTransaction, writeLog]
  );

  const saveCustomer: ShopContextValue['saveCustomer'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('cust');
      const path = `shops/${uid}/customers/${id}`;
      const clean = {
        ownerId: uid,
        name: data.name.trim().slice(0, 120),
        phone: (data.phone || '').trim().slice(0, 40),
        email: (data.email || '').trim().slice(0, 120),
        address: (data.address || '').trim().slice(0, 240),
        totalSpent: Math.max(0, Number(data.totalSpent) || 0),
        totalDue: Math.max(0, Number(data.totalDue) || 0),
        notes: (data.notes || '').trim().slice(0, 500),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
          await writeLog('ক্রেতা আপডেট', 'customer', clean.name);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await writeLog('নতুন ক্রেতা যোগ', 'customer', clean.name);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, writeLog]
  );

  const deleteCustomer = useCallback(
    async (cust: Customer) => {
      if (!uid) return;
      const path = `shops/${uid}/customers/${cust.id}`;
      try {
        await deleteDoc(doc(db, path));
        await writeLog('ক্রেতা মুছে ফেলা', 'customer', cust.name);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const collectCustomerDue = useCallback(
    async (cust: Customer, amount: number, method: ExpensePaymentMethod, notes: string) => {
      if (!uid || amount <= 0) return;
      const newDue = Math.max(0, cust.totalDue - amount);
      const path = `shops/${uid}/customers/${cust.id}`;
      try {
        await updateDoc(doc(db, path), { totalDue: newDue, updatedAt: serverTimestamp() });
        await addCashTransaction({
          type: 'due_collection',
          partyName: cust.name,
          amount,
          paymentMethod: method,
          reference: cust.id,
          notes: notes || 'Due collection',
        });
        await writeLog('বাকি আদায়', 'customer', cust.name, `৳ ${amount}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, addCashTransaction, writeLog]
  );

  const createInvoice: ShopContextValue['createInvoice'] = useCallback(
    async (payload) => {
      if (!uid) throw new Error('Not signed in');
      const id = safeId('inv');
      const invNum = settings.nextInvoiceNumber || 1001;
      const invoiceNo = `${settings.invoicePrefix || 'INV-'}${invNum}`;
      const status: InvoiceStatus =
        payload.dueAmount <= 0 ? 'paid' : payload.paidAmount > 0 ? 'partial' : 'due';
      const batch = writeBatch(db);
      const invData = {
        ownerId: uid,
        invoiceNo,
        customerId: payload.customerId || '',
        customerName: payload.customerName.trim().slice(0, 120) || 'Walk-in Customer',
        customerPhone: (payload.customerPhone || '').trim().slice(0, 40),
        items: payload.items.slice(0, 50),
        subtotal: Math.max(0, payload.subtotal),
        discount: Math.max(0, payload.discount),
        tax: Math.max(0, payload.tax),
        total: Math.max(0, payload.total),
        paidAmount: Math.max(0, payload.paidAmount),
        dueAmount: Math.max(0, payload.dueAmount),
        paymentMethod: payload.paymentMethod,
        status,
        notes: (payload.notes || '').trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, `shops/${uid}/invoices/${id}`), invData);
      batch.update(doc(db, `shops/${uid}`), {
        nextInvoiceNumber: invNum + 1,
        updatedAt: serverTimestamp(),
      });

      // Deduct stock for each item
      for (const item of payload.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          const nextStock = Math.max(0, prod.stock - item.qty);
          batch.update(doc(db, `shops/${uid}/products/${prod.id}`), {
            stock: nextStock,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Update customer ledger if selected
      if (payload.customerId) {
        const cust = customers.find((c) => c.id === payload.customerId);
        if (cust) {
          batch.update(doc(db, `shops/${uid}/customers/${cust.id}`), {
            totalSpent: cust.totalSpent + payload.total,
            totalDue: cust.totalDue + payload.dueAmount,
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        if (payload.paidAmount > 0 && payload.paymentMethod !== 'due') {
          await addCashTransaction({
            type: 'income',
            partyName: invData.customerName,
            amount: payload.paidAmount,
            paymentMethod: payload.paymentMethod as ExpensePaymentMethod,
            reference: invoiceNo,
            notes: `Invoice ${invoiceNo}`,
          });
        }
        await writeLog('নতুন বিক্রয় ইনভয়েস', 'invoice', invoiceNo, `${invData.customerName} — ৳ ${invData.total}`);
        if (payload.dueAmount > 0) {
          await pushNotif('বাকি বিক্রয় রেকর্ড', `${invoiceNo} (${invData.customerName}): বাকি ৳ ${payload.dueAmount}`, 'due');
        } else {
          await pushNotif('নতুন বিক্রয় সম্পন্ন', `${invoiceNo}: ৳ ${invData.total}`, 'sale');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${uid}/invoices/${id}`);
      }

      return { id, ...invData, createdAt: undefined, updatedAt: undefined } as Invoice;
    },
    [uid, settings.nextInvoiceNumber, settings.invoicePrefix, products, customers, addCashTransaction, writeLog, pushNotif]
  );

  const updateInvoicePayment = useCallback(
    async (inv: Invoice, additionalPay: number, method: PaymentMethod) => {
      if (!uid || additionalPay <= 0 || inv.status === 'cancelled') return;
      const newPaid = Math.min(inv.total, inv.paidAmount + additionalPay);
      const newDue = Math.max(0, inv.total - newPaid);
      const newStatus: InvoiceStatus = newDue <= 0 ? 'paid' : 'partial';
      const path = `shops/${uid}/invoices/${inv.id}`;
      try {
        await updateDoc(doc(db, path), {
          paidAmount: newPaid,
          dueAmount: newDue,
          paymentMethod: method,
          status: newStatus,
          updatedAt: serverTimestamp(),
        });
        if (inv.customerId) {
          const cust = customers.find((c) => c.id === inv.customerId);
          if (cust) {
            await updateDoc(doc(db, `shops/${uid}/customers/${cust.id}`), {
              totalDue: Math.max(0, cust.totalDue - additionalPay),
              updatedAt: serverTimestamp(),
            });
          }
        }
        if (method !== 'due') {
          await addCashTransaction({
            type: 'due_collection',
            partyName: inv.customerName,
            amount: additionalPay,
            paymentMethod: method as ExpensePaymentMethod,
            reference: inv.invoiceNo,
            notes: `Payment on ${inv.invoiceNo}`,
          });
        }
        await writeLog('ইনভয়েস পেমেন্ট', 'invoice', inv.invoiceNo, `৳ ${additionalPay} গ্রহণ`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, customers, addCashTransaction, writeLog]
  );

  const cancelInvoice = useCallback(
    async (inv: Invoice) => {
      if (!uid || inv.status === 'cancelled') return;
      const path = `shops/${uid}/invoices/${inv.id}`;
      try {
        await updateDoc(doc(db, path), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        await writeLog('ইনভয়েস বাতিল', 'invoice', inv.invoiceNo, inv.customerName);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, writeLog]
  );

  const recordSalesReturn: ShopContextValue['recordSalesReturn'] = useCallback(
    async ({ invoice, items, refundTotal, settleMode, refundMethod, restock, reason }) => {
      if (!uid || items.length === 0 || refundTotal <= 0) return;
      const summaryItems = items.map((it) => `${it.name}×${it.qty}`).join(', ');
      const tag = `[RETURN ${todayIsoDate()}] ${summaryItems} = ৳${refundTotal}${reason ? ` (${reason})` : ''}`;
      const nextNotes = [invoice.notes || '', tag].filter(Boolean).join(' | ').slice(0, 500);
      const batch = writeBatch(db);

      // Update invoice notes and due/paid safely within allowed rule keys
      const invUpdate: Record<string, unknown> = {
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      };
      let dueReduced = 0;
      if (settleMode === 'due_adjust' && invoice.dueAmount > 0) {
        dueReduced = Math.min(invoice.dueAmount, refundTotal);
        const newDue = Math.max(0, invoice.dueAmount - dueReduced);
        const newStatus: InvoiceStatus = newDue <= 0 ? 'paid' : invoice.paidAmount > 0 ? 'partial' : 'due';
        invUpdate.dueAmount = newDue;
        invUpdate.status = newStatus;
      }
      batch.update(doc(db, `shops/${uid}/invoices/${invoice.id}`), invUpdate);

      // Restock returned products
      if (restock) {
        for (const it of items) {
          const prod = products.find((p) => p.id === it.productId);
          if (prod && it.qty > 0) {
            batch.update(doc(db, `shops/${uid}/products/${prod.id}`), {
              stock: prod.stock + it.qty,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      // Reduce customer totalDue if settled against due
      if (dueReduced > 0 && invoice.customerId) {
        const cust = customers.find((c) => c.id === invoice.customerId);
        if (cust) {
          batch.update(doc(db, `shops/${uid}/customers/${cust.id}`), {
            totalDue: Math.max(0, cust.totalDue - dueReduced),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        const cashRefund = settleMode === 'refund' ? refundTotal : Math.max(0, refundTotal - dueReduced);
        if (cashRefund > 0) {
          await addCashTransaction({
            type: 'expense',
            partyName: invoice.customerName,
            amount: cashRefund,
            paymentMethod: refundMethod,
            reference: `RET-${invoice.invoiceNo}`,
            notes: `Sales return: ${summaryItems}${reason ? ` (${reason})` : ''}`,
          });
        }
        await writeLog('পণ্য রিটার্ন ও এক্সচেঞ্জ', 'return', invoice.invoiceNo, `${summaryItems} — ৳${refundTotal}`);
        await pushNotif('পণ্য রিটার্ন রেকর্ড', `${invoice.invoiceNo} (${invoice.customerName}): ৳${refundTotal} ফেরত`, 'system');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${uid}/invoices/${invoice.id}`);
      }
    },
    [uid, products, customers, addCashTransaction, writeLog, pushNotif]
  );

  const logCustomAction = useCallback(
    async (action: string, entityType: string, entityName: string, details = '') => {
      await writeLog(action, entityType, entityName, details);
    },
    [writeLog]
  );

  const createPurchase: ShopContextValue['createPurchase'] = useCallback(
    async (payload) => {
      if (!uid) return;
      const id = safeId('po');
      const poNum = settings.nextPoNumber || 5001;
      const poNo = `PO-${poNum}`;
      const batch = writeBatch(db);
      batch.set(doc(db, `shops/${uid}/purchases/${id}`), {
        ownerId: uid,
        poNo,
        supplierId: payload.supplierId || '',
        supplierName: payload.supplierName.trim().slice(0, 120),
        items: payload.items.slice(0, 50),
        subtotal: Math.max(0, payload.subtotal),
        total: Math.max(0, payload.total),
        paidAmount: Math.max(0, payload.paidAmount),
        dueAmount: Math.max(0, payload.dueAmount),
        status: payload.status,
        notes: (payload.notes || '').trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, `shops/${uid}`), {
        nextPoNumber: poNum + 1,
        updatedAt: serverTimestamp(),
      });
      if (payload.status === 'received') {
        for (const item of payload.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (prod) {
            batch.update(doc(db, `shops/${uid}/products/${prod.id}`), {
              stock: prod.stock + item.qty,
              purchasePrice: item.unitCost > 0 ? item.unitCost : prod.purchasePrice,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      if (payload.supplierId && payload.dueAmount > 0) {
        const sup = suppliers.find((s) => s.id === payload.supplierId);
        if (sup) {
          batch.update(doc(db, `shops/${uid}/suppliers/${sup.id}`), {
            balanceDue: sup.balanceDue + payload.dueAmount,
            updatedAt: serverTimestamp(),
          });
        }
      }
      try {
        await batch.commit();
        if (payload.paidAmount > 0) {
          await addCashTransaction({
            type: 'supplier_payment',
            partyName: payload.supplierName,
            amount: payload.paidAmount,
            paymentMethod: 'cash',
            reference: poNo,
            notes: `Purchase ${poNo}`,
          });
        }
        await writeLog('নতুন ক্রয় অর্ডার', 'purchase', poNo, `${payload.supplierName} — ৳ ${payload.total}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${uid}/purchases/${id}`);
      }
    },
    [uid, settings.nextPoNumber, products, suppliers, addCashTransaction, writeLog]
  );

  const updatePurchaseStatus = useCallback(
    async (po: Purchase, status: PurchaseStatus, paidAdd = 0) => {
      if (!uid || po.status === 'cancelled') return;
      const newPaid = Math.min(po.total, po.paidAmount + paidAdd);
      const newDue = Math.max(0, po.total - newPaid);
      const path = `shops/${uid}/purchases/${po.id}`;
      try {
        await updateDoc(doc(db, path), {
          status,
          paidAmount: newPaid,
          dueAmount: newDue,
          updatedAt: serverTimestamp(),
        });
        if (po.status !== 'received' && status === 'received') {
          for (const item of po.items) {
            const prod = products.find((p) => p.id === item.productId);
            if (prod) {
              await updateDoc(doc(db, `shops/${uid}/products/${prod.id}`), {
                stock: prod.stock + item.qty,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
        await writeLog('ক্রয় অর্ডার আপডেট', 'purchase', po.poNo, status);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, products, writeLog]
  );

  const saveExpense: ShopContextValue['saveExpense'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('exp');
      const path = `shops/${uid}/expenses/${id}`;
      const clean = {
        ownerId: uid,
        title: data.title.trim().slice(0, 140),
        category: data.category.trim().slice(0, 80),
        amount: Math.max(0, Number(data.amount) || 0),
        paymentMethod: data.paymentMethod,
        date: data.date || todayIsoDate(),
        notes: (data.notes || '').trim().slice(0, 500),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
          await writeLog('খরচ আপডেট', 'expense', clean.title, `৳ ${clean.amount}`);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await addCashTransaction({
            type: 'expense',
            partyName: clean.title,
            amount: clean.amount,
            paymentMethod: clean.paymentMethod,
            reference: clean.category,
            notes: clean.notes,
          });
          await writeLog('নতুন খরচ যোগ', 'expense', clean.title, `৳ ${clean.amount}`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, addCashTransaction, writeLog]
  );

  const deleteExpense = useCallback(
    async (exp: Expense) => {
      if (!uid) return;
      const path = `shops/${uid}/expenses/${exp.id}`;
      try {
        await deleteDoc(doc(db, path));
        await writeLog('খরচ মুছে ফেলা', 'expense', exp.title, `৳ ${exp.amount}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const saveWarranty: ShopContextValue['saveWarranty'] = useCallback(
    async (data, existingId) => {
      if (!uid) return;
      const id = existingId || safeId('war');
      const path = `shops/${uid}/warranties/${id}`;
      const clean = {
        ownerId: uid,
        productId: (data.productId || '').slice(0, 128),
        productName: data.productName.trim().slice(0, 160),
        serialNo: data.serialNo.trim().slice(0, 80),
        customerName: data.customerName.trim().slice(0, 120),
        customerPhone: (data.customerPhone || '').trim().slice(0, 40),
        invoiceNo: (data.invoiceNo || '').trim().slice(0, 40),
        purchaseDate: data.purchaseDate || todayIsoDate(),
        expiryDate: data.expiryDate || todayIsoDate(),
        status: data.status,
        issueNotes: (data.issueNotes || '').trim().slice(0, 500),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, path), {
            status: clean.status,
            issueNotes: clean.issueNotes,
            expiryDate: clean.expiryDate,
            updatedAt: serverTimestamp(),
          });
          await writeLog('ওয়ারেন্টি আপডেট', 'warranty', clean.productName, clean.serialNo);
        } else {
          await setDoc(doc(db, path), {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await writeLog('ওয়ারেন্টি নিবন্ধন', 'warranty', clean.productName, clean.serialNo);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, writeLog]
  );

  const updateWarrantyStatus = useCallback(
    async (w: Warranty, status: WarrantyStatus, issueNotes: string) => {
      if (!uid) return;
      const path = `shops/${uid}/warranties/${w.id}`;
      try {
        await updateDoc(doc(db, path), {
          status,
          issueNotes: issueNotes.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
        await writeLog('ওয়ারেন্টি স্ট্যাটাস পরিবর্তন', 'warranty', w.productName, status);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, writeLog]
  );

  const deleteWarranty = useCallback(
    async (w: Warranty) => {
      if (!uid) return;
      const path = `shops/${uid}/warranties/${w.id}`;
      try {
        await deleteDoc(doc(db, path));
        await writeLog('ওয়ারেন্টি রেকর্ড মুছে ফেলা', 'warranty', w.productName, w.serialNo);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, writeLog]
  );

  const markNotificationRead = useCallback(
    async (n: AppNotification) => {
      if (!uid || n.isRead) return;
      const path = `shops/${uid}/notifications/${n.id}`;
      try {
        await updateDoc(doc(db, path), { isRead: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!uid) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, `shops/${uid}/notifications/${n.id}`), { isRead: true });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shops/${uid}/notifications`);
    }
  }, [uid, notifications]);

  const deleteNotification = useCallback(
    async (n: AppNotification) => {
      if (!uid) return;
      const path = `shops/${uid}/notifications/${n.id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Explicit user-triggered sample data seeding (quota-safe & skips existing IDs to avoid createdAt rule errors)
  const loadSampleData = useCallback(async () => {
    if (!uid) return;
    const fetchExistingIds = async (colName: string, cap = 200): Promise<Set<string>> => {
      const ids = new Set<string>();
      try {
        const snap = await getDocs(
          query(collection(db, `shops/${uid}/${colName}`), where('ownerId', '==', uid), limit(cap))
        );
        snap.forEach((d) => ids.add(d.id));
      } catch {
        // Fallback to local state if needed
      }
      return ids;
    };

    const [catIds, supIds, custIds, prodIds, expIds, warIds, ntfIds] = await Promise.all([
      fetchExistingIds('categories', 200),
      fetchExistingIds('suppliers', 300),
      fetchExistingIds('customers', 500),
      fetchExistingIds('products', 500),
      fetchExistingIds('expenses', 200),
      fetchExistingIds('warranties', 200),
      fetchExistingIds('notifications', 100),
    ]);

    const batch = writeBatch(db);
    let addedCount = 0;

    for (const cat of DEFAULT_CATEGORIES) {
      if (catIds.has(cat.id)) continue;
      batch.set(doc(db, `shops/${uid}/categories/${cat.id}`), {
        ownerId: uid,
        name: cat.name,
        nameBn: cat.nameBn,
        color: cat.color,
        description: cat.description,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }
    for (const sup of SAMPLE_SUPPLIERS) {
      if (supIds.has(sup.id)) continue;
      batch.set(doc(db, `shops/${uid}/suppliers/${sup.id}`), {
        ownerId: uid,
        ...sup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }
    for (const cust of SAMPLE_CUSTOMERS) {
      if (custIds.has(cust.id)) continue;
      batch.set(doc(db, `shops/${uid}/customers/${cust.id}`), {
        ownerId: uid,
        ...cust,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }
    for (const prod of SAMPLE_PRODUCTS) {
      if (prodIds.has(prod.id)) continue;
      batch.set(doc(db, `shops/${uid}/products/${prod.id}`), {
        ownerId: uid,
        ...prod,
        isDeleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }

    if (!expIds.has('exp_sample_rent')) {
      batch.set(doc(db, `shops/${uid}/expenses/exp_sample_rent`), {
        ownerId: uid,
        title: 'দোকান ভাড়া (চলতি মাস)',
        category: 'দোকান ভাড়া',
        amount: 12000,
        paymentMethod: 'cash',
        date: todayIsoDate(),
        notes: 'ইসলামপুর বাজার দোকান ভাড়া',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }
    if (!expIds.has('exp_sample_elec')) {
      batch.set(doc(db, `shops/${uid}/expenses/exp_sample_elec`), {
        ownerId: uid,
        title: 'বিদ্যুৎ বিল',
        category: 'বিদ্যুৎ বিল',
        amount: 1850,
        paymentMethod: 'bkash',
        date: todayIsoDate(),
        notes: 'মাসিক মিটার বিল',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }

    if (!warIds.has('war_sample_fan')) {
      batch.set(doc(db, `shops/${uid}/warranties/war_sample_fan`), {
        ownerId: uid,
        productId: 'prod_walton_fan',
        productName: 'Walton Ceiling Fan 56" (Ivory)',
        serialNo: 'WLT-FAN-2026-881',
        customerName: 'মিসেস ফারহানা বেগম',
        customerPhone: '01755-667788',
        invoiceNo: 'INV-1000',
        purchaseDate: todayIsoDate(),
        expiryDate: '2029-12-23',
        status: 'active',
        issueNotes: '৩ বছরের মোটর ওয়ারেন্টি',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount++;
    }

    if (!ntfIds.has('ntf_sample_mcb')) {
      batch.set(doc(db, `shops/${uid}/notifications/ntf_sample_mcb`), {
        ownerId: uid,
        title: 'স্টক শেষ সতর্কতা',
        message: 'Havells MCB 32A Single Pole এর স্টক শূন্য (0)। দ্রুত রিস্টক করুন।',
        type: 'out_of_stock',
        isRead: false,
        createdAt: serverTimestamp(),
      });
      addedCount++;
    }

    if (addedCount === 0) return;

    try {
      await batch.commit();
      await writeLog('নমুনা ডাটা লোড', 'system', 'AN Electric & Hardware', `${addedCount} টি নমুনা রেকর্ড যুক্ত হয়েছে`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shops/${uid}`);
    }
  }, [uid, writeLog]);

  const importProductsBatch: ShopContextValue['importProductsBatch'] = useCallback(
    async (rows, options) => {
      if (!uid || rows.length === 0) return 0;
      const sliced = rows.slice(0, MAX_CATALOG_CAPACITY);
      const total = sliced.length;
      let committed = 0;

      try {
        for (let i = 0; i < total; i += BATCH_CHUNK_SIZE) {
          if (options?.cancelRef?.current) break;
          const chunk = sliced.slice(i, i + BATCH_CHUNK_SIZE);
          const batch = writeBatch(db);
          for (const row of chunk) {
            const id = safeId('imp');
            batch.set(doc(db, `shops/${uid}/products/${id}`), {
              ownerId: uid,
              name: row.name.trim().slice(0, 160),
              sku: row.sku.trim().slice(0, 64),
              barcode: (row.barcode || '').trim().slice(0, 64),
              category: row.category.trim().slice(0, 100),
              brand: (row.brand || '').trim().slice(0, 80),
              unit: (row.unit || 'Pcs').trim().slice(0, 32),
              purchasePrice: Math.max(0, Number(row.purchasePrice) || 0),
              salePrice: Math.max(0, Number(row.salePrice) || 0),
              wholesalePrice: Math.max(0, Number(row.wholesalePrice) || 0),
              stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
              minStock: Math.max(0, Math.floor(Number(row.minStock) || 5)),
              supplierId: '',
              supplierName: (row.supplierName || '').trim().slice(0, 120),
              warrantyMonths: Math.max(0, Math.floor(Number(row.warrantyMonths) || 0)),
              location: (row.location || '').trim().slice(0, 80),
              description: (row.description || '').trim().slice(0, 1000),
              isDeleted: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          committed += chunk.length;
          options?.onProgress?.(committed, total);
          // Yield to keep UI responsive during large imports up to 50,000 SKUs
          if (i + BATCH_CHUNK_SIZE < total) {
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        if (committed > 0) {
          setTotalProductCount((c) => c + committed);
          await writeLog('CSV ইমপোর্ট', 'product', `${committed.toLocaleString()} টি পণ্য`, 'বাল্ক ইমপোর্ট সম্পন্ন');
        }
        return committed;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${uid}/products`);
        return committed;
      }
    },
    [uid, writeLog]
  );

  const restoreFromBackup: ShopContextValue['restoreFromBackup'] = useCallback(
    async (backup, onProgress) => {
      if (!uid) return;
      const str = (v: unknown, max: number, fallback = '') =>
        (typeof v === 'string' ? v : fallback).trim().slice(0, max);
      const num = (v: unknown, min: number, max: number, fallback = 0) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
      };
      const validId = (raw: unknown, prefix: string) =>
        typeof raw === 'string' && raw.length >= 1 && raw.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(raw)
          ? raw
          : safeId(prefix);

      type Task = {
        collectionName: string;
        id: string;
        createData: Record<string, unknown>;
        updateData?: Record<string, unknown>;
        skipIfExists?: boolean;
      };

      const tasks: Task[] = [];
      const arr = (k: string) => (Array.isArray(backup[k]) ? (backup[k] as unknown[]) : []);

      for (const raw of arr('categories').slice(0, 500)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const name = str(o.name, 100);
        if (!name) continue;
        const base = {
          name,
          nameBn: str(o.nameBn, 100),
          color: str(o.color, 24, '#2563eb'),
          description: str(o.description, 240),
        };
        tasks.push({ collectionName: 'categories', id: validId(o.id, 'cat'), createData: base, updateData: base });
      }

      for (const raw of arr('suppliers').slice(0, 1000)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const name = str(o.name, 120);
        if (!name) continue;
        const base = {
          name,
          company: str(o.company, 140),
          phone: str(o.phone, 40),
          email: str(o.email, 120),
          address: str(o.address, 240),
          balanceDue: num(o.balanceDue, -100000000, 100000000),
          notes: str(o.notes, 500),
        };
        tasks.push({ collectionName: 'suppliers', id: validId(o.id, 'sup'), createData: base, updateData: base });
      }

      for (const raw of arr('customers').slice(0, 2000)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const name = str(o.name, 120);
        if (!name) continue;
        const base = {
          name,
          phone: str(o.phone, 40),
          email: str(o.email, 120),
          address: str(o.address, 240),
          totalSpent: num(o.totalSpent, 0, 1000000000),
          totalDue: num(o.totalDue, 0, 1000000000),
          notes: str(o.notes, 500),
        };
        tasks.push({ collectionName: 'customers', id: validId(o.id, 'cust'), createData: base, updateData: base });
      }

      for (const raw of arr('products').slice(0, MAX_CATALOG_CAPACITY)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const name = str(o.name, 160);
        const sku = str(o.sku, 64);
        const category = str(o.category, 100);
        if (!name || !sku || !category) continue;
        const base = {
          name,
          sku,
          barcode: str(o.barcode, 64),
          category,
          brand: str(o.brand, 80),
          unit: str(o.unit, 32, 'Pcs'),
          purchasePrice: num(o.purchasePrice, 0, 100000000),
          salePrice: num(o.salePrice, 0, 100000000),
          wholesalePrice: num(o.wholesalePrice, 0, 100000000),
          stock: Math.floor(num(o.stock, 0, 10000000)),
          minStock: Math.floor(num(o.minStock, 0, 10000000)),
          supplierId: str(o.supplierId, 128),
          supplierName: str(o.supplierName, 120),
          warrantyMonths: Math.floor(num(o.warrantyMonths, 0, 240)),
          location: str(o.location, 80),
          description: str(o.description, 1000),
          isDeleted: Boolean(o.isDeleted),
        };
        tasks.push({ collectionName: 'products', id: validId(o.id, 'prod'), createData: base, updateData: base });
      }

      for (const raw of arr('expenses').slice(0, 2000)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const title = str(o.title, 140);
        const category = str(o.category, 80);
        if (!title || !category) continue;
        const pm = ['cash', 'bkash', 'nagad', 'bank', 'card'].includes(String(o.paymentMethod))
          ? String(o.paymentMethod)
          : 'cash';
        const base = {
          title,
          category,
          amount: num(o.amount, 0, 1000000000),
          paymentMethod: pm,
          date: str(o.date, 32, todayIsoDate()),
          notes: str(o.notes, 500),
        };
        tasks.push({ collectionName: 'expenses', id: validId(o.id, 'exp'), createData: base, updateData: base });
      }

      for (const raw of arr('invoices').slice(0, 1500)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const invoiceNo = str(o.invoiceNo, 40);
        const customerName = str(o.customerName, 120);
        const items = Array.isArray(o.items) ? o.items.slice(0, 50) : [];
        if (!invoiceNo || !customerName || items.length === 0 || typeof items[0] !== 'object' || !items[0]) continue;
        const pm = ['cash', 'bkash', 'nagad', 'bank', 'card', 'due'].includes(String(o.paymentMethod))
          ? String(o.paymentMethod)
          : 'cash';
        const status = ['paid', 'partial', 'due', 'cancelled'].includes(String(o.status))
          ? String(o.status)
          : 'paid';
        const createData = {
          invoiceNo,
          customerId: str(o.customerId, 128),
          customerName,
          customerPhone: str(o.customerPhone, 40),
          items,
          subtotal: num(o.subtotal, 0, 1000000000),
          discount: num(o.discount, 0, 1000000000),
          tax: num(o.tax, 0, 1000000000),
          total: num(o.total, 0, 1000000000),
          paidAmount: num(o.paidAmount, 0, 1000000000),
          dueAmount: num(o.dueAmount, 0, 1000000000),
          paymentMethod: pm,
          status,
          notes: str(o.notes, 500),
        };
        tasks.push({
          collectionName: 'invoices',
          id: validId(o.id, 'inv'),
          createData,
          skipIfExists: true,
        });
      }

      for (const raw of arr('purchases').slice(0, 1000)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const poNo = str(o.poNo, 40);
        const supplierName = str(o.supplierName, 120);
        const items = Array.isArray(o.items) ? o.items.slice(0, 50) : [];
        if (!poNo || !supplierName || items.length === 0 || typeof items[0] !== 'object' || !items[0]) continue;
        const status = ['received', 'pending', 'cancelled'].includes(String(o.status))
          ? String(o.status)
          : 'received';
        tasks.push({
          collectionName: 'purchases',
          id: validId(o.id, 'po'),
          createData: {
            poNo,
            supplierId: str(o.supplierId, 128),
            supplierName,
            items,
            subtotal: num(o.subtotal, 0, 1000000000),
            total: num(o.total, 0, 1000000000),
            paidAmount: num(o.paidAmount, 0, 1000000000),
            dueAmount: num(o.dueAmount, 0, 1000000000),
            status,
            notes: str(o.notes, 500),
          },
          skipIfExists: true,
        });
      }

      for (const raw of arr('warranties').slice(0, 1000)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const productName = str(o.productName, 160);
        const serialNo = str(o.serialNo, 80);
        const customerName = str(o.customerName, 120);
        if (!productName || !serialNo || !customerName) continue;
        const status = ['active', 'claimed', 'servicing', 'replaced', 'expired'].includes(String(o.status))
          ? String(o.status)
          : 'active';
        const createData = {
          productId: str(o.productId, 128),
          productName,
          serialNo,
          customerName,
          customerPhone: str(o.customerPhone, 40),
          invoiceNo: str(o.invoiceNo, 40),
          purchaseDate: str(o.purchaseDate, 32, todayIsoDate()),
          expiryDate: str(o.expiryDate, 32, todayIsoDate()),
          status,
          issueNotes: str(o.issueNotes, 500),
        };
        tasks.push({
          collectionName: 'warranties',
          id: validId(o.id, 'war'),
          createData,
          updateData: { status: createData.status, issueNotes: createData.issueNotes, expiryDate: createData.expiryDate },
        });
      }

      for (const raw of arr('transactions').slice(0, 1500)) {
        if (!raw || typeof raw !== 'object') continue;
        const o = raw as Record<string, unknown>;
        const partyName = str(o.partyName, 140);
        if (!partyName) continue;
        const type = ['income', 'expense', 'due_collection', 'supplier_payment'].includes(String(o.type))
          ? String(o.type)
          : 'income';
        const pm = ['cash', 'bkash', 'nagad', 'bank', 'card'].includes(String(o.paymentMethod))
          ? String(o.paymentMethod)
          : 'cash';
        tasks.push({
          collectionName: 'transactions',
          id: validId(o.id, 'tx'),
          createData: {
            type,
            partyName,
            amount: num(o.amount, 0, 1000000000),
            paymentMethod: pm,
            reference: str(o.reference, 80),
            notes: str(o.notes, 400),
          },
          skipIfExists: true,
        });
      }

      // Restore safe shop settings (excluding immutable ownerId/createdAt)
      if (backup.settings && typeof backup.settings === 'object') {
        const s = backup.settings as Record<string, unknown>;
        const patch: Partial<ShopSettings> = {};
        if (typeof s.name === 'string' && s.name.trim()) patch.name = str(s.name, 120);
        if (typeof s.nameBn === 'string') patch.nameBn = str(s.nameBn, 120);
        if (typeof s.tagline === 'string') patch.tagline = str(s.tagline, 160);
        if (typeof s.address === 'string') patch.address = str(s.address, 240);
        if (typeof s.phone === 'string') patch.phone = str(s.phone, 40);
        if (typeof s.currency === 'string' && s.currency.trim()) patch.currency = str(s.currency, 8);
        if (typeof s.invoicePrefix === 'string') patch.invoicePrefix = str(s.invoicePrefix, 20);
        if (typeof s.footerText === 'string') patch.footerText = str(s.footerText, 240);
        if (s.defaultLowStock !== undefined) patch.defaultLowStock = Math.floor(num(s.defaultLowStock, 0, 100000));
        if (s.taxRate !== undefined) patch.taxRate = num(s.taxRate, 0, 100);
        if (s.nextInvoiceNumber !== undefined) patch.nextInvoiceNumber = Math.floor(num(s.nextInvoiceNumber, 1, 100000000));
        if (s.nextPoNumber !== undefined) patch.nextPoNumber = Math.floor(num(s.nextPoNumber, 1, 100000000));
        if (s.language === 'bn' || s.language === 'en') patch.language = s.language;
        if (s.theme === 'light' || s.theme === 'dark') patch.theme = s.theme;
        if (Object.keys(patch).length > 0) {
          await updateSettings(patch);
        }
      }

      const total = tasks.length;
      if (total === 0) return;

      // Pre-check existing doc IDs per collection so we never violate immutable createdAt rules
      const existingByCol = new Map<string, Set<string>>();
      const uniqueCols = Array.from(new Set(tasks.map((t) => t.collectionName)));
      await Promise.all(
        uniqueCols.map(async (colName) => {
          const ids = new Set<string>();
          try {
            const snap = await getDocs(
              query(collection(db, `shops/${uid}/${colName}`), where('ownerId', '==', uid), limit(2500))
            );
            snap.forEach((d) => ids.add(d.id));
          } catch {
            // keep empty if fetch fails
          }
          existingByCol.set(colName, ids);
        })
      );

      let processed = 0;
      let written = 0;
      try {
        for (let i = 0; i < total; i += BATCH_CHUNK_SIZE) {
          const chunk = tasks.slice(i, i + BATCH_CHUNK_SIZE);
          const batch = writeBatch(db);
          let ops = 0;
          for (const task of chunk) {
            const exists = existingByCol.get(task.collectionName)?.has(task.id) ?? false;
            const ref = doc(db, `shops/${uid}/${task.collectionName}/${task.id}`);
            if (exists) {
              if (task.skipIfExists || !task.updateData) {
                processed++;
                continue;
              }
              batch.update(ref, { ...task.updateData, updatedAt: serverTimestamp() });
              ops++;
              written++;
            } else {
              const payload: Record<string, unknown> = {
                ...task.createData,
                ownerId: uid,
                createdAt: serverTimestamp(),
              };
              if (task.collectionName !== 'transactions') {
                payload.updatedAt = serverTimestamp();
              }
              batch.set(ref, payload);
              ops++;
              written++;
            }
            processed++;
          }
          if (ops > 0) await batch.commit();
          onProgress?.(processed, total);
          if (i + BATCH_CHUNK_SIZE < total) {
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        getCountFromServer(query(collection(db, `shops/${uid}/products`), where('ownerId', '==', uid)))
          .then((snap) => setTotalProductCount(snap.data().count))
          .catch(() => {});
        await writeLog('ব্যাকআপ রিস্টোর', 'system', 'All-Data Backup', `${written.toLocaleString()} টি রেকর্ড পুনরুদ্ধার হয়েছে`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `shops/${uid}`);
      }
    },
    [uid, writeLog, updateSettings]
  );

  const signOut = useCallback(async () => {
    await signOutUser();
  }, []);

  return (
    <ShopContext.Provider
      value={{
        user,
        authReady,
        dataLoading,
        settings,
        products,
        deletedProducts,
        totalProductCount: effectiveTotalProducts,
        hasMoreProducts,
        loadingMoreProducts,
        loadMoreProducts,
        categories,
        suppliers,
        customers,
        invoices,
        purchases,
        expenses,
        warranties,
        logs,
        notifications,
        transactions,
        lang: settings.language,
        theme: settings.theme,
        toasts,
        notify,
        dismissToast,
        setLanguage,
        toggleTheme,
        updateSettings,
        signOut,
        saveProduct,
        softDeleteProduct,
        restoreProduct,
        hardDeleteProduct,
        adjustStock,
        saveCategory,
        deleteCategory,
        saveSupplier,
        deleteSupplier,
        paySupplier,
        saveCustomer,
        deleteCustomer,
        collectCustomerDue,
        createInvoice,
        updateInvoicePayment,
        cancelInvoice,
        recordSalesReturn,
        logCustomAction,
        createPurchase,
        updatePurchaseStatus,
        saveExpense,
        deleteExpense,
        saveWarranty,
        updateWarrantyStatus,
        deleteWarranty,
        addCashTransaction,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        loadSampleData,
        importProductsBatch,
        restoreFromBackup,
        clearRecycleBin,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used within ShopProvider');
  return ctx;
}
