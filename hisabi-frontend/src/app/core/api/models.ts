export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}

export type PersonType = 'CUSTOMER' | 'SUPPLIER';
export type LedgerStatus = 'SETTLED' | 'OVERDUE' | 'ACTIVE';

export interface LedgerPerson {
  id: string;
  name: string;
  phone: string;
  type: PersonType;
  notes?: string;
  balance: number;
  dueDate?: string;
  archived: boolean;
  status: LedgerStatus;
  lastEntryAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  personId: string;
  gave: number;
  received: number;
  note: string;
  date: string;
  dueDate?: string;
  runningBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface PeopleListResponse {
  totals: { toReceive: number; toGive: number; net: number };
  counts: { customers: number; suppliers: number };
  items: LedgerPerson[];
}

export interface LedgerDashboardSummary {
  toReceive: number;
  toGive: number;
  net: number;
  overdueCount: number;
  overdueAmount: number;
  upcomingCount: number;
  upcomingAmount: number;
}
