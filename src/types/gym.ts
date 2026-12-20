export type UserRole = 'admin' | 'trainer' | 'reception_staff' | 'client';
export type ActorRole = 'admin' | 'trainer' | 'reception_staff';
export type CalendarMode = 'BS' | 'AD';
export type ThemeMode = 'light' | 'dark';
export type MemberStatus = 'active' | 'expiring' | 'expired';
export type PaymentType = 'admission' | 'due_clearance' | 'renewal';
export type PaymentMethod = 'cash' | 'fonepay' | 'esewa' | 'khalti' | 'qr' | 'bank';
export type ProductCategory = 'supplement' | 'gear' | 'cafe';
export type ReportPeriod = 'daily' | 'monthly' | 'annual';
export type NotificationType =
  | 'admission'
  | 'payment'
  | 'sale'
  | 'pt'
  | 'low_stock'
  | 'renewal_request'
  | 'store_order'
  | 'cafe_order';

export type ClientOrderType = 'renewal' | 'store_order' | 'cafe_order';
export type ClientOrderStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  baseSalary?: number;
  commissionRatePct?: number;
  xpPoints: number;
  rankTier?: string;
  streakDays?: number;
  inviteId?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffDirectoryEntry {
  uid: string;
  displayName: string;
  role: ActorRole;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface RoleInvite {
  id: string;
  email: string;
  displayName: string;
  role: ActorRole;
  baseSalary: number;
  commissionRatePct: number;
  claimed: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface Member {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  userId?: string;
  planName: string;
  planMonths: number;
  admissionDate: string; // YYYY-MM-DD (AD canonical)
  expiryDate: string;    // YYYY-MM-DD (AD canonical)
  totalFee: number;
  paidAmount: number;
  dueAmount: number;
  status: MemberStatus;
  enrolledByUid: string;
  enrolledByName: string;
  enrolledByEmail?: string;
  enrolledByRole: ActorRole;
  commissionEligible: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberUserId?: string;
  type: PaymentType;
  amount: number;
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  recordedByUid: string;
  recordedByName: string;
  recordedByEmail?: string;
  recordedByRole: ActorRole;
  commissionEligible: boolean;
  createdAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  sku: string;
  unitPrice: number;
  costPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  imageKey?: string;
  updatedAt?: unknown;
}

export interface SaleRecord {
  id: string;
  productId: string;
  itemName: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  customerName?: string;
  date: string; // YYYY-MM-DD
  recordedByUid: string;
  recordedByName: string;
  recordedByEmail?: string;
  recordedByRole: ActorRole;
  commissionEligible: boolean;
  createdAt?: unknown;
}

export interface PTSession {
  id: string;
  memberId: string;
  memberName: string;
  memberUserId?: string;
  trainerUid: string;
  trainerName: string;
  trainerEmail?: string;
  sessionDate: string; // YYYY-MM-DD
  focusArea?: string;
  chargeAmount: number;
  trainerPayout: number;
  netMargin: number;
  notes?: string;
  recordedByUid: string;
  recordedByRole: ActorRole;
  createdAt?: unknown;
}

export interface PayrollRecord {
  id: string;
  staffUid: string;
  staffName: string;
  staffEmail?: string;
  staffRole: 'trainer' | 'reception_staff';
  monthKey: string; // YYYY-MM
  baseSalary: number;
  bonus?: number;
  commissionBonus: number;
  deductions: number;
  netPaid: number;
  status: 'pending' | 'paid';
  paidDate?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PlanAudience = 'student' | 'regular';

export interface MembershipPlan {
  id: string;
  name: string;
  audience: PlanAudience;
  durationMonths: number;
  price: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface AdminNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  amount: number;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  isRead: boolean;
  createdAt?: unknown;
}

export interface AppSettings {
  gymName: string;
  cafeEnabled: boolean;
  trainingGuideEnabled: boolean;
  workoutTrackerEnabled?: boolean;
  defaultTrainerCommissionPct: number;
  paymentReceiverName?: string;
  fonepayQrUrl?: string;
  fonepayNumber?: string;
  esewaId?: string;
  khaltiId?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ClientOrder {
  id: string;
  userId: string;
  customerName: string;
  customerPhone?: string;
  memberId?: string;
  enrolledByUid?: string;
  enrolledByRole?: ActorRole;
  orderType: ClientOrderType;
  planId?: string;
  planName?: string;
  planMonths?: number;
  productId?: string;
  itemName: string;
  category?: ProductCategory;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  status: ClientOrderStatus;
  reviewNote?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedByRole?: ActorRole;
  date: string; // YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkoutLogStatus = 'in_progress' | 'completed';
export type WorkoutRetentionMode = 'weekly' | 'monthly';

export interface WorkoutLog {
  id: string;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  muscle: string;
  track: string;
  setsReps: string;
  date: string; // YYYY-MM-DD
  weekStart: string; // YYYY-MM-DD (Monday of that week)
  startedAtMs: number;
  completedAtMs?: number;
  durationSec?: number;
  status: WorkoutLogStatus;
  retentionMode: WorkoutRetentionMode;
  expiresAt: string; // YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}
