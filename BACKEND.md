# BACKEND.md: Loan Management API

> Instructions for the coding agent. Read this whole file before writing code.
> The frontend spec is in `FRONTEND.md`. The API contract in section 7 is the source of truth for both.

## 1. Project summary

A multi-user personal loan manager. Each user tracks:
- **GIVEN** loans: money they lent to others (they collect it).
- **TAKEN** loans: money they borrowed from others (they repay it).

Each loan can have many partial repayments, an optional due date, and optional receipt images.
Currency is **BDT only**. All data is private to the owning user.

The backend does **not** send SMS or WhatsApp. Reminders are opened by the frontend in the user's own apps.

## 2. Tech stack (fixed, do not substitute)

| Concern | Choice |
|---|---|
| Runtime | Node.js 20+ |
| Language | TypeScript (strict mode) |
| Framework | Express.js |
| Database | MongoDB Atlas via Mongoose |
| Validation | Zod |
| Auth | JWT access token + rotating refresh token in HTTP-only cookie |
| Password hashing | argon2 (argon2id) |
| Email | Resend (via a thin `EmailService` interface so it can be swapped) |
| File storage | Cloudinary (receipts), store only URL + publicId in DB |
| Scheduler | node-cron (due-date notifications, last phase) |
| Web push | `web-push` with VAPID keys (last phase) |
| Security | helmet, cors (credentials), express-rate-limit |
| Logging | pino |
| Testing | vitest + supertest + mongodb-memory-server |
| Export | exceljs (Excel), pdfkit (PDF) |

## 3. Folder structure

```
backend/
├── src/
│   ├── config/
│   │   ├── env.ts              # zod-validated env, fail fast on startup
│   │   └── database.ts
│   ├── modules/
│   │   ├── auth/               # routes, controller, service, schema (zod)
│   │   ├── users/
│   │   ├── people/
│   │   ├── loans/
│   │   ├── repayments/
│   │   ├── dashboard/
│   │   ├── reports/            # export pdf/excel
│   │   ├── uploads/            # receipt upload
│   │   └── notifications/      # push subscriptions + cron
│   ├── middleware/
│   │   ├── auth.ts             # requireAuth
│   │   ├── validate.ts         # zod request validator
│   │   ├── errorHandler.ts
│   │   └── rateLimit.ts
│   ├── utils/
│   │   ├── money.ts
│   │   ├── phone.ts
│   │   ├── tokens.ts
│   │   └── AppError.ts
│   ├── app.ts                  # express app (no listen)
│   └── server.ts               # connect db + listen
├── tests/
├── .env.example
├── tsconfig.json
└── package.json
```

Each module has: `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.model.ts`, `*.schema.ts`.
Controllers stay thin. Business logic lives in services.

## 4. Environment variables (`.env.example`)

```
NODE_ENV=development
PORT=4000
MONGODB_URI=
CLIENT_ORIGIN=http://localhost:4200
JWT_ACCESS_SECRET=
JWT_ACCESS_TTL=15m
REFRESH_TOKEN_TTL_DAYS=30
COOKIE_DOMAIN=
RESEND_API_KEY=
EMAIL_FROM=
APP_URL=http://localhost:4200
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:you@example.com
```

`env.ts` must validate these with Zod and throw on startup if required ones are missing.

## 5. Core conventions

1. **Money is stored as integer paisa** (1 BDT = 100 paisa). Never store floats.
   The API accepts and returns paisa integers. The frontend converts for display.
2. **Every query is scoped by `userId`** taken from the verified token, never from the request body.
   Accessing another user's record returns `404`, not `403`.
3. **No hard deletes of financial data.** Loans are cancelled, people are archived, repayments are voided.
4. **Outstanding balance is always computed** from the loan amount minus non-voided repayments. Never store it as an editable field.
5. All dates are ISO 8601 strings in the API, stored as `Date` in Mongo.
6. All request bodies, params and queries are validated with Zod. Reject unknown fields (`.strict()`).
7. Errors use the format in section 8.

## 6. Data models (Mongoose)

### User
```ts
{
  name: string;                 // required
  email: string;                // required in v1, unique, lowercase
  phone?: string;               // E.164 (+8801XXXXXXXXX), unique sparse
  passwordHash: string;
  emailVerified: boolean;       // default false
  phoneVerified: boolean;       // default false
  createdAt, updatedAt
}
```

### RefreshToken
```ts
{
  userId: ObjectId;
  tokenHash: string;            // sha256 of the token, never store raw
  familyId: string;             // for reuse detection
  expiresAt: Date;              // TTL index
  revokedAt?: Date;
  userAgent?: string;
  createdAt
}
```

### VerificationToken (email verify + password reset)
```ts
{
  userId: ObjectId;
  type: 'EMAIL_VERIFY' | 'PASSWORD_RESET';
  tokenHash: string;
  expiresAt: Date;              // TTL index
  usedAt?: Date;
}
```
Email verify TTL: 24h. Password reset TTL: 30 min. Single use.

