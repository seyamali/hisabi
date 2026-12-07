export type LoanType = 'GIVEN' | 'TAKEN';
export type LoanStatus = 'ACTIVE' | 'PARTIAL' | 'PAID' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'OTHER';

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

export interface DashboardSummary {
  totalLent: number;
  totalBorrowed: number;
  totalCollected: number;
  totalRepaid: number;
  receivable: number;
  payable: number;
  netPosition: number;
  overdueCount: number;
  overdueAmount: number;
}

export interface UpcomingItem {
  loanId: string;
  person: {
    id: string;
    name: string;
    phone: string;
  };
  type: LoanType;
  outstanding: number;
  dueDate: string;
  isOverdue: boolean;
}

export interface Person {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  archived: boolean;
  totalReceivable?: number;
  totalPayable?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoanAttachment {
  url: string;
  publicId: string;
  uploadedAt: string;
}

export interface Loan {
  id: string;
  personId: string;
  person: {
    id: string;
    name: string;
    phone: string;
  };
  type: LoanType;
  amount: number;
  repaidAmount: number;
  outstanding: number;
  loanDate: string;
  dueDate?: string;
  description?: string;
  status: LoanStatus;
  isOverdue: boolean;
  attachments: LoanAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface Repayment {
  id: string;
  loanId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  note?: string;
  attachments: { url: string; publicId: string }[];
  voided: boolean;
  voidedAt?: string;
  voidReason?: string;
  createdAt: string;
}
