import { Timestamp } from 'firebase/firestore';

export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank' | 'card' | 'due';
export type ExpensePaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank' | 'card';
export type InvoiceStatus = 'paid' | 'partial' | 'due' | 'cancelled';
export type PurchaseStatus = 'received' | 'pending' | 'cancelled';
export type WarrantyStatus = 'active' | 'claimed' | 'servicing' | 'replaced' | 'expired';
export type NotificationType = 'low_stock' | 'out_of_stock' | 'sale' | 'due' | 'system';
export type CashTxType = 'income' | 'expense' | 'due_collection' | 'supplier_payment';

export type PageId =
  | 'dashboard'
  | 'products'
  | 'add-product'
  | 'categories'
  | 'stock'
  | 'suppliers'
  | 'import-export'
  | 'backup'
  | 'reports'
  | 'notifications'
  | 'logs'
  | 'recycle-bin'
  | 'settings'
  | 'pos'
  | 'invoices'
  | 'purchases'
  | 'customers'
  | 'expenses'
  | 'accounting'
  | 'warranty'
  | 'barcode'
  | 'ai'
  | 'electricians'
  | 'quotations'
  | 'closing';

export interface ShopSettings {
  ownerId: string;
  name: string;
  nameBn: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  currency: string;
  defaultLowStock: number;
  taxRate: number;
  invoicePrefix: string;
  footerText: string;
  language: Language;
  theme: ThemeMode;
  nextInvoiceNumber: number;
  nextPoNumber: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  brand: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  wholesalePrice: number;
  stock: number;
  minStock: number;
  supplierId: string;
  supplierName: string;
  warrantyMonths: number;
  location: string;
  description: string;
  isDeleted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  nameBn: string;
  color: string;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Supplier {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  balanceDue: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  totalSpent: number;
  totalDue: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  qty: number;
  unitPrice: number;
  purchasePrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNo: string;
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
  status: InvoiceStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PurchaseItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  qty: number;
  unitCost: number;
  total: number;
}

export interface Purchase {
  id: string;
  ownerId: string;
  poNo: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  subtotal: number;
  total: number;
  paidAmount: number;
  dueAmount: number;
  status: PurchaseStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Expense {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: ExpensePaymentMethod;
  date: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Warranty {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  serialNo: string;
  customerName: string;
  customerPhone: string;
  invoiceNo: string;
  purchaseDate: string;
  expiryDate: string;
  status: WarrantyStatus;
  issueNotes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: string;
  entityType: string;
  entityName: string;
  details: string;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt?: Timestamp;
}

export interface CashTransaction {
  id: string;
  ownerId: string;
  type: CashTxType;
  partyName: string;
  amount: number;
  paymentMethod: ExpensePaymentMethod;
  reference: string;
  notes: string;
  createdAt?: Timestamp;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface Electrician {
  id: string;
  name: string;
  phone: string;
  area: string;
  defaultRatePct: number;
  totalSalesReferred: number;
  totalCommissionEarned: number;
  totalCommissionPaid: number;
  notes: string;
  createdAtIso: string;
}

export interface CommissionEntry {
  id: string;
  electricianId: string;
  type: 'earn' | 'payout';
  invoiceNo?: string;
  saleAmount?: number;
  ratePct?: number;
  amount: number;
  method?: ExpensePaymentMethod;
  note: string;
  dateIso: string;
}

export interface QuotationItem {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  qty: number;
  unitPrice: number;
  purchasePrice: number;
  total: number;
}

export interface Quotation {
  id: string;
  quoteNo: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  projectTitle: string;
  items: QuotationItem[];
  subtotal: number;
  labourCharge: number;
  discount: number;
  tax: number;
  total: number;
  validUntil: string;
  status: 'draft' | 'sent' | 'converted';
  convertedInvoiceNo?: string;
  notes: string;
  createdAtIso: string;
}

export interface ClosingRecord {
  id: string;
  date: string;
  openingCash: number;
  cashIn: number;
  cashOut: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  salesTotal: number;
  salesCount: number;
  digitalTotal: number;
  dueTotal: number;
  expensesTotal: number;
  returnsTotal: number;
  note: string;
  closedAtIso: string;
}

