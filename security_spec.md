# Security Specification — Manoj Fitness (Phase 0)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every Firestore path is denied unless explicitly matched and verified.
2. **Role Integrity & Anti-Escalation**: Users cannot self-assign `admin`, `trainer`, or `reception_staff` roles on registration. Only the bootstrapped owner email (`dollareyprofessor6@gmail.com`, verified) or an existing Admin can assign operational roles.
3. **PII Isolation**: User profile documents (`/users/{uid}`) containing emails and phone numbers are readable only by the document owner or Admin. Member documents (`/members/{memberId}`) are readable only by Admin, verified Trainers/Reception Staff, or the specific linked Client (`resource.data.userId == request.auth.uid`).
4. **Staff & Trainer Attribution Integrity**: Every admission, payment, sale, PT log, and notification written by a Trainer or Reception Staff member must enforce `recordedByUid == request.auth.uid` (or `actorUid == request.auth.uid`) and match their verified role (`commissionEligible == true` only for `trainer`/`admin`, `false` for `reception_staff`).
5. **Immutable Financial Logs**: `payments`, `sales`, `ptSessions`, and `notifications` cannot be arbitrarily tampered with or deleted by non-Admins. Once a `payroll` record reaches `status == 'paid'`, non-Admins cannot alter it (Terminal State Locking).
6. **Temporal Integrity & Path Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds, and timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time`.

## 2. Dirty Dozen Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read**: `get(/members/m1)` with `auth == null` -> DENIED.
2. **Self-Role Escalation**: Client creates `/users/u2` with `role: "admin"` -> DENIED.
3. **Client PII Scrape**: Client `u2` runs `list(/members)` without `userId == u2` filter -> DENIED.
4. **Unverified Email Spoof**: Request with `email: "dollareyprofessor6@gmail.com"` and `email_verified: false` -> DENIED.
5. **Shadow Ghost Field**: Staff creates `/products/p1` with extra undeclared field `secretDiscount: 99` -> DENIED by `keys().hasOnly(...)`.
6. **ID Poisoning**: Creating `/members/bad$id/../../../x` or 200-char ID -> DENIED by `isValidId()`.
7. **Attribution Spoofing**: Reception Staff logs `/payments/pay1` claiming `recordedByUid: "otherTrainerUid"` -> DENIED.
8. **Commission Spoofing**: Reception Staff logs `/sales/s1` with `commissionEligible: true` -> DENIED.
9. **Client Modifying Store Stock**: Client tries `update(/products/p1, { stockQty: 0 })` -> DENIED.
10. **Staff Mutating Paid Payroll**: Staff/Trainer tries `update(/payroll/pr1, { netPaid: 999999 })` -> DENIED.
11. **Non-Admin Toggling V2 Flags**: Trainer tries `update(/appSettings/features, { cafeEnabled: true })` -> DENIED.
12. **Timestamp Forgery**: Staff creates `/payments/pay2` with backdated `createdAt` not equal to `request.time` -> DENIED.
