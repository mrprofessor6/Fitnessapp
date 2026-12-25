import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActorRole,
  AppSettings,
  ClientOrder,
  ClientOrderType,
  Member,
  MemberStatus,
  MembershipPlan,
  PaymentMethod,
  PaymentType,
  PlanAudience,
  Product,
  ProductCategory,
  RoleInvite,
  UserProfile,
  UserRole,
  WorkoutLog,
  WorkoutRetentionMode,
} from '../types/gym';
import { addMonthsISO, currentMonthKey, daysRemaining, todayISO } from '../utils/nepaliDate';
import { addDaysISO, weekStartISO } from '../utils/paymentHelpers';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function computeMemberStatus(expiryDate: string): MemberStatus {
  const rem = daysRemaining(expiryDate);
  if (rem < 0) return 'expired';
  if (rem <= 7) return 'expiring';
  return 'active';
}

export async function ensureAppSettings(adminUid: string): Promise<AppSettings> {
  const ref = doc(db, 'appSettings', 'features');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as AppSettings;
    }
    const defaults: AppSettings = {
      gymName: 'Manoj Fitness',
      cafeEnabled: false,
      trainingGuideEnabled: true,
      defaultTrainerCommissionPct: 10,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, defaults);
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appSettings/features');
  }
}

export async function updateAppSettings(
  adminUid: string,
  patch: Partial<
    Pick<
      AppSettings,
      | 'cafeEnabled'
      | 'trainingGuideEnabled'
      | 'workoutTrackerEnabled'
      | 'defaultTrainerCommissionPct'
      | 'gymName'
      | 'paymentReceiverName'
      | 'fonepayQrUrl'
      | 'fonepayNumber'
      | 'esewaId'
      | 'khaltiId'
    >
  >
) {
  const ref = doc(db, 'appSettings', 'features');
  try {
    const snap = await getDoc(ref);
    const current: AppSettings = snap.exists()
      ? (snap.data() as AppSettings)
      : {
          gymName: 'Manoj Fitness',
          cafeEnabled: false,
          trainingGuideEnabled: true,
          workoutTrackerEnabled: false,
          defaultTrainerCommissionPct: 10,
          updatedBy: adminUid,
        };
    const paymentReceiverName = clampStr(
      patch.paymentReceiverName ?? current.paymentReceiverName,
      100
    );
    const fonepayQrUrl = clampStr(patch.fonepayQrUrl ?? current.fonepayQrUrl, 300);
    const fonepayNumber = clampStr(patch.fonepayNumber ?? current.fonepayNumber, 60);
    const esewaId = clampStr(patch.esewaId ?? current.esewaId, 60);
    const khaltiId = clampStr(patch.khaltiId ?? current.khaltiId, 60);
    await setDoc(ref, {
      gymName: clampStr(patch.gymName ?? current.gymName, 80) || 'Manoj Fitness',
      cafeEnabled: patch.cafeEnabled ?? current.cafeEnabled,
      trainingGuideEnabled: patch.trainingGuideEnabled ?? current.trainingGuideEnabled,
      workoutTrackerEnabled:
        patch.workoutTrackerEnabled ?? current.workoutTrackerEnabled ?? false,
      defaultTrainerCommissionPct: Number(
        patch.defaultTrainerCommissionPct ?? current.defaultTrainerCommissionPct
      ),
      ...(paymentReceiverName ? { paymentReceiverName } : {}),
      ...(fonepayQrUrl ? { fonepayQrUrl } : {}),
      ...(fonepayNumber ? { fonepayNumber } : {}),
      ...(esewaId ? { esewaId } : {}),
      ...(khaltiId ? { khaltiId } : {}),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'appSettings/features');
  }
}

export async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = (firebaseUser.email ?? '').toLowerCase();
    const isOwner = email === 'dollareyprofessor6@gmail.com';
    const pendingName =
      typeof window !== 'undefined'
        ? window.sessionStorage.getItem('mf_pending_auth_name') ||
          window.sessionStorage.getItem('mf_pending_phone_name') ||
          ''
        : '';
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('mf_pending_auth_name');
      window.sessionStorage.removeItem('mf_pending_phone_name');
    }
    const displayName =
      clampStr(
        firebaseUser.displayName ||
          pendingName ||
          email.split('@')[0] ||
          firebaseUser.phoneNumber ||
          'Manoj Member',
        100
      ) || 'Manoj Member';

    let role: UserRole = isOwner ? 'admin' : 'client';
    let baseSalary = 0;
    let commissionRatePct = 0;
    let inviteId: string | undefined;

    if (!isOwner && email && firebaseUser.emailVerified) {
      try {
        const invQ = query(
          collection(db, 'roleInvites'),
          where('email', '==', email),
          where('claimed', '==', false),
          limit(1)
        );
        const invSnap = await getDocs(invQ);
        if (!invSnap.empty) {
          const inv = invSnap.docs[0].data() as RoleInvite;
          role = inv.role;
          baseSalary = inv.baseSalary;
          commissionRatePct = inv.commissionRatePct;
          inviteId = inv.id;
        }
      } catch (inviteErr) {
        console.warn('Skipping role invite lookup:', inviteErr);
      }
    }

    const profile: UserProfile = {
      uid,
      displayName,
      ...(email ? { email } : {}),
      ...(firebaseUser.phoneNumber ? { phone: clampStr(firebaseUser.phoneNumber, 30) } : {}),
      role,
      baseSalary,
      commissionRatePct,
      xpPoints: 0,
      rankTier: 'Iron Novice',
      streakDays: 1,
      ...(inviteId ? { inviteId } : {}),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, profile);

    if (role === 'admin' || role === 'trainer' || role === 'reception_staff') {
      batch.set(doc(db, 'staffDirectory', uid), {
        uid,
        displayName,
        role,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }

    if (inviteId) {
      batch.update(doc(db, 'roleInvites', inviteId), { claimed: true });
    }

    await batch.commit();
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function createAdmission(params: {
  fullName: string;
  phone: string;
  email?: string;
  userId?: string;
  planName: string;
  planMonths: number;
  admissionDate: string;
  totalFee: number;
  paidAmount: number;
  method: PaymentMethod;
  actor: UserProfile;
}) {
  const memberId = makeId('mem');
  const paymentId = makeId('pay');
  const notifId = makeId('not');

  const totalFee = Math.max(0, Number(params.totalFee));
  const paidAmount = Math.min(totalFee, Math.max(0, Number(params.paidAmount)));
  const dueAmount = Math.max(0, totalFee - paidAmount);
  const expiryDate = addMonthsISO(params.admissionDate, Math.max(1, params.planMonths));
  const actorRole: ActorRole =
    params.actor.role === 'trainer' || params.actor.role === 'reception_staff'
      ? params.actor.role
      : 'admin';
  const commissionEligible = actorRole === 'trainer' || actorRole === 'admin';

  const batch = writeBatch(db);
  const memberDoc: Member = {
    id: memberId,
    fullName: clampStr(params.fullName, 100),
    phone: clampStr(params.phone, 30),
    ...(params.email?.trim() ? { email: clampStr(params.email, 160) } : {}),
    ...(params.userId?.trim() ? { userId: clampStr(params.userId, 128) } : {}),
    planName: clampStr(params.planName, 80),
    planMonths: Math.max(1, Math.min(60, Math.round(params.planMonths))),
    admissionDate: params.admissionDate,
    expiryDate,
    totalFee,
    paidAmount,
    dueAmount,
    status: computeMemberStatus(expiryDate),
    enrolledByUid: params.actor.uid,
    enrolledByName: clampStr(params.actor.displayName, 100),
    ...(params.actor.email ? { enrolledByEmail: clampStr(params.actor.email, 160) } : {}),
    enrolledByRole: actorRole,
    commissionEligible,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  batch.set(doc(db, 'members', memberId), memberDoc);

  if (paidAmount > 0) {
    batch.set(doc(db, 'payments', paymentId), {
      id: paymentId,
      memberId,
      memberName: memberDoc.fullName,
      ...(memberDoc.userId ? { memberUserId: memberDoc.userId } : {}),
      type: 'admission' as PaymentType,
      amount: paidAmount,
      method: params.method,
      date: params.admissionDate,
      recordedByUid: params.actor.uid,
      recordedByName: clampStr(params.actor.displayName, 100),
      ...(params.actor.email ? { recordedByEmail: clampStr(params.actor.email, 160) } : {}),
      recordedByRole: actorRole,
      commissionEligible,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    type: 'admission',
    title: `New Admission: ${memberDoc.fullName}`,
    message: clampStr(
      `${params.actor.displayName} (${actorRole === 'trainer' ? 'Trainer' : actorRole === 'reception_staff' ? 'Reception' : 'Admin'}) enrolled ${memberDoc.fullName} · Paid Rs. ${paidAmount.toLocaleString()} · Due Rs. ${dueAmount.toLocaleString()}`,
      300
    ),
    amount: paidAmount,
    actorUid: params.actor.uid,
    actorName: clampStr(params.actor.displayName, 100),
    actorRole,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${memberId}`);
  }
}

export async function collectDueOrRenew(params: {
  member: Member;
  mode: 'due_clearance' | 'renewal';
  amount: number;
  method: PaymentMethod;
  date: string;
  renewMonths?: number;
  renewFee?: number;
  actor: UserProfile;
}) {
  const paymentId = makeId('pay');
  const notifId = makeId('not');
  const amount = Math.max(1, Number(params.amount));
  const actorRole: ActorRole =
    params.actor.role === 'trainer' || params.actor.role === 'reception_staff'
      ? params.actor.role
      : 'admin';
  const commissionEligible = actorRole === 'trainer' || actorRole === 'admin';

  const isRenewal = params.mode === 'renewal';
  const extraFee = isRenewal ? Math.max(0, Number(params.renewFee ?? 0)) : 0;
  const newTotalFee = params.member.totalFee + extraFee;
  const newPaid = params.member.paidAmount + amount;
  const newDue = Math.max(0, newTotalFee - newPaid);
  const newExpiry = isRenewal
    ? addMonthsISO(
        daysRemaining(params.member.expiryDate) > 0 ? params.member.expiryDate : params.date,
        params.renewMonths ?? 1
      )
    : params.member.expiryDate;

  const batch = writeBatch(db);
  batch.update(doc(db, 'members', params.member.id), {
    totalFee: newTotalFee,
    paidAmount: newPaid,
    dueAmount: newDue,
    expiryDate: newExpiry,
    status: computeMemberStatus(newExpiry),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'payments', paymentId), {
    id: paymentId,
    memberId: params.member.id,
    memberName: params.member.fullName,
    ...(params.member.userId ? { memberUserId: params.member.userId } : {}),
    type: params.mode,
    amount,
    method: params.method,
    date: params.date,
    recordedByUid: params.actor.uid,
    recordedByName: clampStr(params.actor.displayName, 100),
    ...(params.actor.email ? { recordedByEmail: clampStr(params.actor.email, 160) } : {}),
    recordedByRole: actorRole,
    commissionEligible,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    type: 'payment',
    title: isRenewal ? `Membership Renewed: ${params.member.fullName}` : `Due Payment: ${params.member.fullName}`,
    message: clampStr(
      `${params.actor.displayName} (${actorRole === 'trainer' ? 'Trainer' : actorRole === 'reception_staff' ? 'Reception' : 'Admin'}) collected Rs. ${amount.toLocaleString()} · Remaining due Rs. ${newDue.toLocaleString()}`,
      300
    ),
    amount,
    actorUid: params.actor.uid,
    actorName: clampStr(params.actor.displayName, 100),
    actorRole,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
  }
}

export async function addOrRestockProduct(params: {
  existingProduct?: Product;
  name: string;
  category: ProductCategory;
  sku: string;
  unitPrice: number;
  costPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  imageKey?: string;
}) {
  const id = params.existingProduct?.id ?? makeId('prd');
  const payload: Product = {
    id,
    name: clampStr(params.name, 100),
    category: params.category,
    sku: clampStr(params.sku, 40),
    unitPrice: Math.max(0, Number(params.unitPrice)),
    costPrice: Math.max(0, Number(params.costPrice)),
    stockQty: Math.max(0, Math.round(Number(params.stockQty))),
    lowStockThreshold: Math.max(0, Math.round(Number(params.lowStockThreshold))),
    ...(params.imageKey ? { imageKey: clampStr(params.imageKey, 60) } : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function recordStoreSale(params: {
  product: Product;
  quantity: number;
  customerName?: string;
  date: string;
  actor: UserProfile;
}) {
  const qty = Math.max(1, Math.round(params.quantity));
  const saleId = makeId('sal');
  const notifId = makeId('not');
  const lowNotifId = makeId('low');
  const actorRole: ActorRole =
    params.actor.role === 'trainer' || params.actor.role === 'reception_staff'
      ? params.actor.role
      : 'admin';
  const commissionEligible = actorRole === 'trainer' || actorRole === 'admin';
  const totalAmount = qty * params.product.unitPrice;

  try {
    await runTransaction(db, async (tx) => {
      const prodRef = doc(db, 'products', params.product.id);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists()) {
        throw new Error('Product no longer exists.');
      }
      const currentProd = prodSnap.data() as Product;
      if (currentProd.stockQty < qty) {
        throw new Error(`Only ${currentProd.stockQty} left in stock.`);
      }
      const remaining = currentProd.stockQty - qty;

      tx.update(prodRef, {
        stockQty: remaining,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'sales', saleId), {
        id: saleId,
        productId: currentProd.id,
        itemName: currentProd.name,
        category: currentProd.category,
        quantity: qty,
        unitPrice: currentProd.unitPrice,
        totalAmount,
        ...(params.customerName?.trim() ? { customerName: clampStr(params.customerName, 100) } : {}),
        date: params.date,
        recordedByUid: params.actor.uid,
        recordedByName: clampStr(params.actor.displayName, 100),
        ...(params.actor.email ? { recordedByEmail: clampStr(params.actor.email, 160) } : {}),
        recordedByRole: actorRole,
        commissionEligible,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        type: 'sale',
        title: `Store Sale: ${currentProd.name} × ${qty}`,
        message: clampStr(
          `${params.actor.displayName} (${actorRole === 'trainer' ? 'Trainer' : actorRole === 'reception_staff' ? 'Reception' : 'Admin'}) sold ${qty} × ${currentProd.name} · Rs. ${totalAmount.toLocaleString()} · Stock left: ${remaining}`,
          300
        ),
        amount: totalAmount,
        actorUid: params.actor.uid,
        actorName: clampStr(params.actor.displayName, 100),
        actorRole,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      if (remaining <= currentProd.lowStockThreshold) {
        tx.set(doc(db, 'notifications', lowNotifId), {
          id: lowNotifId,
          type: 'low_stock',
          title: `Low Stock Alert: ${currentProd.name}`,
          message: clampStr(`Only ${remaining} unit(s) remaining for ${currentProd.name} (SKU: ${currentProd.sku}).`, 300),
          amount: 0,
          actorUid: params.actor.uid,
          actorName: clampStr(params.actor.displayName, 100),
          actorRole,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('stock') || error.message.includes('Product'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `sales/${saleId}`);
  }
}

export async function recordPTSession(params: {
  member: Member;
  trainerUid: string;
  trainerName: string;
  trainerEmail?: string;
  sessionDate: string;
  focusArea?: string;
  chargeAmount: number;
  trainerPayout: number;
  notes?: string;
  actor: UserProfile;
}) {
  const sessionId = makeId('pt');
  const notifId = makeId('not');
  const chargeAmount = Math.max(0, Number(params.chargeAmount));
  const trainerPayout = Math.max(0, Number(params.trainerPayout));
  const netMargin = chargeAmount - trainerPayout;
  const actorRole: ActorRole =
    params.actor.role === 'trainer' || params.actor.role === 'reception_staff'
      ? params.actor.role
      : 'admin';

  const batch = writeBatch(db);
  batch.set(doc(db, 'ptSessions', sessionId), {
    id: sessionId,
    memberId: params.member.id,
    memberName: params.member.fullName,
    ...(params.member.userId ? { memberUserId: params.member.userId } : {}),
    trainerUid: params.trainerUid,
    trainerName: clampStr(params.trainerName, 100),
    ...(params.trainerEmail ? { trainerEmail: clampStr(params.trainerEmail, 160) } : {}),
    sessionDate: params.sessionDate,
    ...(params.focusArea?.trim() ? { focusArea: clampStr(params.focusArea, 80) } : {}),
    chargeAmount,
    trainerPayout,
    netMargin,
    ...(params.notes?.trim() ? { notes: clampStr(params.notes, 300) } : {}),
    recordedByUid: params.actor.uid,
    recordedByRole: actorRole,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    type: 'pt',
    title: `PT Session: ${params.member.fullName}`,
    message: clampStr(
      `Trainer ${params.trainerName} logged PT (${params.focusArea || 'Strength'}) · Charge Rs. ${chargeAmount.toLocaleString()} · Trainer Payout Rs. ${trainerPayout.toLocaleString()}`,
      300
    ),
    amount: chargeAmount,
    actorUid: params.actor.uid,
    actorName: clampStr(params.actor.displayName, 100),
    actorRole,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ptSessions/${sessionId}`);
  }
}

export const DEFAULT_MEMBERSHIP_PLANS: Omit<MembershipPlan, 'updatedAt'>[] = [
  { id: 'plan_student_1m', name: 'Student — 1 Month', audience: 'student', durationMonths: 1, price: 1200, isActive: true },
  { id: 'plan_student_3m', name: 'Student — 3 Months', audience: 'student', durationMonths: 3, price: 2500, isActive: true },
  { id: 'plan_student_6m', name: 'Student — 6 Months', audience: 'student', durationMonths: 6, price: 4000, isActive: true },
  { id: 'plan_regular_6m', name: 'Members & Workers — 6 Months', audience: 'regular', durationMonths: 6, price: 5000, isActive: true },
  { id: 'plan_regular_12m', name: 'Members & Workers — Annual (12 Months)', audience: 'regular', durationMonths: 12, price: 8000, isActive: true },
];

export async function ensureDefaultMembershipPlans() {
  try {
    const snap = await getDocs(query(collection(db, 'membershipPlans'), limit(1)));
    if (!snap.empty) return;
    const batch = writeBatch(db);
    DEFAULT_MEMBERSHIP_PLANS.forEach((p) => {
      batch.set(doc(db, 'membershipPlans', p.id), {
        ...p,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'membershipPlans');
  }
}

export async function saveMembershipPlan(params: {
  id?: string;
  name: string;
  audience: PlanAudience;
  durationMonths: number;
  price: number;
  isActive: boolean;
}) {
  const id = params.id ?? makeId('plan');
  const payload: MembershipPlan = {
    id,
    name: clampStr(params.name, 80),
    audience: params.audience,
    durationMonths: Math.max(1, Math.min(60, Math.round(Number(params.durationMonths)))),
    price: Math.max(0, Number(params.price)),
    isActive: params.isActive,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'membershipPlans', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `membershipPlans/${id}`);
  }
}

export async function deleteMembershipPlan(id: string) {
  try {
    await deleteDoc(doc(db, 'membershipPlans', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `membershipPlans/${id}`);
  }
}

export async function createOrUpdatePayroll(params: {
  id?: string;
  staffUid: string;
  staffName: string;
  staffEmail?: string;
  staffRole: 'trainer' | 'reception_staff';
  monthKey: string;
  baseSalary: number;
  bonus?: number;
  commissionBonus: number;
  deductions: number;
  status: 'pending' | 'paid';
  paidDate?: string;
  notes?: string;
}) {
  const id = params.id ?? makeId('pr');
  const baseSalary = Math.max(0, Number(params.baseSalary));
  const bonus = Math.max(0, Number(params.bonus ?? 0));
  const commissionBonus = params.staffRole === 'trainer' ? Math.max(0, Number(params.commissionBonus)) : 0;
  const deductions = Math.max(0, Number(params.deductions));
  const netPaid = Math.max(0, baseSalary + bonus + commissionBonus - deductions);

  try {
    if (params.id) {
      await updateDoc(doc(db, 'payroll', id), {
        baseSalary,
        bonus,
        commissionBonus,
        deductions,
        netPaid,
        status: params.status,
        ...(params.paidDate ? { paidDate: params.paidDate } : {}),
        ...(params.notes?.trim() ? { notes: clampStr(params.notes, 200) } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'payroll', id), {
        id,
        staffUid: params.staffUid,
        staffName: clampStr(params.staffName, 100),
        ...(params.staffEmail ? { staffEmail: clampStr(params.staffEmail, 160) } : {}),
        staffRole: params.staffRole,
        monthKey: clampStr(params.monthKey, 16),
        baseSalary,
        bonus,
        commissionBonus,
        deductions,
        netPaid,
        status: params.status,
        ...(params.paidDate ? { paidDate: params.paidDate } : {}),
        ...(params.notes?.trim() ? { notes: clampStr(params.notes, 200) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payroll/${id}`);
  }
}

export async function markNotificationRead(notifId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function createRoleInvite(params: {
  email: string;
  displayName: string;
  role: ActorRole;
  baseSalary: number;
  commissionRatePct: number;
  adminUid: string;
}) {
  const id = makeId('inv');
  try {
    await setDoc(doc(db, 'roleInvites', id), {
      id,
      email: clampStr(params.email.toLowerCase(), 160),
      displayName: clampStr(params.displayName, 100),
      role: params.role,
      baseSalary: Math.max(0, Number(params.baseSalary)),
      commissionRatePct: params.role === 'trainer' ? Math.max(0, Math.min(100, Number(params.commissionRatePct))) : 0,
      claimed: false,
      createdBy: params.adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `roleInvites/${id}`);
  }
}

export async function updateUserRoleAndComp(params: {
  user: UserProfile;
  role: UserRole;
  baseSalary: number;
  commissionRatePct: number;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', params.user.uid), {
    role: params.role,
    baseSalary: Math.max(0, Number(params.baseSalary)),
    commissionRatePct: params.role === 'trainer' ? Math.max(0, Math.min(100, Number(params.commissionRatePct))) : 0,
    updatedAt: serverTimestamp(),
  });
  if (params.role === 'admin' || params.role === 'trainer' || params.role === 'reception_staff') {
    batch.set(doc(db, 'staffDirectory', params.user.uid), {
      uid: params.user.uid,
      displayName: clampStr(params.user.displayName, 100),
      role: params.role,
      isActive: params.user.isActive,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.delete(doc(db, 'staffDirectory', params.user.uid));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.user.uid}`);
  }
}

export async function sendRenewalRequest(member: Member, actor: UserProfile) {
  const notifId = makeId('not');
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      type: 'renewal_request',
      title: `Renewal Request: ${member.fullName}`,
      message: clampStr(`${member.fullName} requested membership renewal (${member.planName}).`, 300),
      amount: 0,
      actorUid: actor.uid,
      actorName: clampStr(actor.displayName, 100),
      actorRole: 'client',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function submitClientOrder(params: {
  actor: UserProfile;
  memberRecord: Member | null;
  orderType: ClientOrderType;
  plan?: MembershipPlan;
  product?: Product;
  quantity?: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
}) {
  const orderId = makeId('ord');
  const notifId = makeId('not');
  const date = todayISO();
  const quantity = Math.max(1, Math.min(100, Math.round(params.quantity ?? 1)));

  let unitPrice = 0;
  let itemName = 'Order';
  if (params.orderType === 'renewal' && params.plan) {
    unitPrice = Math.max(0, Number(params.plan.price));
    itemName = params.plan.name;
  } else if (params.product) {
    unitPrice = Math.max(0, Number(params.product.unitPrice));
    itemName = params.product.name;
  }
  const totalAmount = unitPrice * quantity;
  const actorRole: UserRole = params.actor.role;

  const orderDoc: ClientOrder = {
    id: orderId,
    userId: params.actor.uid,
    customerName: clampStr(params.memberRecord?.fullName || params.actor.displayName, 100) || 'Member',
    ...(params.memberRecord?.phone || params.actor.phone
      ? { customerPhone: clampStr(params.memberRecord?.phone || params.actor.phone, 30) }
      : {}),
    ...(params.memberRecord?.id ? { memberId: params.memberRecord.id } : {}),
    ...(params.memberRecord?.enrolledByUid ? { enrolledByUid: params.memberRecord.enrolledByUid } : {}),
    ...(params.memberRecord?.enrolledByRole ? { enrolledByRole: params.memberRecord.enrolledByRole } : {}),
    orderType: params.orderType,
    ...(params.plan?.id ? { planId: params.plan.id } : {}),
    ...(params.plan?.name ? { planName: clampStr(params.plan.name, 80) } : {}),
    ...(params.plan?.durationMonths ? { planMonths: params.plan.durationMonths } : {}),
    ...(params.product?.id ? { productId: params.product.id } : {}),
    itemName: clampStr(itemName, 100),
    ...(params.product?.category ? { category: params.product.category } : {}),
    quantity,
    unitPrice,
    totalAmount,
    paymentMethod: params.paymentMethod,
    ...(params.paymentRef?.trim() ? { paymentRef: clampStr(params.paymentRef, 120) } : {}),
    status: 'pending',
    date,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const notifType =
    params.orderType === 'renewal'
      ? 'renewal_request'
      : params.orderType === 'cafe_order'
      ? 'cafe_order'
      : 'store_order';
  const notifLabel =
    params.orderType === 'renewal'
      ? 'Renewal Order'
      : params.orderType === 'cafe_order'
      ? 'Cafe Order'
      : 'Store Order';

  const batch = writeBatch(db);
  batch.set(doc(db, 'clientOrders', orderId), orderDoc);
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    type: notifType,
    title: `${notifLabel}: ${orderDoc.customerName}`,
    message: clampStr(
      `${orderDoc.customerName} submitted ${quantity}× ${itemName} via ${params.paymentMethod.toUpperCase()}${
        params.paymentRef?.trim() ? ` (Ref: ${params.paymentRef.trim()})` : ''
      }. Awaiting approval.`,
      300
    ),
    amount: totalAmount,
    actorUid: params.actor.uid,
    actorName: clampStr(params.actor.displayName, 100),
    actorRole,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clientOrders/${orderId}`);
  }
}

export interface ApproveOrderResult {
  memberId?: string;
  expiryDate?: string;
  createdMember?: boolean;
  daysLeft?: number;
}

async function resolvePlanMonths(order: ClientOrder): Promise<number> {
  if (order.planMonths && order.planMonths >= 1) {
    return Math.max(1, Math.min(60, Math.round(order.planMonths)));
  }
  if (order.planId) {
    try {
      const planSnap = await getDoc(doc(db, 'membershipPlans', order.planId));
      if (planSnap.exists()) {
        const d = planSnap.data() as MembershipPlan;
        if (d.durationMonths >= 1) {
          return Math.max(1, Math.min(60, Math.round(d.durationMonths)));
        }
      }
    } catch {
      // fall through to default lookup
    }
    const def = DEFAULT_MEMBERSHIP_PLANS.find((p) => p.id === order.planId);
    if (def) return def.durationMonths;
  }
  return 1;
}

function safeMemberPhone(raw?: string): string {
  const cleaned = clampStr(raw, 30);
  return cleaned.length >= 5 ? cleaned : 'Not provided';
}

export async function approveClientOrder(
  order: ClientOrder,
  reviewer: UserProfile
): Promise<ApproveOrderResult> {
  const actorRole: ActorRole =
    reviewer.role === 'trainer' || reviewer.role === 'reception_staff'
      ? reviewer.role
      : 'admin';
  const commissionEligible = actorRole === 'trainer';
  const today = todayISO();

  let fallbackMemberId: string | undefined;
  let resolvedPlanMonths = 1;
  if (order.orderType === 'renewal') {
    resolvedPlanMonths = await resolvePlanMonths(order);
    if (!order.memberId && order.userId) {
      try {
        const existingQ = query(
          collection(db, 'members'),
          where('userId', '==', order.userId),
          limit(1)
        );
        const existingSnap = await getDocs(existingQ);
        if (!existingSnap.empty) {
          fallbackMemberId = existingSnap.docs[0].id;
        }
      } catch {
        // Proceed and create a new member document if lookup isn't matched
      }
    }
  }

  let result: ApproveOrderResult = {};

  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'clientOrders', order.id);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order no longer exists.');
      const current = orderSnap.data() as ClientOrder;
      if (current.status !== 'pending') throw new Error('Order has already been reviewed.');

      let memberSnapData: Member | null = null;
      let targetMemberId: string | undefined = current.memberId || fallbackMemberId;
      let productSnapData: Product | null = null;

      if (current.orderType === 'renewal' && targetMemberId) {
        const memRef = doc(db, 'members', targetMemberId);
        const memSnap = await tx.get(memRef);
        if (memSnap.exists()) {
          memberSnapData = memSnap.data() as Member;
        } else {
          targetMemberId = undefined;
        }
      }

      if ((current.orderType === 'store_order' || current.orderType === 'cafe_order') && current.productId) {
        const prodRef = doc(db, 'products', current.productId);
        const prodSnap = await tx.get(prodRef);
        if (prodSnap.exists()) {
          productSnapData = prodSnap.data() as Product;
          if (current.orderType === 'store_order' && productSnapData.stockQty < current.quantity) {
            throw new Error(`Only ${productSnapData.stockQty} left in stock for ${productSnapData.name}.`);
          }
        }
      }

      const orderPatch: Record<string, unknown> = {
        status: 'approved',
        reviewedByUid: reviewer.uid,
        reviewedByName: clampStr(reviewer.displayName, 100) || 'Staff',
        reviewedByRole: actorRole,
        updatedAt: serverTimestamp(),
      };

      // Apply renewal: update existing member OR create a brand-new linked member profile
      if (current.orderType === 'renewal') {
        const months = Math.max(
          1,
          Math.min(60, Math.round(current.planMonths ?? resolvedPlanMonths ?? 1))
        );
        const planLabel = clampStr(current.planName || current.itemName, 80) || 'Membership Plan';
        let memberFullName = clampStr(current.customerName, 100) || 'Member';
        let memberUserId = current.userId;
        let finalExpiry = today;

        if (memberSnapData && targetMemberId) {
          const baseDate = memberSnapData.expiryDate >= today ? memberSnapData.expiryDate : today;
          finalExpiry = addMonthsISO(baseDate, months);
          const newTotalFee = memberSnapData.totalFee + current.totalAmount;
          const newPaid = memberSnapData.paidAmount + current.totalAmount;
          const newDue = Math.max(0, newTotalFee - newPaid);

          tx.update(doc(db, 'members', targetMemberId), {
            planName: planLabel,
            planMonths: months,
            expiryDate: finalExpiry,
            totalFee: newTotalFee,
            paidAmount: newPaid,
            dueAmount: newDue,
            status: computeMemberStatus(finalExpiry),
            updatedAt: serverTimestamp(),
          });

          memberFullName = memberSnapData.fullName;
          memberUserId = memberSnapData.userId || current.userId;
          orderPatch.memberId = targetMemberId;
          result = {
            memberId: targetMemberId,
            expiryDate: finalExpiry,
            createdMember: false,
            daysLeft: Math.max(0, daysRemaining(finalExpiry)),
          };
        } else {
          // Brand-new self-registered user: create their linked Member record & activate days
          const newMemberId = makeId('mem');
          finalExpiry = addMonthsISO(today, months);
          const newMemberDoc: Member = {
            id: newMemberId,
            fullName: memberFullName,
            phone: safeMemberPhone(current.customerPhone),
            userId: current.userId,
            planName: planLabel,
            planMonths: months,
            admissionDate: today,
            expiryDate: finalExpiry,
            totalFee: current.totalAmount,
            paidAmount: current.totalAmount,
            dueAmount: 0,
            status: computeMemberStatus(finalExpiry),
            enrolledByUid: reviewer.uid,
            enrolledByName: clampStr(reviewer.displayName, 100) || 'Staff',
            ...(reviewer.email ? { enrolledByEmail: clampStr(reviewer.email, 160) } : {}),
            enrolledByRole: actorRole,
            commissionEligible,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(doc(db, 'members', newMemberId), newMemberDoc);
          targetMemberId = newMemberId;
          orderPatch.memberId = newMemberId;
          orderPatch.enrolledByUid = reviewer.uid;
          orderPatch.enrolledByRole = actorRole;
          result = {
            memberId: newMemberId,
            expiryDate: finalExpiry,
            createdMember: true,
            daysLeft: Math.max(0, daysRemaining(finalExpiry)),
          };
        }

        if (current.totalAmount > 0 && targetMemberId) {
          const paymentId = makeId('pay');
          tx.set(doc(db, 'payments', paymentId), {
            id: paymentId,
            memberId: targetMemberId,
            memberName: memberFullName,
            ...(memberUserId ? { memberUserId } : {}),
            type: (result.createdMember ? 'admission' : 'renewal') as PaymentType,
            amount: current.totalAmount,
            method: current.paymentMethod,
            date: today,
            recordedByUid: reviewer.uid,
            recordedByName: clampStr(reviewer.displayName, 100) || 'Staff',
            ...(reviewer.email ? { recordedByEmail: clampStr(reviewer.email, 160) } : {}),
            recordedByRole: actorRole,
            commissionEligible,
            createdAt: serverTimestamp(),
          });
        }
      }

      // Apply store/cafe sale & decrement stock
      if ((current.orderType === 'store_order' || current.orderType === 'cafe_order') && productSnapData && current.productId) {
        const nextStock = Math.max(0, productSnapData.stockQty - current.quantity);
        tx.update(doc(db, 'products', current.productId), {
          stockQty: nextStock,
          updatedAt: serverTimestamp(),
        });

        const saleId = makeId('sale');
        tx.set(doc(db, 'sales', saleId), {
          id: saleId,
          productId: productSnapData.id,
          itemName: productSnapData.name,
          category: productSnapData.category,
          quantity: current.quantity,
          unitPrice: current.unitPrice,
          totalAmount: current.totalAmount,
          customerName: clampStr(current.customerName, 100),
          date: today,
          recordedByUid: reviewer.uid,
          recordedByName: clampStr(reviewer.displayName, 100) || 'Staff',
          ...(reviewer.email ? { recordedByEmail: clampStr(reviewer.email, 160) } : {}),
          recordedByRole: actorRole,
          commissionEligible,
          createdAt: serverTimestamp(),
        });

        if (nextStock <= productSnapData.lowStockThreshold && productSnapData.category !== 'cafe') {
          const lowNotifId = makeId('not');
          tx.set(doc(db, 'notifications', lowNotifId), {
            id: lowNotifId,
            type: 'low_stock',
            title: `Low Stock: ${productSnapData.name}`,
            message: clampStr(`${productSnapData.name} dropped to ${nextStock} remaining after client order.`, 300),
            amount: 0,
            actorUid: reviewer.uid,
            actorName: clampStr(reviewer.displayName, 100) || 'Staff',
            actorRole,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        }
      }

      tx.update(orderRef, orderPatch);
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clientOrders/${order.id}`);
  }
}

/**
 * Retroactively activates membership days for a renewal order that was previously
 * marked approved before new-user member creation was fixed.
 */
export async function activateApprovedRenewalOrder(
  order: ClientOrder,
  reviewer: UserProfile
): Promise<ApproveOrderResult> {
  const actorRole: ActorRole =
    reviewer.role === 'trainer' || reviewer.role === 'reception_staff'
      ? reviewer.role
      : 'admin';
  const commissionEligible = actorRole === 'trainer';
  const today = todayISO();
  const months = await resolvePlanMonths(order);

  let existingMemberId: string | undefined;
  try {
    const existingQ = query(
      collection(db, 'members'),
      where('userId', '==', order.userId),
      limit(1)
    );
    const existingSnap = await getDocs(existingQ);
    if (!existingSnap.empty) {
      existingMemberId = existingSnap.docs[0].id;
    }
  } catch {
    // ignore lookup failure and create new member
  }

  let result: ApproveOrderResult = {};
  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'clientOrders', order.id);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order no longer exists.');
      const current = orderSnap.data() as ClientOrder;
      if (current.orderType !== 'renewal' || current.status !== 'approved' || current.memberId) {
        throw new Error('This order is already linked or not eligible.');
      }

      const planLabel = clampStr(current.planName || current.itemName, 80) || 'Membership Plan';

      if (existingMemberId) {
        const memSnap = await tx.get(doc(db, 'members', existingMemberId));
        if (memSnap.exists()) {
          const existingMem = memSnap.data() as Member;
          tx.update(orderRef, {
            memberId: existingMemberId,
            updatedAt: serverTimestamp(),
          });
          result = {
            memberId: existingMemberId,
            expiryDate: existingMem.expiryDate,
            createdMember: false,
            daysLeft: Math.max(0, daysRemaining(existingMem.expiryDate)),
          };
          return;
        }
      }

      const startDate =
        current.date && /^\d{4}-\d{2}-\d{2}$/.test(current.date) && addMonthsISO(current.date, months) >= today
          ? current.date
          : today;
      const expiryDate = addMonthsISO(startDate, months);
      const newMemberId = makeId('mem');

      const newMemberDoc: Member = {
        id: newMemberId,
        fullName: clampStr(current.customerName, 100) || 'Member',
        phone: safeMemberPhone(current.customerPhone),
        userId: current.userId,
        planName: planLabel,
        planMonths: months,
        admissionDate: startDate,
        expiryDate,
        totalFee: current.totalAmount,
        paidAmount: current.totalAmount,
        dueAmount: 0,
        status: computeMemberStatus(expiryDate),
        enrolledByUid: reviewer.uid,
        enrolledByName: clampStr(reviewer.displayName, 100) || 'Staff',
        ...(reviewer.email ? { enrolledByEmail: clampStr(reviewer.email, 160) } : {}),
        enrolledByRole: actorRole,
        commissionEligible,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(doc(db, 'members', newMemberId), newMemberDoc);

      if (current.totalAmount > 0) {
        const paymentId = makeId('pay');
        tx.set(doc(db, 'payments', paymentId), {
          id: paymentId,
          memberId: newMemberId,
          memberName: newMemberDoc.fullName,
          memberUserId: current.userId,
          type: 'admission' as PaymentType,
          amount: current.totalAmount,
          method: current.paymentMethod,
          date: startDate,
          recordedByUid: reviewer.uid,
          recordedByName: clampStr(reviewer.displayName, 100) || 'Staff',
          ...(reviewer.email ? { recordedByEmail: clampStr(reviewer.email, 160) } : {}),
          recordedByRole: actorRole,
          commissionEligible,
          createdAt: serverTimestamp(),
        });
      }

      tx.update(orderRef, {
        memberId: newMemberId,
        enrolledByUid: reviewer.uid,
        enrolledByRole: actorRole,
        updatedAt: serverTimestamp(),
      });

      result = {
        memberId: newMemberId,
        expiryDate,
        createdMember: true,
        daysLeft: Math.max(0, daysRemaining(expiryDate)),
      };
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clientOrders/${order.id}`);
  }
}

export async function rejectClientOrder(order: ClientOrder, reviewer: UserProfile, note?: string) {
  const actorRole: ActorRole =
    reviewer.role === 'trainer' || reviewer.role === 'reception_staff'
      ? reviewer.role
      : 'admin';
  try {
    await updateDoc(doc(db, 'clientOrders', order.id), {
      status: 'rejected',
      ...(note?.trim() ? { reviewNote: clampStr(note, 200) } : {}),
      reviewedByUid: reviewer.uid,
      reviewedByName: clampStr(reviewer.displayName, 100),
      reviewedByRole: actorRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clientOrders/${order.id}`);
  }
}

export async function startWorkoutLog(params: {
  userId: string;
  exerciseId: string;
  exerciseName: string;
  muscle: string;
  track: string;
  setsReps: string;
  retentionMode: WorkoutRetentionMode;
}): Promise<string> {
  const id = makeId('wlog');
  const date = todayISO();
  const wk = weekStartISO(date);
  const expiresAt =
    params.retentionMode === 'monthly' ? addDaysISO(date, 30) : addDaysISO(wk, 13);

  const docData: WorkoutLog = {
    id,
    userId: params.userId,
    exerciseId: clampStr(params.exerciseId, 64),
    exerciseName: clampStr(params.exerciseName, 120),
    muscle: clampStr(params.muscle, 40),
    track: clampStr(params.track, 40),
    setsReps: clampStr(params.setsReps, 60),
    date,
    weekStart: wk,
    startedAtMs: Date.now(),
    status: 'in_progress',
    retentionMode: params.retentionMode,
    expiresAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'workoutLogs', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workoutLogs/${id}`);
  }
}

export async function completeWorkoutLog(log: WorkoutLog) {
  const nowMs = Date.now();
  const durationSec = Math.max(1, Math.min(86400, Math.round((nowMs - log.startedAtMs) / 1000)));
  try {
    await updateDoc(doc(db, 'workoutLogs', log.id), {
      status: 'completed',
      completedAtMs: nowMs,
      durationSec,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workoutLogs/${log.id}`);
  }
}

export async function applyWorkoutRetention(logs: WorkoutLog[], mode: WorkoutRetentionMode) {
  if (logs.length === 0) return;
  const batch = writeBatch(db);
  logs.slice(0, 400).forEach((l) => {
    const expiresAt =
      mode === 'monthly' ? addDaysISO(l.date, 30) : addDaysISO(l.weekStart, 13);
    batch.update(doc(db, 'workoutLogs', l.id), {
      retentionMode: mode,
      expiresAt,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'workoutLogs');
  }
}

export async function cleanupExpiredWorkoutLogs(logs: WorkoutLog[]): Promise<number> {
  const today = todayISO();
  const expired = logs.filter((l) => l.expiresAt < today);
  if (expired.length === 0) return 0;
  const batch = writeBatch(db);
  expired.slice(0, 400).forEach((l) => {
    batch.delete(doc(db, 'workoutLogs', l.id));
  });
  try {
    await batch.commit();
    return expired.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'workoutLogs');
  }
}

export async function seedDemoData(admin: UserProfile) {
  const today = todayISO();
  const monthKey = currentMonthKey();
  const batch = writeBatch(db);

  // 1. Ensure AppSettings
  batch.set(doc(db, 'appSettings', 'features'), {
    gymName: 'Manoj Fitness',
    cafeEnabled: false,
    trainingGuideEnabled: true,
    defaultTrainerCommissionPct: 10,
    updatedBy: admin.uid,
    updatedAt: serverTimestamp(),
  });

  // 2. Demo Trainers (2) and Reception Staff (1)
  const demoStaff: UserProfile[] = [
    {
      uid: 'trainer_aarav',
      displayName: 'Aarav Gurung',
      email: 'aarav.trainer@manojfitness.np',
      phone: '+977-9841200101',
      role: 'trainer',
      baseSalary: 18000,
      commissionRatePct: 12,
      xpPoints: 0,
      isActive: true,
    },
    {
      uid: 'trainer_bikash',
      displayName: 'Bikash Thapa',
      email: 'bikash.trainer@manojfitness.np',
      phone: '+977-9841200102',
      role: 'trainer',
      baseSalary: 18000,
      commissionRatePct: 10,
      xpPoints: 0,
      isActive: true,
    },
    {
      uid: 'staff_sita',
      displayName: 'Sita Sharma',
      email: 'sita.reception@manojfitness.np',
      phone: '+977-9841200103',
      role: 'reception_staff',
      baseSalary: 20000,
      commissionRatePct: 0,
      xpPoints: 0,
      isActive: true,
    },
  ];

  for (const s of demoStaff) {
    batch.set(doc(db, 'users', s.uid), {
      ...s,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'staffDirectory', s.uid), {
      uid: s.uid,
      displayName: s.displayName,
      role: s.role,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Demo Products (Supplements, Gear & 1 V2 Cafe item)
  const demoProducts: Omit<Product, 'updatedAt'>[] = [
    { id: 'prd_whey_2kg', name: 'Optimum Whey Isolate 2kg', category: 'supplement', sku: 'SUP-WHY-01', unitPrice: 9500, costPrice: 7400, stockQty: 14, lowStockThreshold: 4, imageKey: 'whey' },
    { id: 'prd_creatine_300', name: 'Micronized Creatine 300g', category: 'supplement', sku: 'SUP-CRE-02', unitPrice: 3200, costPrice: 2300, stockQty: 3, lowStockThreshold: 5, imageKey: 'whey' },
    { id: 'prd_belt_leather', name: 'Pro Leather Lifting Belt', category: 'gear', sku: 'GER-BLT-01', unitPrice: 3800, costPrice: 2600, stockQty: 9, lowStockThreshold: 3, imageKey: 'belt' },
    { id: 'prd_gloves_tac', name: 'Padded Lifting Gloves', category: 'gear', sku: 'GER-GLV-02', unitPrice: 1450, costPrice: 900, stockQty: 18, lowStockThreshold: 5, imageKey: 'belt' },
    { id: 'prd_wraps_pro', name: 'Heavy Wrist Wraps Pair', category: 'gear', sku: 'GER-WRP-03', unitPrice: 1100, costPrice: 650, stockQty: 2, lowStockThreshold: 4, imageKey: 'belt' },
    { id: 'prd_cafe_espresso', name: 'Double Espresso Black', category: 'cafe', sku: 'CAF-ESP-01', unitPrice: 220, costPrice: 75, stockQty: 40, lowStockThreshold: 10 },
  ];

  for (const p of demoProducts) {
    batch.set(doc(db, 'products', p.id), { ...p, updatedAt: serverTimestamp() });
  }

  // 3b. Default Membership Plans
  for (const plan of DEFAULT_MEMBERSHIP_PLANS) {
    batch.set(doc(db, 'membershipPlans', plan.id), {
      ...plan,
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Demo Members + Payments (showing Trainer vs Reception attribution & Dues)
  const demoMembers: Array<{
    id: string;
    fullName: string;
    phone: string;
    planName: string;
    planMonths: number;
    admissionDate: string;
    totalFee: number;
    paidAmount: number;
    actor: UserProfile;
    method: PaymentMethod;
  }> = [
    { id: 'mem_rohan', fullName: 'Rohan Maharjan', phone: '9851123401', planName: 'Student — 3 Months', planMonths: 3, admissionDate: today, totalFee: 2500, paidAmount: 2000, actor: demoStaff[0], method: 'qr' },
    { id: 'mem_anisha', fullName: 'Anisha Karki', phone: '9849223402', planName: 'Members & Workers — Annual (12 Months)', planMonths: 12, admissionDate: today, totalFee: 8000, paidAmount: 8000, actor: demoStaff[2], method: 'bank' },
    { id: 'mem_prakash', fullName: 'Prakash Adhikari', phone: '9803323403', planName: 'Student — 1 Month', planMonths: 1, admissionDate: today, totalFee: 1200, paidAmount: 1200, actor: demoStaff[1], method: 'cash' },
    { id: 'mem_kabita', fullName: 'Kabita Tamang', phone: '9818423404', planName: 'Members & Workers — 6 Months', planMonths: 6, admissionDate: today, totalFee: 5000, paidAmount: 3500, actor: demoStaff[2], method: 'qr' },
    { id: 'mem_sanjay', fullName: 'Sanjay Shrestha', phone: '9841523405', planName: 'Student — 6 Months', planMonths: 6, admissionDate: today, totalFee: 4000, paidAmount: 4000, actor: demoStaff[0], method: 'cash' },
  ];

  demoMembers.forEach((m, idx) => {
    const expiryDate = addMonthsISO(m.admissionDate, m.planMonths);
    const dueAmount = m.totalFee - m.paidAmount;
    const actorRole = m.actor.role as ActorRole;
    const commissionEligible = actorRole === 'trainer';

    batch.set(doc(db, 'members', m.id), {
      id: m.id,
      fullName: m.fullName,
      phone: m.phone,
      planName: m.planName,
      planMonths: m.planMonths,
      admissionDate: m.admissionDate,
      expiryDate,
      totalFee: m.totalFee,
      paidAmount: m.paidAmount,
      dueAmount,
      status: computeMemberStatus(expiryDate),
      enrolledByUid: m.actor.uid,
      enrolledByName: m.actor.displayName,
      enrolledByEmail: m.actor.email,
      enrolledByRole: actorRole,
      commissionEligible,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'payments', `pay_demo_${idx + 1}`), {
      id: `pay_demo_${idx + 1}`,
      memberId: m.id,
      memberName: m.fullName,
      type: 'admission',
      amount: m.paidAmount,
      method: m.method,
      date: m.admissionDate,
      recordedByUid: m.actor.uid,
      recordedByName: m.actor.displayName,
      recordedByEmail: m.actor.email,
      recordedByRole: actorRole,
      commissionEligible,
      createdAt: serverTimestamp(),
    });
  });

  // 5. Demo Store Sales
  const demoSales = [
    { id: 'sal_demo_1', productId: 'prd_whey_2kg', itemName: 'Optimum Whey Isolate 2kg', category: 'supplement', quantity: 1, unitPrice: 9500, totalAmount: 9500, customerName: 'Rohan Maharjan', actor: demoStaff[0] },
    { id: 'sal_demo_2', productId: 'prd_belt_leather', itemName: 'Pro Leather Lifting Belt', category: 'gear', quantity: 1, unitPrice: 3800, totalAmount: 3800, customerName: 'Sanjay Shrestha', actor: demoStaff[2] },
    { id: 'sal_demo_3', productId: 'prd_creatine_300', itemName: 'Micronized Creatine 300g', category: 'supplement', quantity: 2, unitPrice: 3200, totalAmount: 6400, customerName: 'Prakash Adhikari', actor: demoStaff[1] },
  ];

  for (const s of demoSales) {
    const actorRole = s.actor.role as ActorRole;
    batch.set(doc(db, 'sales', s.id), {
      id: s.id,
      productId: s.productId,
      itemName: s.itemName,
      category: s.category,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
      totalAmount: s.totalAmount,
      customerName: s.customerName,
      date: today,
      recordedByUid: s.actor.uid,
      recordedByName: s.actor.displayName,
      recordedByEmail: s.actor.email,
      recordedByRole: actorRole,
      commissionEligible: actorRole === 'trainer',
      createdAt: serverTimestamp(),
    });
  }

  // 6. Demo PT Sessions
  const demoPT = [
    { id: 'pt_demo_1', memberId: 'mem_rohan', memberName: 'Rohan Maharjan', trainer: demoStaff[0], focusArea: 'Core & Chest Heavy', chargeAmount: 2500, trainerPayout: 1500, notes: 'Bench press + cable woodchoppers' },
    { id: 'pt_demo_2', memberId: 'mem_kabita', memberName: 'Kabita Tamang', trainer: demoStaff[1], focusArea: 'Glutes & Core Conditioning', chargeAmount: 2200, trainerPayout: 1300, notes: 'Hip thrust + hanging leg raises' },
    { id: 'pt_demo_3', memberId: 'mem_sanjay', memberName: 'Sanjay Shrestha', trainer: demoStaff[0], focusArea: 'Back & Lats Hypertrophy', chargeAmount: 2500, trainerPayout: 1500, notes: 'Weighted pull-ups & deadlift' },
  ];

  for (const pt of demoPT) {
    batch.set(doc(db, 'ptSessions', pt.id), {
      id: pt.id,
      memberId: pt.memberId,
      memberName: pt.memberName,
      trainerUid: pt.trainer.uid,
      trainerName: pt.trainer.displayName,
      trainerEmail: pt.trainer.email,
      sessionDate: today,
      focusArea: pt.focusArea,
      chargeAmount: pt.chargeAmount,
      trainerPayout: pt.trainerPayout,
      netMargin: pt.chargeAmount - pt.trainerPayout,
      notes: pt.notes,
      recordedByUid: pt.trainer.uid,
      recordedByRole: 'trainer',
      createdAt: serverTimestamp(),
    });
  }

  // 7. Demo Payroll Entries
  batch.set(doc(db, 'payroll', 'pr_demo_1'), {
    id: 'pr_demo_1',
    staffUid: 'trainer_aarav',
    staffName: 'Aarav Gurung',
    staffEmail: 'aarav.trainer@manojfitness.np',
    staffRole: 'trainer',
    monthKey,
    baseSalary: 18000,
    bonus: 1000,
    commissionBonus: 1860,
    deductions: 0,
    netPaid: 20860,
    status: 'pending',
    notes: 'Includes member enrollment & store commission',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'payroll', 'pr_demo_2'), {
    id: 'pr_demo_2',
    staffUid: 'staff_sita',
    staffName: 'Sita Sharma',
    staffEmail: 'sita.reception@manojfitness.np',
    staffRole: 'reception_staff',
    monthKey,
    baseSalary: 20000,
    bonus: 1500,
    commissionBonus: 0,
    deductions: 0,
    netPaid: 21500,
    status: 'paid',
    paidDate: today,
    notes: 'Monthly salary + attendance bonus',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 8. Demo Admin Notifications
  batch.set(doc(db, 'notifications', 'not_demo_1'), {
    id: 'not_demo_1',
    type: 'admission',
    title: 'New Admission: Rohan Maharjan',
    message: 'Aarav Gurung (Trainer) enrolled Rohan Maharjan · Paid Rs. 6,000 · Due Rs. 2,500',
    amount: 6000,
    actorUid: 'trainer_aarav',
    actorName: 'Aarav Gurung',
    actorRole: 'trainer',
    isRead: false,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', 'not_demo_2'), {
    id: 'not_demo_2',
    type: 'low_stock',
    title: 'Low Stock Alert: Micronized Creatine 300g',
    message: 'Only 3 unit(s) remaining for Micronized Creatine 300g (SKU: SUP-CRE-02).',
    amount: 0,
    actorUid: 'staff_sita',
    actorName: 'Sita Sharma',
    actorRole: 'reception_staff',
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDemoData');
  }
}
