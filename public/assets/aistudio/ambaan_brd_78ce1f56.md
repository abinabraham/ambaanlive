# AMBAAN -- Business Requirements Document (BRD)

**Version:** 1.0\
**Application:** Ambaan -- Personal Finance & Expense Tracker\
**Frontend:** React + Vite + Tailwind CSS\
**Backend:** Python FastAPI\
**Authentication:** Firebase Authentication\
**Database:** Firebase Cloud Firestore\
**Storage:** Firebase Storage (for future attachments)

------------------------------------------------------------------------

## 1. Project Overview

Ambaan is a personal financial management application that helps users
track income, expenses, money lent to others, money borrowed from
others, account balances, repayments, and personal financial notes in
one place.

The product should prioritize fast data entry, clear financial
visibility, and a premium, intuitive user experience.

### 1.1 Objectives

-   Provide a centralized view of personal finances.
-   Track receivables (money owed to the user) and payables (money the
    user owes).
-   Record borrowing dates and promised repayment dates.
-   Maintain multiple accounts and configurable opening balances.
-   Track income and expenses.
-   Record partial and full debt repayments.
-   Provide transaction history, notes, reminders, and reports.
-   Make common entries quick and easy, with minimal navigation.

### 1.2 Product Principles

1.  Fast entry before feature complexity.
2.  Clear distinction between income, expenses, lending, borrowing, and
    transfers.
3.  Accurate balances supported by a consistent transaction ledger.
4.  Personal financial data must be private and isolated per user.
5.  Responsive, accessible, premium-quality user experience.

------------------------------------------------------------------------

## 2. Users and Scope

The initial product is a personal finance web application. The first
release should support an authenticated user and a data model that can
be extended to family or multiple independent users later.

The application must work on desktop, tablet, and mobile browsers. A
native mobile application may be developed in a later phase.

------------------------------------------------------------------------

## 3. Functional Modules

### 3.1 Authentication and Profile

The application shall support:

-   User registration and login using Firebase Authentication.
-   Email/password authentication.
-   Forgot-password and password-reset flow.
-   Logout.
-   Authenticated profile retrieval and profile updates.
-   Secure access-token verification by the FastAPI backend.
-   User-specific authorization for every financial record.

The backend must derive the user identity from the verified Firebase ID
token. It must not trust a user ID supplied by the frontend as proof of
identity.

### 3.2 Dashboard

The dashboard is the primary screen after login. It should provide a
clear financial overview and fast access to common actions.

#### Financial summary

Display:

-   Total account balance.
-   Total receivables (money owed to the user).
-   Total payables (money the user owes).
-   Current-month income.
-   Current-month expenses.
-   Net financial position, with its calculation clearly defined.

#### Debt overview

Show separate sections for:

-   Money owed to me.
-   Money I owe others.

Each debt item should show:

-   Person or counterparty.
-   Original amount.
-   Outstanding amount.
-   Date money was lent or borrowed.
-   Promised repayment date.
-   Status.
-   Account involved.

Highlight overdue debts and upcoming repayment dates.

#### Recent activity

Show recent income, expenses, lending, borrowing, repayments, and
transfers, with links to the full transaction history.

#### Quick actions

Provide prominent actions for:

-   Add income.
-   Add expense.
-   Give money (create receivable).
-   Borrow money (create payable).
-   Record repayment.
-   Transfer between accounts.
-   Add note.

### 3.3 Debt Management

Debt management is a critical module. The system must distinguish
between receivables and payables.

#### A. Money given to others -- Receivable

Record money lent by the user to another person. Suggested fields:

-   Person name.
-   Original amount.
-   Currency.
-   Date lent.
-   Promised return date.
-   Source account.
-   Description or purpose.
-   Notes.
-   Status.

#### B. Money borrowed from others -- Payable

Record money received by the user from another person. Suggested fields:

-   Person name.
-   Original amount.
-   Currency.
-   Date borrowed.
-   Promised repayment date.
-   Destination account.
-   Description or purpose.
-   Notes.
-   Status.

