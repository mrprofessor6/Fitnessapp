# Manoj Fitness Version 2 — Master Architecture & Sprint Documentation

This document records the approved Version 2 architecture, hardware requirements, offline sync strategy, multi-tenant branding system, and sprint-by-sprint roadmap so every phase can be executed cleanly and handed off to gym owners commercially.

---

## Sprint Status Overview

| Sprint | Scope | Status |
| :--- | :--- | :--- |
| **Sprint 1** | Expanded Exercise Library (12 body parts, 4 tracks, 5 modalities, extra Core exercises, Show More after 6, click-to-expand Step-by-Step Guide, search) | **In Progress / Built** |
| **Sprint 2** | Multi-Vendor Biometric Attendance (**ZKTeco, Hikvision, Sintech & generic**), PC-less router push + optional LAN bridge, offline flash/queue recovery, global & per-member Calendar vs. Attendance-Only (`1 visit = 1 day`) | Planned |
| **Sprint 3** | White-Label 4-Color Brand Kit (Primary, Secondary, Support 1, Support 2), Gym Name & Logo URL, gradients, **Light / Dark / Custom Theme Mode** | Planned |
| **Sprint 4** | Super Admin Fleet Console (isolated Firebase project + Vercel custom domain per gym owner), license tracking, deployment manifest generator, 1-hour gym onboarding playbook | Planned |
| **Sprint 5** | Smartwatches, Wearables & Smart Gym Gadgets (manual/CSV + Web Bluetooth HR/scale + Strava/Fitbit/Health Connect adapters + privacy consent) | Planned |

---

## Sprint 1: Complete Exercise Library & Step-by-Step Guide

- **4 Training Tracks**: `Core & Stability`, `Full Body Heavy`, `Home`, `Cardio` (plus `All Tracks` view to inspect every exercise per body part).
- **12 Body Parts**: `Core`, `Chest`, `Triceps`, `Biceps`, `Back`, `Shoulders`, `Legs`, `Calf`, `Glutes`, `Abs`, `Lats`, `Traps`.
- **5 Modalities / Tags**: `Gym`, `Home`, `Calisthenics`, `Core`, `Cardio`.
- **Pagination & Ranking**: Exercises are ranked best/most proven compound movements first. The first **6** render immediately; clicking **Show More** reveals the next 6 (or all remaining) with a **Show Less** collapse toggle.
- **Step-by-Step Instructions**: Clicking any exercise expands an inline detail panel directly beneath showing numbered execution steps, breathing cue, common mistake to avoid, difficulty level, target anatomy, and modality.
- **V2 Tracker Integration**: When Admin enables the **Daily Workout Tracker (V2)** toggle, **Start** / **Complete Exercise** buttons run independently inside each card without accidentally collapsing the instructions.

---

## Sprint 2: Multi-Vendor Fingerprint Attendance & Smart Day Counting

### 1. Direct to Firebase (NOT Google Drive) for Live Sync
- **Recommended live path**: `Biometric Terminal / Bridge → Lightweight Cloud Ingestion Endpoint → Direct Atomic Firestore Write`.
- **Why not Google Drive for live sync**: Drive is built for file storage, not transactional attendance databases—it introduces rate limits, duplicate/conflict risks, slow delays, and fragile OAuth expiry.
- **Optional Google Drive role**: Use Drive/Cloud Storage **strictly for scheduled archive backups** (monthly CSV/PDF snapshots for owner records).

### 2. PC-Less Direct-to-Router vs. Optional Local Bridge

| Vendor / Model | Protocol (No PC Needed) | Setup Checklist | Offline Outage Handling |
| :--- | :--- | :--- | :--- |
| **ZKTeco** (F22, K40 Pro, MB360, SpeedFace) | **ADMS / Cloud Server Push** (`/iclock/cdata`) | Ethernet to router → Set DHCP/IP + DNS (`8.8.8.8`) → Enable ADMS/Cloud Server → Enter cloud ingestion domain & port → Register Serial Number in Admin panel | Internal flash memory buffers 50k–100k+ logs; auto-replays backlog when internet returns |
| **Hikvision** (DS-K1T / ISUP-enabled DS-K1A8503) | **ISUP v5.0 (EHome)** | Ethernet to router → Network > Advanced > Platform Access → Enable ISUP v5.0 → Enter cloud domain, port, Device ID, encryption key | Internal storage buffers punches offline; auto-syncs chronologically upon reconnect |
| **Sintech / eSSL / OEM** | **ADMS Push** or **HTTP Webhook** | Configure Cloud Server / ADMS URL or point generic webhook key | Built-in memory auto-uploads missed scans on reconnect |
| **Legacy LAN-Only Terminals** | **Optional Local PC Bridge** or **USB/CSV Import** | Windows PC / mini-PC / Raspberry Pi on same LAN runs Node.js bridge listening to ISAPI/SDK | Bridge stores unsent scans in local SQLite queue and retries with exponential backoff; USB/CSV upload deduplicates safely |