### Person
```ts
{
  userId: ObjectId;             // index
  name: string;                 // required
  phone: string;                // required, stored E.164
  email?: string;
  notes?: string;
  archived: boolean;            // default false
  createdAt, updatedAt
}
```
Index: `{ userId: 1, archived: 1, name: 1 }`.

### Loan
```ts
{
  userId: ObjectId;
  personId: ObjectId;           // must belong to same user
  type: 'GIVEN' | 'TAKEN';
  amount: number;               // paisa, integer > 0, immutable once any repayment exists
  loanDate: Date;
  dueDate?: Date;               // must be >= loanDate
  description?: string;
  status: 'ACTIVE' | 'PARTIAL' | 'PAID' | 'CANCELLED';
  attachments: { url: string; publicId: string; uploadedAt: Date }[];
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt, updatedAt
}
```
Indexes: `{ userId, type, status }`, `{ userId, dueDate }`, `{ userId, personId }`.

### Repayment
```ts
{
  userId: ObjectId;
  loanId: ObjectId;             // index
  amount: number;               // paisa, integer > 0
  paymentDate: Date;
  paymentMethod: 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'OTHER';
  note?: string;
  attachments: { url: string; publicId: string }[];
  voided: boolean;              // default false
  voidedAt?: Date;
  voidReason?: string;
  createdAt
}
```

### PushSubscription (last phase)
```ts
{
  userId: ObjectId;
  endpoint: string;             // unique
  keys: { p256dh: string; auth: string };
  createdAt
}
```

## 7. Business rules

- `outstanding = loan.amount - sum(repayments where voided = false)`
- **Reject overpayment:** a repayment greater than the current outstanding returns `422 OVERPAYMENT`.
- **Status is derived and updated after every repayment add/void:**
  - `CANCELLED` if cancelled (terminal, set only by the cancel endpoint)
  - `PAID` if outstanding == 0
  - `PARTIAL` if 0 < repaid < amount
  - `ACTIVE` if repaid == 0
- Do repayment insert and status update inside a Mongo transaction (or use an atomic re-check) so concurrent requests cannot overpay.
- Cannot add repayments to a `CANCELLED` or `PAID` loan.
- Cannot edit `amount` or `type` once the loan has any non-voided repayment.
- Cannot cancel a loan that has non-voided repayments (void them first).
- A person can be on both GIVEN and TAKEN loans.
- Archiving a person with ACTIVE/PARTIAL loans is allowed, but archived people are hidden from the "new loan" picker by default.
- **Overdue** means `dueDate < today` and status in (`ACTIVE`, `PARTIAL`). Compute at query time using the `Asia/Dhaka` timezone.

## 8. API contract

Base path: `/api/v1`. JSON only. All routes except `/auth/*` require `Authorization: Bearer <accessToken>`.

### Error format (all errors)
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "details": [] } }
```
Codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404), `CONFLICT` (409), `OVERPAYMENT` (422), `BUSINESS_RULE` (422), `RATE_LIMITED` (429), `INTERNAL` (500).

### Auth
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password, phone? }` | Sends verification email. Password min 8 chars. |
| POST | `/auth/verify-email` | `{ token }` | |
| POST | `/auth/resend-verification` | `{ email }` | Always 200 (no user enumeration). Rate limited. |
| POST | `/auth/login` | `{ email, password }` | Returns `{ accessToken, user }`, sets refresh cookie. Require verified email. |
| POST | `/auth/refresh` | none (cookie) | Rotates refresh token, returns new `accessToken`. |
| POST | `/auth/logout` | none (cookie) | Revokes the refresh token, clears cookie. |
| POST | `/auth/forgot-password` | `{ email }` | Always 200. Sends reset link. |
| POST | `/auth/reset-password` | `{ token, newPassword }` | Revokes all refresh tokens for the user. |
| GET | `/auth/me` | | Current user. |

Refresh cookie: `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth; Max-Age=30d`.
Implement **refresh token reuse detection**: if a revoked token from a family is reused, revoke the whole family.
Login and forgot-password: rate limit by IP and by email (for example 5 per 15 min).

### People
| Method | Path | Notes |
|---|---|---|
| GET | `/people?search=&archived=false` | Each item includes `totalReceivable` and `totalPayable` (paisa). |
| POST | `/people` | `{ name, phone, email?, notes? }`. Normalize phone to E.164. |
| GET | `/people/:id` | Includes that person's loans summary. |
| PUT | `/people/:id` | |
| DELETE | `/people/:id` | Archives (sets `archived = true`). |
| POST | `/people/:id/restore` | |

### Loans
| Method | Path | Notes |
|---|---|---|
| GET | `/loans` | Query: `type`, `status`, `personId`, `from`, `to`, `overdue=true`, `search`, `page`, `limit`, `sort`. |
| POST | `/loans` | `{ personId, type, amount, loanDate, dueDate?, description? }` |
| GET | `/loans/:id` | Returns loan + `repaidAmount`, `outstanding`, `isOverdue`, `person`, `repayments`. |
| PUT | `/loans/:id` | `{ dueDate?, description?, loanDate?, amount? }` with rules from section 7. |
| POST | `/loans/:id/cancel` | `{ reason? }` |
| POST | `/loans/:id/attachments` | multipart, field `file`. |
| DELETE | `/loans/:id/attachments/:publicId` | |