#### Repayment functionality

The user must be able to:

-   Record a partial repayment.
-   Record multiple repayments against one debt.
-   Record a full settlement.
-   View repayment history.
-   Update the promised repayment date.
-   Add notes to a repayment.
-   View the remaining outstanding amount.

**Outstanding amount = Original amount − Total repayments**

Suggested statuses:

  -----------------------------------------------------------------------
  Status                              Rule
  ----------------------------------- -----------------------------------
  Active                              No repayment has been recorded and
                                      balance is outstanding

  Partially paid                      Some amount has been repaid but a
                                      balance remains

  Paid                                Outstanding amount is zero

  Overdue                             Outstanding amount remains after
                                      the promised repayment date
  -----------------------------------------------------------------------

The overdue condition should be derived from the due date and
outstanding balance, rather than permanently overwriting the underlying
payment status.

Every debt creation and repayment must update the relevant account
ledger consistently. For example, lending reduces the account balance,
borrowing increases it, receiving a repayment increases it, and repaying
a lender reduces it.

### 3.4 Income and Expense Management

Users must be able to create, view, edit, and delete income and expense
records.

#### Common fields

-   Transaction type.
-   Amount and currency.
-   Category.
-   Description.
-   Transaction date.
-   Account.
-   Payment method, where relevant.
-   Optional notes.
-   Creation and update timestamps.

#### Suggested expense categories

-   Food and groceries.
-   Shopping.
-   Transportation.
-   Fuel.
-   Utilities.
-   Rent.
-   Medical.
-   Education.
-   Entertainment.
-   Travel.
-   Family.
-   Personal.
-   Other.

#### Suggested income categories

-   Salary.
-   Freelance.
-   Business income.
-   Interest.
-   Refund.
-   Other income.

#### Transaction features

-   Search by description.
-   Filter by date range, category, account, and type.
-   Sort by date and amount.
-   Monthly and yearly summaries.
-   Recurring transactions as a planned enhancement.

### 3.5 Account Management

Users can create and manage multiple financial accounts, such as cash,
bank accounts, and wallets.

#### Account fields

-   Account name.
-   Account type (bank, cash, wallet, or other).
-   Currency.
-   Opening balance.
-   Opening date.
-   Optional description.
-   Active/inactive status.

Users must be able to configure the starting balance for each account.

#### Account balance calculation

For each account:

**Current balance = Opening balance + income − expenses − lending +
borrowing + repayments received − repayments made + transfers received −
transfers sent**

The exact ledger treatment must be consistent across all transaction
types. Transfers between a user's own accounts must not be counted as
income or expenses.

If multi-currency accounts are enabled, balances in different currencies
must not be added together without an explicit exchange-rate conversion
policy.

### 3.6 Transactions and Ledger

Provide a centralized transaction history containing financial
movements, including:

-   Income.
-   Expenses.
-   Lending.
-   Borrowing.
-   Repayments received.
-   Repayments made.
-   Account transfers.
-   Opening-balance entries and adjustments, where applicable.

The ledger should support filtering, search, sorting, detail views, and
links to related debt or account records.

Financial mutations should be auditable. Prefer reversal or adjustment
entries for posted financial records instead of silently changing
historical balances.

### 3.7 Notes and Reminders

Users can create personal notes for financial follow-ups and planning.

Features:

-   Create, edit, and delete notes.
-   Title and description.
-   Optional category.
-   Pin important notes.
-   Search notes.
-   Optional association with a debt, account, or transaction.
-   Reminder date as a planned or included feature, depending on release
    scope.

Examples include payment follow-ups, insurance due dates, monthly
planning, and personal reminders.

### 3.8 Reports and Analytics

Provide:

-   Monthly income summary.
-   Monthly expense summary.
-   Expense breakdown by category.
-   Account-wise balances.
-   Total receivables and payables.
-   Outstanding debt summary.
-   Repayment history.
-   Cash-flow analysis.
-   Monthly and yearly comparisons.

Suggested visualizations:

