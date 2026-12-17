// Phase 0 Security Rules Verification Reference (Dirty Dozen Adversarial Suite)
// Designed for @firebase/rules-unit-testing against firestore.rules

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated read on /members/m1', path: 'members/m1', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Client self-escalation to admin role on /users/u2', path: 'users/u2', op: 'create', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: 'Client blanket list on /members without userId filter', path: 'members', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email spoofing bootstrapped admin', path: 'appSettings/features', op: 'update', emailVerified: false, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow ghost field secretDiscount on /products/p1', path: 'products/p1', op: 'create', payload: { secretDiscount: 99 }, expected: 'PERMISSION_DENIED' },
  { name: 'ID poisoning with invalid characters on /members/bad$id', path: 'members/bad$id', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Attribution spoofing by reception_staff on /payments/pay1', path: 'payments/pay1', op: 'create', payload: { recordedByUid: 'otherTrainerUid' }, expected: 'PERMISSION_DENIED' },
  { name: 'Commission spoofing by reception_staff on /sales/s1', path: 'sales/s1', op: 'create', payload: { commissionEligible: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Client modifying product stockQty on /products/p1', path: 'products/p1', op: 'update', payload: { stockQty: 0 }, expected: 'PERMISSION_DENIED' },
  { name: 'Trainer mutating payroll payout on /payroll/pr1', path: 'payroll/pr1', op: 'update', payload: { netPaid: 999999 }, expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin toggling V2 feature flags on /appSettings/features', path: 'appSettings/features', op: 'update', payload: { cafeEnabled: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp not matching request.time', path: 'payments/pay2', op: 'create', payload: { createdAt: '1999-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
] as const;