Every loan in list/detail responses includes computed: `repaidAmount`, `outstanding`, `isOverdue`, `person: { id, name, phone }`.
Use a Mongo aggregation (`$lookup` on repayments) for the list. Avoid N+1 queries.

### Repayments
| Method | Path | Notes |
|---|---|---|
| GET | `/loans/:id/repayments` | Include voided with `voided: true`. |
| POST | `/loans/:id/repayments` | `{ amount, paymentDate, paymentMethod, note? }` |
| POST | `/repayments/:id/attachments` | multipart, field `file`. |
| POST | `/repayments/:id/void` | `{ reason? }`. Recomputes loan status. |

### Dashboard
`GET /dashboard/summary` returns (all paisa):
```json
{
  "totalLent": 0, "totalBorrowed": 0,
  "totalCollected": 0, "totalRepaid": 0,
  "receivable": 0, "payable": 0, "netPosition": 0,
  "overdueCount": 0, "overdueAmount": 0
}
```
Calculation rules:
- `totalLent` = sum of GIVEN loan amounts (exclude CANCELLED)
- `totalBorrowed` = sum of TAKEN loan amounts (exclude CANCELLED)
- `totalCollected` = sum of non-voided repayments on GIVEN loans
- `totalRepaid` = sum of non-voided repayments on TAKEN loans
- `receivable = totalLent - totalCollected`
- `payable = totalBorrowed - totalRepaid`
- `netPosition = receivable - payable`

`GET /dashboard/upcoming?days=14` returns active/partial loans due within N days, plus overdue ones, sorted by due date. Each item has `loanId, person, type, outstanding, dueDate, isOverdue`.

### Reports
| Method | Path | Notes |
|---|---|---|
| GET | `/reports/monthly?year=&month=` | JSON: loans given, taken, repayments in/out for that month. |
| GET | `/reports/export?format=xlsx\|pdf&from=&to=&type=` | Streams a file download. |

Export columns: person, type, amount, loan date, due date, repaid, outstanding, status. Format amounts as BDT with the ৳ symbol in PDF/Excel for display only.

### Notifications (last phase)
| Method | Path | Notes |
|---|---|---|
| GET | `/notifications/vapid-public-key` | |
| POST | `/notifications/subscribe` | `{ endpoint, keys }` |
| POST | `/notifications/unsubscribe` | `{ endpoint }` |

Cron job runs daily at 09:00 `Asia/Dhaka`. For each user, find loans due tomorrow or today, or newly overdue, and send one web push summary. Delete subscriptions that return 404/410.

## 9. Utilities

**`phone.ts`**: `normalizeBdPhone(raw)` returns E.164. Accepts `017XXXXXXXX`, `8801XXXXXXXXX`, `+8801XXXXXXXXX`. Validate with `/^\+8801[3-9]\d{8}$/`. Throw a validation error if invalid.

**`money.ts`**: helpers to validate integer paisa and sum safely.

## 10. Security checklist

- helmet enabled; CORS allows only `CLIENT_ORIGIN` with `credentials: true`
- argon2id for passwords
- Access token 15 minutes; refresh token rotation with reuse detection
- Tokens in email links are random 32 bytes, stored hashed
- Never log passwords, tokens or full phone numbers
- File upload: images only (jpeg/png/webp), max 5 MB, validate MIME and extension, max 5 attachments per record
- Rate limits on auth and upload endpoints
- Do not reveal whether an email exists (forgot-password, resend-verification)
- Global JSON body limit 100 KB

## 11. Implementation order (tick off as you go)

**Phase 1: Foundation**
- [ ] Init TS project, eslint, prettier, vitest
- [ ] `env.ts`, DB connection, `app.ts`, error handler, health route `GET /health`
- [ ] `AppError`, `validate` middleware

**Phase 2: Auth**
- [ ] User model, register, verify email, login, refresh, logout
- [ ] Forgot/reset password
- [ ] `requireAuth` middleware, rate limits
- [ ] Tests for token rotation and reuse detection

**Phase 3: Loan management**
- [ ] People CRUD (archive)
- [ ] Loans CRUD + cancel, aggregation for computed fields
- [ ] Repayments add/void with transactional overpayment check
- [ ] Tests for status transitions and overpayment

**Phase 4: Dashboard and reports**
- [ ] Summary, upcoming, monthly
- [ ] Excel and PDF export

**Phase 5: Attachments and notifications**
- [ ] Cloudinary upload for loans/repayments
- [ ] Push subscriptions and cron

**Phase 6: Hardening**
- [ ] Ownership tests (user A cannot read or modify user B's data on every endpoint)
- [ ] Indexes verified, README with run instructions, Dockerfile

## 12. Out of scope for v1

Phone OTP login (can be added later behind the same `User.phone`/`phoneVerified` fields), multi-currency, shared loans between users, recurring/installment loans, offline write sync.

## 13. Definition of done

- All endpoints in section 8 implemented and validated
- `npm run build`, `npm run lint`, `npm test` pass
- Ownership isolation tests pass for every resource
- `.env.example` and README are complete