1.  Income versus expenses.
2.  Expense distribution by category.
3.  Monthly spending trend.
4.  Receivables versus payables.
5.  Account balance distribution.

Reports must respect the selected date range and currency.

### 3.9 Settings

Settings should include:

-   User profile.
-   Default currency.
-   Date and number formats.
-   Theme preference (light/dark).
-   Categories.
-   Account management.
-   Notification preferences, if notifications are introduced.
-   Data export and account-management options.

------------------------------------------------------------------------

## 4. Quick Entry and UX Requirements

Fast entry is a defining requirement for Ambaan. Common actions should
require as few steps as practical.

### Quick-entry flow

For a basic expense:

1.  Choose expense.
2.  Enter amount.
3.  Select category.
4.  Select account.
5.  Add an optional description.
6.  Save.

Use sensible defaults where safe:

-   Current date.
-   User's default currency.
-   Recently used account or category, visibly confirmed.
-   Optional fields collapsed by default.

### UX requirements

-   Numeric-friendly amount input.
-   Searchable category and account selectors.
-   Keyboard-friendly forms.
-   Clear validation and inline error messages.
-   One-step save for simple records.
-   Toast or inline save confirmation.
-   Easy editing and viewing of transaction details.
-   Responsive quick-add controls.
-   Accessible contrast, focus states, and labels.
-   Avoid unnecessary confirmation dialogs, while confirming destructive
    or financially significant actions.

**Target:** A simple expense should ideally be recordable in under five
seconds after the user is familiar with the application.

------------------------------------------------------------------------

## 5. UI/UX Direction

Ambaan should feel like a premium personal finance product rather than
traditional accounting software.

### Design principles

-   Minimal, elegant interface.
-   Strong typography and clear information hierarchy.
-   Card-based dashboard.
-   Consistent spacing and visual language.
-   Collapsible desktop sidebar.
-   Responsive mobile navigation.
-   Floating or prominent quick-add action.
-   Clear visual distinction between receivables and payables.
-   Overdue and upcoming debt indicators.
-   Light and dark themes.
-   Subtle transitions and feedback.

The supplied Ambaan logo should be the primary brand asset. Final
colors, typography, and brand tokens should be derived from the supplied
logo rather than assumed.

------------------------------------------------------------------------

## 6. Technical Architecture

### 6.1 Technology Stack

  Layer                     Technology
  ------------------------- ---------------------------
  Frontend                  React
  Build tool                Vite
  Styling                   Tailwind CSS
  Icons                     Lucide React
  Charts                    Recharts
  Backend                   Python FastAPI
  Authentication            Firebase Authentication
  Database                  Cloud Firestore
  File storage              Firebase Storage
  Backend Firebase access   Firebase Admin SDK
  API documentation         FastAPI OpenAPI / Swagger
  Hosting                   Cloud hosting

### 6.2 Architecture Responsibilities

**React frontend**

-   Render responsive screens.
-   Handle forms and client-side validation.
-   Authenticate users with Firebase Authentication.
-   Send Firebase ID tokens to FastAPI.
-   Display dashboard summaries and reports.
-   Provide quick-entry flows.

**FastAPI backend**

-   Verify Firebase ID tokens.
-   Enforce user authorization.
-   Validate request data.
-   Implement financial business rules.
-   Create and update financial records.
-   Calculate account and debt summaries.
-   Perform dashboard aggregations.
-   Access Firestore using trusted server credentials.
-   Expose versioned REST APIs.

**Firestore**

-   Store user profiles and settings.
-   Store accounts, transactions, debts, repayments, notes, and
    categories.
-   Support user-scoped queries.
-   Use atomic transactions or batched writes where appropriate.

The frontend should not bypass the backend for financial mutations.
Firebase Authentication may be used directly by the frontend for
sign-in, but financial writes should go through FastAPI.

------------------------------------------------------------------------

## 7. Proposed Firestore Data Structure

A user-centric structure is recommended:

``` text
users/
  {user_id}/
    profile
    settings

    accounts/
      {account_id}

    transactions/
      {transaction_id}

    debts/
      {debt_id}

    debt_repayments/
      {repayment_id}

    categories/
      {category_id}

    notes/
      {note_id}

    transfers/
      {transfer_id}
```

### Example account document

``` json
{
  "name": "Emirates NBD",
  "type": "bank",
  "currency": "AED",
  "opening_balance_minor": 1500000,
  "opening_date": "2026-01-01",
  "is_active": true
}
```

### Example transaction document

``` json
{
  "type": "expense",
  "amount_minor": 15000,
  "currency": "AED",
  "category_id": "food",
  "description": "Dinner",
  "account_id": "account_001",
  "transaction_date": "2026-11-27",
  "created_at": "SERVER_TIMESTAMP"
}
```

### Example debt document

``` json
{
  "type": "receivable",
  "person_name": "John",
  "original_amount_minor": 500000,
  "currency": "AED",
  "outstanding_amount_minor": 300000,
  "borrow_date": "2026-11-01",
  "promised_return_date": "2026-12-15",
  "status": "partially_paid",
  "account_id": "account_001"
}
```

**Data integrity requirements:**

-   Store money as integer minor units (e.g. fils) or use an exact
    decimal strategy. Do not use binary floating-point values for
    financial amounts.
-   Store currency alongside every monetary amount.
-   Use server timestamps for audit fields.
-   Use atomic Firestore transactions or an equivalent consistency
    strategy for related financial writes.
-   Ensure every record is scoped to its authenticated owner.
-   Define Firestore indexes for common filters and sorting.
-   Avoid trusting client-submitted outstanding balances; calculate them
    from the debt and repayment records or maintain them through
    controlled atomic updates.

------------------------------------------------------------------------

## 8. Proposed API Structure

Base path: `/api/v1`

  Module           Method   Endpoint
  ---------------- -------- --------------------------
  Authentication   GET      `/auth/me`
  Dashboard        GET      `/dashboard/summary`
  Accounts         GET      `/accounts`
  Accounts         POST     `/accounts`
  Accounts         GET      `/accounts/{id}`
  Accounts         PATCH    `/accounts/{id}`
  Transactions     GET      `/transactions`
  Transactions     POST     `/transactions`
  Transactions     GET      `/transactions/{id}`
  Transactions     PATCH    `/transactions/{id}`
  Debts            GET      `/debts`
  Debts            POST     `/debts`
  Debts            GET      `/debts/{id}`
  Debts            PATCH    `/debts/{id}`
  Repayments       POST     `/debts/{id}/repayments`
  Repayments       GET      `/debts/{id}/repayments`
  Notes            GET      `/notes`
  Notes            POST     `/notes`
  Notes            PATCH    `/notes/{id}`
  Reports          GET      `/reports/monthly`
  Categories       GET      `/categories`
  Transfers        POST     `/transfers`

All endpoints that access private data must require authentication and
enforce ownership checks.

------------------------------------------------------------------------

## 9. Security Requirements

-   Firebase Authentication for identity management.
-   Verify Firebase ID tokens on every protected backend request.
-   Enforce user-level authorization on every data operation.
-   Never expose Firebase service-account credentials to the frontend.
-   Store secrets in a secure environment or secret manager.
-   Use HTTPS.
-   Validate and sanitize request data.
-   Configure Firestore security rules to prevent unauthorized direct
    access.
-   Maintain audit fields for financial records.
-   Implement backup and recovery procedures.
-   Use safe deletion, reversal, or adjustment workflows for financial
    data.
-   Apply rate limits and appropriate logging to sensitive endpoints.

------------------------------------------------------------------------

## 10. Non-Functional Requirements

  Area              Requirement
  ----------------- -----------------------------------------------------
  Performance       Dashboard and common actions should feel responsive
  Scalability       Modular architecture should support future growth
  Usability         Minimal steps for frequent actions
  Availability      Reliable cloud hosting and recovery plan
  Responsiveness    Desktop, tablet, and mobile browsers
  Security          Private financial data and strict ownership checks
  Maintainability   Modular FastAPI and React codebases
  Data integrity    Accurate balances, repayments, and ledger entries
  Accessibility     Keyboard navigation, labels, and adequate contrast

