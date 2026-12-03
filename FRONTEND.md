# FRONTEND.md: Loan Management PWA

> Instructions for the coding agent. Read this whole file before writing code.
> The API contract is in `BACKEND.md` (section 8). Do not invent endpoints. Follow that contract exactly.

## 1. Project summary

An installable, mobile-first PWA for tracking money lent (GIVEN) and borrowed (TAKEN), with partial repayments, due dates, receipts, and **one-tap reminders that open the user's own SMS or WhatsApp app with the number and message prefilled**.

Primary users are on **iPhone Safari / Home Screen PWA**. Design and test for a 390px wide viewport first. Currency is **BDT (৳) only**.

## 2. Tech stack (fixed)

| Concern | Choice |
|---|---|
| Framework | Angular (latest stable), standalone components, signals, new control flow (`@if`, `@for`) |
| Language | TypeScript strict |
| Styling | Tailwind CSS |
| HTTP | Angular `HttpClient` with functional interceptors |
| Forms | Reactive Forms |
| PWA | `@angular/pwa` (Angular Service Worker) |
| Offline cache | IndexedDB via `idb` library |
| Charts (optional) | none in v1 |
| Testing | Jest or Karma defaults, plus unit tests for utils |

## 3. Folder structure

```
frontend/src/app/
├── core/
│   ├── api/                 # api.service.ts, typed models
│   ├── auth/                # auth.service.ts, auth.guard.ts, auth.interceptor.ts
│   ├── offline/             # offline.service.ts, idb-cache.service.ts
│   ├── pwa/                 # install-prompt.service.ts, push.service.ts
│   └── utils/
│       ├── money.ts
│       ├── phone.ts
│       ├── contact-links.ts # SMS + WhatsApp URL builders
│       └── message-templates.ts
├── shared/
│   ├── components/          # button, card, amount, status-badge, empty-state, bottom-sheet, confirm-dialog
│   └── pipes/               # taka.pipe.ts, date-bd.pipe.ts
├── features/
│   ├── auth/                # login, register, verify-email, forgot, reset
│   ├── dashboard/
│   ├── people/              # list, form, detail
│   ├── loans/               # list, form, detail, repayment-form
│   ├── reports/
│   └── settings/            # language, templates, notifications
├── app.routes.ts
└── app.config.ts
```

Use lazy-loaded routes per feature. Keep components small and presentational. Put data access in services.

## 4. Routes

| Path | Screen | Guard |
|---|---|---|
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Auth screens | guest only |
| `/` | Dashboard | auth |
| `/loans` | Loan list with tabs and filters | auth |
| `/loans/new?type=GIVEN\|TAKEN` | Create loan | auth |
| `/loans/:id` | Loan detail (repayments, reminder, receipts) | auth |
| `/loans/:id/edit` | Edit loan | auth |
| `/people` | People list | auth |
| `/people/:id` | Person detail with their loans | auth |
| `/reports` | Monthly report and export | auth |
| `/settings` | Settings | auth |

Navigation: **bottom tab bar** on mobile with Home, Loans, People, Reports, Settings. A floating **"+" action button** on Home/Loans opens a sheet with "Give Loan" and "Take Loan".

## 5. Money, phone and date utilities

### `money.ts`
```ts
export const paisaToTaka = (paisa: number) => paisa / 100;
export const takaToPaisa = (taka: number) => Math.round(taka * 100);
export const formatTaka = (paisa: number) =>
  '৳' + (paisa / 100).toLocaleString('en-BD', { maximumFractionDigits: 2 });
```
The API uses **integer paisa**. Users type taka in forms, so convert with `takaToPaisa` on submit and `formatTaka` on display. Never use floats for logic.

### `phone.ts`
```ts
// 017XXXXXXXX | 8801XXXXXXXXX | +8801XXXXXXXXX -> +8801XXXXXXXXX
export function normalizeBdPhone(raw: string): string {
  let p = raw.replace(/[^\d+]/g, '');
  if (p.startsWith('+880')) return p;
  if (p.startsWith('880')) return '+' + p;
  if (p.startsWith('0')) return '+88' + p;
  return '+880' + p;
}
export const isValidBdPhone = (raw: string) =>
  /^\+8801[3-9]\d{8}$/.test(normalizeBdPhone(raw));
```
Use `isValidBdPhone` as a form validator on every phone field.

