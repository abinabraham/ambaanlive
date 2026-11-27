# Ambaan Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Single-User Lock**: Every read and write in the database requires `request.auth != null`, `request.auth.token.email == 'abinabrahamcs@gmail.com'`, and `request.auth.token.email_verified == true`.
2. **Owner Isolation**: Every document path under `/users/{userId}` requires `request.auth.uid == userId`, and every document's `ownerId` field must equal `request.auth.uid` (and remain immutable on update).
3. **Parent & Relational Existence (Master Gate)**:
   - Every subcollection record requires `/users/{userId}` to exist.
   - Every `Transaction`, `Debt`, and `DebtRepayment` requires its referenced `accountId` to exist under `/users/{userId}/accounts/{accountId}`.
   - Every `Transfer` requires distinct `fromAccountId != toAccountId`, both existing under `/users/{userId}/accounts/`.
   - Every `DebtRepayment` must atomically correspond to an existing `Debt` (`existsAfter`) and a ledger `Transaction` (`existsAfter`).
4. **Integer Minor Units**: All monetary amounts (`amountMinor`, `openingBalanceMinor`, `originalAmountMinor`, `outstandingAmountMinor`) must be `int` values (never floats), with positive amounts (`> 0`) for transactions, debts, repayments, and transfers.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `createdAt` is immutable after creation.
6. **Terminal State Locking**:
   - Once a `Debt` has `status == 'paid'`, its financial fields cannot be mutated.
   - Once a `Transaction` has `isReversed == true`, it cannot be modified further.
   - `DebtRepayment`, `Transfer`, and `AlertLog` records are immutable append-only audit logs (`update` and `delete` denied).
7. **Strict Schema & Volumetric Limits**: Every write checks `keys().hasAll(...)` and `keys().hasOnly(...)`, enforces explicit `.size()` bounds on every string, and validates path IDs via `isValidId()`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Context | Expected Result |
|---|--------------|-------------|-------------------------------|-----------------|
| 1 | **Unauthorized Email Access** | `/users/{uid}/accounts/acc1` | Valid Google auth with `email: "attacker@gmail.com"`, `email_verified: true` | `PERMISSION_DENIED` |
| 2 | **Email Spoofing (Unverified)** | `/users/{uid}/accounts/acc1` | Auth with `email: "abinabrahamcs@gmail.com"`, `email_verified: false` | `PERMISSION_DENIED` |
| 3 | **Cross-UID Ownership Spoof** | `/users/otherUid/accounts/acc1` | Auth as `abinabrahamcs@gmail.com` (`uid: "owner1"`) writing under `users/otherUid` or setting `ownerId: "otherUid"` | `PERMISSION_DENIED` |
| 4 | **Shadow Field Injection** | `/users/{uid}/accounts/acc1` | Valid account payload + ghost field `{ "isAdmin": true }` | `PERMISSION_DENIED` |
| 5 | **Floating-Point Money Poisoning** | `/users/{uid}/transactions/tx1` | Valid transaction with `amountMinor: 150.55` (float instead of int) | `PERMISSION_DENIED` |
| 6 | **Negative / Zero Amount Fraud** | `/users/{uid}/debts/debt1` | Valid debt with `originalAmountMinor: -5000` or `outstandingAmountMinor > originalAmountMinor` | `PERMISSION_DENIED` |
| 7 | **ID Poisoning (1.5KB Junk ID)** | `/users/{uid}/notes/{200-char-junk-id}` | Document ID exceeding 128 chars or containing invalid symbols (`../$%`) | `PERMISSION_DENIED` |
| 8 | **Orphaned Transaction Write** | `/users/{uid}/transactions/tx1` | Valid transaction referencing non-existent `accountId: "ghost_acc"` | `PERMISSION_DENIED` |
| 9 | **Self-Transfer Loop** | `/users/{uid}/transfers/tr1` | Transfer with `fromAccountId == toAccountId` | `PERMISSION_DENIED` |
| 10 | **Client Timestamp Forgery** | `/users/{uid}/notes/note1` | Note creation with backdated `createdAt` instead of `request.time` | `PERMISSION_DENIED` |
| 11 | **Terminal State Bypass (Paid Debt)** | `/users/{uid}/debts/debt1` | Updating `outstandingAmountMinor` or `status` on a debt whose existing `status == 'paid'` | `PERMISSION_DENIED` |
| 12 | **Audit Log Tampering** | `/users/{uid}/alert_logs/log1` | Attempting `update` or `delete` on an immutable `alert_logs` or `debt_repayments` record | `PERMISSION_DENIED` |