------------------------------------------------------------------------

## 11. Implementation Phases

  -----------------------------------------------------------------------
  Phase                   Scope                   Priority
  ----------------------- ----------------------- -----------------------
  1                       Repository setup,       Critical
                          frontend/backend        
                          foundation, Firebase    
                          configuration,          
                          authentication          

  2                       Accounts and opening    Critical
                          balances                

  3                       Debt management and     Critical
                          repayments              

  4                       Income and expense      Critical
                          management              

  5                       Dashboard and           Critical
                          quick-entry experience  

  6                       Transaction history,    High
                          search, and filters     

  7                       Notes and reminders     High

  8                       Reports and analytics   High

  9                       Responsive design,      High
                          accessibility, and UI   
                          refinement              

  10                      Security review,        Critical
                          testing, deployment,    
                          and backups             
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 12. Acceptance Criteria

The initial release is accepted when:

1.  Users can register, log in, reset passwords, and log out.
2.  Authenticated users can configure multiple accounts.
3.  Users can set opening balances and opening dates.
4.  Users can add, edit, and view income records.
5.  Users can add, edit, and view expense records.
6.  Users can record money lent to others.
7.  Users can record money borrowed from others.
8.  Users can set promised repayment dates.
9.  Users can record partial and full repayments.
10. Outstanding debt balances are calculated correctly.
11. Account balances update correctly after financial movements.
12. Transfers between own accounts do not affect income or expense
    totals.
13. The dashboard displays receivables and payables separately.
14. Overdue debts are clearly highlighted.
15. Users can search and filter transaction history.
16. Users can create and manage personal notes.
17. Users can view monthly financial summaries.
18. One user's data cannot be accessed by another user.
19. The application is usable on desktop and mobile browsers.
20. Financial operations remain consistent when requests are retried or
    submitted concurrently.

------------------------------------------------------------------------

## 13. Future Enhancements

The following features may be considered after the initial release:

-   AI-assisted expense categorization.
-   Receipt scanning using OCR.
-   Voice-based expense entry.
-   WhatsApp repayment reminders.
-   Recurring transactions.
-   Budget planning and monthly goals.
-   Export to Excel and PDF.
-   Multiple currencies and exchange-rate handling.
-   Financial forecasting.
-   Native mobile application.
-   Smart natural-language search, such as "How much did I spend on fuel
    last month?"

------------------------------------------------------------------------

## 14. Product Decisions to Confirm

The following decisions should be confirmed before finalizing
implementation:

1.  **Default currency:** AED, INR, USD, or multiple currencies.
2.  **User scope:** Single personal user, shared family accounts, or
    multiple independent users.
3.  **Debt tracking:** Both lending and borrowing, or only one
    direction.
4.  **Account management:** Manual opening balance with automatic ledger
    updates, manual balances only, or future bank integration.
5.  **Mobile strategy:** Responsive web first, PWA, or native mobile
    application later.

### Recommended initial direction

-   Responsive web application first.
-   Firebase Authentication.
-   FastAPI as the only financial-data API.
-   Firestore as the database.
-   Manual opening balances with automatic updates from the transaction
    ledger.
-   Both receivables and payables.
-   AED as the initial default currency, subject to confirmation.
-   Design the data model to allow future multi-user and multi-currency
    support.

------------------------------------------------------------------------

## 15. Product Vision

Ambaan should make personal financial tracking simple and effortless.

The primary product experience should revolve around three goals:

1.  **Track Money** -- Know where money comes from and where it goes.
2.  **Track Debts** -- Know who owes you, whom you owe, and when
    repayment is expected.
3.  **Understand Your Balance** -- See the actual financial position
    across accounts.

The most important success factor is not the number of features. It is
how quickly and accurately a user can record a financial event and
understand its impact.