### Dates
Display dates as `dd MMM yyyy`. Treat "today", "overdue" and "due soon" using the `Asia/Dhaka` timezone. Prefer the server's `isOverdue` flag over recomputing.

## 6. SMS and WhatsApp reminders (key feature)

**Behavior:** On the loan detail screen the user sees an editable message and two buttons. Tapping a button opens the native app with the recipient and message prefilled. The user reviews and presses Send themselves. The app never sends anything.

### `contact-links.ts`
```ts
import { normalizeBdPhone } from './phone';

export function buildSmsUrl(phone: string, message: string): string {
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const sep = isIos ? '&' : '?';
  return `sms:${normalizeBdPhone(phone)}${sep}body=${encodeURIComponent(message)}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const number = normalizeBdPhone(phone).replace('+', '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
```

### Component logic
```ts
async openSms() {
  // Clipboard copy is the safety net for iOS, where body prefill is undocumented.
  try { await navigator.clipboard.writeText(this.message()); this.toast('Message copied. Paste it if it does not appear.'); } catch {}
  window.location.href = buildSmsUrl(this.person.phone, this.message());
}

openWhatsApp() {
  window.open(buildWhatsAppUrl(this.person.phone, this.message()), '_blank');
}
```

### Hard requirements
- Both handlers must run **directly inside the user's tap/click handler**. No `setTimeout`, no awaiting network calls before navigation (the clipboard await is acceptable but keep it first and short).
- `&body=` on iOS is undocumented behavior. **Always keep the clipboard fallback** and the small hint text.
- Disable both buttons with a tooltip if the person has no valid phone number.
- Message is an editable `<textarea>` prefilled from a template. Edits are not saved unless the user saves a custom template.
- Must be tested on a real iPhone, in Safari and in the installed Home Screen PWA.

### `message-templates.ts`
Template types and placeholders: `{name}`, `{amount}` (outstanding), `{dueDate}`, `{loanAmount}`.

| Key | When | Bangla (Banglish) default | English default |
|---|---|---|---|
| `GIVEN_REMINDER` | Lent loan, not yet due | `Assalamu Alaikum {name}, apnar kache amar {amount} taka pawna ache. Subidhamoto porishodh korben. Dhonnobad.` | `Hi {name}, a friendly reminder that {amount} is outstanding. Please repay when convenient. Thank you.` |
| `GIVEN_OVERDUE` | Lent loan, overdue | `Assalamu Alaikum {name}, apnar kache amar {amount} taka pawna ache, jar tarikh {dueDate} chilo. Onugroho kore taratari porishodh korben.` | `Hi {name}, {amount} was due on {dueDate}. Please arrange repayment soon. Thank you.` |
| `GIVEN_RECEIVED` | After a repayment received | `{name}, apnar {amount} taka peyechi. Dhonnobad.` | `Hi {name}, I received {amount}. Thank you.` |
| `TAKEN_REMINDER` | Borrowed loan | `Assalamu Alaikum {name}, apnar kache theke neya {amount} taka ami {dueDate} er moddhe ferot debo, InshaAllah.` | `Hi {name}, I will repay the {amount} I owe you by {dueDate}.` |
| `TAKEN_PAID` | After repaying | `{name}, apnake {amount} taka ferot dilam. Dhonnobad.` | `Hi {name}, I have repaid {amount}. Thank you.` |

Pick the default key from loan type, overdue state and context. Offer a dropdown to switch template, and a language toggle (Bangla/English). Let users edit and save their own templates in Settings (store in `localStorage`, key `loan.templates`).

## 7. Screens and behavior

### Auth
- Register: name, email, password (min 8), optional phone. After submit, show "Check your email to verify".
- Login: email and password. On unverified email, show a resend-verification action.
- Forgot/reset password flows as per API. Never reveal whether an email exists.

### Dashboard (`/`)
- Hero card: **Net position** (`netPosition`), colored green when positive and red when negative.
- Two cards: **People owe me** (`receivable`) and **I owe others** (`payable`).
- Two big buttons: **Give Loan**, **Take Loan**.
- Overdue alert strip when `overdueCount > 0`, tapping opens `/loans?overdue=true`.
- "Upcoming payments" list from `/dashboard/upcoming`: person, due date, outstanding, overdue badge.
- Pull-to-refresh or a refresh button.

### Loans list
- Segmented tabs: **All / I Gave / I Took**. Status chips: Active, Partial, Paid. Toggle for Overdue.
- Search by person or description. Infinite scroll or "Load more".
- Each row: person name, type icon, outstanding, due date, status badge, thin progress bar (repaid / amount).

### Loan form
- Fields: person (searchable select with "Add new person" inline), amount (taka), loan date, due date (optional), description.
- Validate: amount > 0, due date >= loan date.
- If editing a loan that already has repayments, disable amount and type with an explanation.

### Loan detail
- Header: person, type, status, amount, repaid, **outstanding**, progress bar, due date with overdue indicator.
- **Reminder card** (section 6): template picker, editable message, SMS button, WhatsApp button.
- **Repayments** list with date, amount, method and a void action (confirm dialog, optional reason).
- **Add repayment** bottom sheet: amount (prefilled with outstanding, max = outstanding), date, method, note, optional receipt. Show the API's `OVERPAYMENT` error clearly.
- **Receipts** gallery: upload (camera or gallery), view full screen, delete.
- Actions menu: Edit, Cancel loan (only when no repayments).

### People
- List with search. Each row shows name, phone, and receivable/payable totals.
- Person form: name, phone (validated), email, notes.
- Person detail: contact info, all loans with that person, quick buttons: Call (`tel:`), SMS, WhatsApp.
- Archive and restore.

### Reports
- Month and year picker, summary totals, list of the month's activity.
- Export buttons: Excel and PDF. Call `/reports/export` and trigger a download (use blob, `URL.createObjectURL`). On iOS, open the blob in a new tab if download is not supported.

### Settings
- Language: English / Bangla (see section 11).
- Message template editor.
- Enable due-date notifications (section 10).
- Install app help, logout.

## 8. Auth handling

- Keep the **access token in memory only** (a service signal). Never put it in `localStorage`.
- Refresh token lives in an HTTP-only cookie set by the API. All API calls use `withCredentials: true`.
- `auth.interceptor.ts`: attach `Authorization: Bearer`; on `401`, call `/auth/refresh` **once** (queue concurrent requests while refreshing), retry the request, and if refresh fails, clear state and redirect to `/login`.
- On app start, call `/auth/refresh` to restore the session before rendering guarded routes (use `provideAppInitializer`).
- `auth.guard.ts` protects authenticated routes.
- API base URL comes from `environment.ts` (`apiUrl: '/api/v1'` in production, with a dev proxy to `http://localhost:4000`).

## 9. Offline support (basic)

- Angular Service Worker caches the **app shell only** (JS, CSS, icons, fonts). Configure `ngsw-config.json` with `dataGroups` empty. **Do not cache `/api/*` in the service worker.**
- After each successful GET of dashboard, loans, people, and loan details, save the result to IndexedDB (`idb`) keyed by user id. Clear it on logout.
- When offline (`navigator.onLine === false` or a network error), serve these screens from IndexedDB with a banner: "You are offline. Showing saved data."
- When offline, **disable** create, edit, repayment, void, upload and export actions, with an explanatory tooltip.
- Refresh data automatically on the `online` event.
- No offline write queue in v1.

## 10. PWA and notifications

- Run `ng add @angular/pwa`. Provide a manifest with `display: standalone`, theme color, 192/512 and maskable icons, plus `apple-touch-icon`.
- Add to `index.html`: `<meta name="apple-mobile-web-app-capable" content="yes">`, status bar style, and `viewport-fit=cover`. Use `env(safe-area-inset-*)` padding for the header and bottom tab bar.
- Show a friendly **"Add to Home Screen"** hint for iOS Safari users who are not in standalone mode (detect with `navigator.standalone` and the user agent). iOS has no install prompt event.
- **Push notifications (last phase):** on iOS 16.4+ they work only for Home Screen–installed PWAs and need a user gesture. In Settings, show an "Enable due-date reminders" button that requests permission, gets the VAPID key from `/notifications/vapid-public-key`, subscribes via `SwPush`, and POSTs to `/notifications/subscribe`. Handle `notificationclick` to open `/loans/:id` or `/loans?overdue=true`. Hide the option when push is unsupported.

## 11. Language

- Support English and Bangla UI via a lightweight i18n approach (a typed translation dictionary and a `t()` pipe or signal-based service). Do not use build-time Angular i18n, because the user must switch at runtime.
- Persist choice in `localStorage` (`loan.lang`). Use the Bangla font stack (`Noto Sans Bengali`, self-hosted) for Bangla text.
- Reminder message language is chosen independently of the UI language.

## 12. Design guidelines

- Style: clean, modern, banking-app feel. Lots of whitespace, rounded cards, one primary accent color.
- Colors: green means money to receive or paid, red means money to pay or overdue, amber means due soon, neutral gray for the rest. Never rely on color alone (also use icons and labels).
- Touch targets at least 44px tall. Inputs at least 16px font size to prevent iOS zoom.
- Support light and dark mode (`prefers-color-scheme`).
- Every list needs loading skeletons, an empty state with a call to action, and an error state with retry.
- Amount inputs use `inputmode="decimal"`. Phone inputs use `type="tel"`.
- Accessible: labels on all inputs, focus states, `aria-live` for toasts.

## 13. Typed models

Create TypeScript interfaces mirroring the API (all money in paisa):
`User`, `Person`, `Loan` (with `repaidAmount`, `outstanding`, `isOverdue`, `person`), `Repayment`, `DashboardSummary`, `UpcomingItem`, `ApiError`. Types: `LoanType = 'GIVEN' | 'TAKEN'`, `LoanStatus = 'ACTIVE' | 'PARTIAL' | 'PAID' | 'CANCELLED'`, `PaymentMethod = 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'OTHER'`.

## 14. Implementation order (tick off as you go)

**Phase 1: Foundation**
- [ ] Angular project, Tailwind, routing, environment config, dev proxy
- [ ] Core utils with unit tests (`money`, `phone`, `contact-links`, `message-templates`)
- [ ] Shared components and layout with bottom tab bar

**Phase 2: Auth**
- [ ] Auth service, interceptor with refresh queue, guards, app initializer
- [ ] Login, register, verify, forgot and reset screens

**Phase 3: Loan management**
- [ ] People list, form, detail
- [ ] Loan list, form, detail
- [ ] Repayment sheet, void, cancel loan

**Phase 4: Dashboard and reports**
- [ ] Dashboard with summary and upcoming
- [ ] Reports and export downloads

**Phase 5: SMS, WhatsApp, PWA**
- [ ] Reminder card with templates, SMS and WhatsApp buttons, clipboard fallback
- [ ] Receipt upload and gallery
- [ ] Manifest, service worker, iOS install hint, safe-area styling
- [ ] IndexedDB offline reads and offline banner
- [ ] Language switch
- [ ] Push notifications

**Phase 6: Polish**
- [ ] Skeletons, empty and error states, dark mode
- [ ] Lighthouse PWA and accessibility pass
- [ ] Manual test on a real iPhone (Safari and installed PWA)

## 15. Definition of done

- `ng build --configuration production` and unit tests pass
- All screens in section 7 work against the real API contract
- SMS and WhatsApp buttons open the correct app with recipient set, message prefilled where supported, and the message copied to the clipboard as a fallback
- App installs to the iPhone Home Screen, launches standalone, and shows saved data offline with write actions disabled
- No access token or refresh token is stored in `localStorage`, `sessionStorage` or IndexedDB
- Lighthouse PWA installability and accessibility checks pass

## 16. Out of scope for v1

Offline write sync, multi-currency, phone OTP login, sharing loans between users, recurring loans.