- **Power Cut Resilience**: Use a small DC mini-UPS powering both the router and fingerprint terminal (or battery-backed `-B` hardware variants).
- **Cloud Backend Note**: Server-side Firestore writes from external hardware require an **owner-owned Firebase project** with a lightweight HTTPS ingestion endpoint (Cloud Function or Node/Express webhook using Firebase Admin SDK) validating device Serial Number and HMAC/API key.

### 3. Dual Membership Day-Counting Rules
- **Gym-Wide Default (`appSettings.defaultCountingMode`)**:
  - `calendar` (default): Counts every calendar day regardless of absences.
  - `attendance`: Only deducts days when the member actually scans in.
- **Per-Member Override (`members.countingMode`)**:
  - `'inherit' | 'calendar' | 'attendance'` — lets Admin reward loyal members with Attendance-Only counting even if the gym runs Calendar Mode.
- **Idempotent Deduction Rule**: **1 unique visit date = 1 plan day deducted**. Multiple scans on the same calendar date update `lastScanAt` and `scanCountToday` on `attendanceLogs/{memberId_YYYY-MM-DD}` without double-deducting. Delayed offline scans use the terminal's *original scan timestamp*.

### 4. Planned Collections (Sprint 2)
- `deviceRegistry/{deviceId}`: vendor, protocol, serialNo, localIp, lastHeartbeatAt, lastSyncedAt, status, webhookKeyHash.
- `attendanceEvents/{eventHash}`: immutable dedup log preventing replayed offline scans from double-counting.
- `attendanceLogs/{memberId_YYYY-MM-DD}`: daily member summary (`firstScanAt`, `lastScanAt`, `scanCountToday`, `source`, `offlineSynced`, `countedAsVisit`).
- `members/{memberId}` additions: `biometricEmployeeNo`, `countingMode`, `visitDaysTotal`, `visitDaysUsed`, `lastAttendanceDate`.

---

## Sprint 3: White-Label 4-Color Brand Kit & Custom Theme Mode

- **Brand Tokens (CSS Custom Properties)**:
  - `--brand-primary`: Primary CTAs, active tabs/nav, rings.
  - `--brand-secondary`: Secondary buttons, hover transitions, subtle gradients.
  - `--brand-support-1`: Analytics highlights and comparison series.
  - `--brand-support-2`: Warm/contrast highlight accents.
- **3 Theme Modes**: `Light`, `Dark`, and **`Custom`** (derived from Admin's `customBgColor` / `customSurfaceColor` with contrast guardrails warning if text/background contrast drops below 4.5:1).
- **Identity Fields in `appSettings/features`**: `gymName`, `logoUrl` (HTTPS), `brandPrimary`, `brandSecondary`, `brandSupport1`, `brandSupport2`, `customBgColor`, `customSurfaceColor`, `useBrandGradients`, `defaultThemeMode`.

---

## Sprint 4: Super Admin Multi-Gym Control Plane

- **Confirmed Isolation Model**: **Separate Firebase project + Firestore database + Vercel deployment/custom domain per gym owner** (zero cross-tenant data leakage, clean per-gym quotas, simple resale/offboarding).
- **Super Admin Registry (`tenants/{tenantId}`)**: `gymName`, `ownerName`, `ownerEmail`, `customDomain`, `firebaseProjectId`, `firestoreDatabaseId`, `vercelProjectUrl`, `licenseStatus` (`trial | active | suspended`), `planTier`, `renewalDate`, `brandKit`, `enabledModules`, `supportedHardware`.
- **1-Hour New Gym Onboarding Playbook**:
  1. Create a fresh Firebase project & Firestore database for the gym owner.
  2. Deploy hardened `firestore.rules` and enable Google / Email-Password Auth.
  3. Deploy app to Vercel and attach the owner's custom domain (add domain to Firebase Authorized Domains).
  4. Apply the gym's 4-color Brand Kit, Gym Name, Logo URL, and Payment QR/Wallet IDs in Admin → Team & Pay.
  5. Point the gym's ZKTeco ADMS / Hikvision ISUP terminal (or optional LAN bridge) to the gym's ingestion endpoint and register the device Serial Number.

---

## Sprint 5: Smartwatches, Wearables & Smart Gym Gadgets

- **Privacy First**: Member opt-in `healthConnections/{uid}_{provider}` with toggle to share/unshare metrics with Trainers.
- **Phase A (Web-Native)**: Manual entry, CSV import, and Web Bluetooth readers for compatible heart-rate straps and smart body scales (where supported by browser).
- **Phase B (Cloud OAuth / Webhook)**: Modular adapters for Strava, Fitbit, and Google Health Connect companion sync, writing normalized daily summaries (`steps`, `avgHr`, `maxHr`, `calories`, `sleepMinutes`, `weightKg`, `bodyFatPct`) into `healthMetrics/{uid}_{date}`.
