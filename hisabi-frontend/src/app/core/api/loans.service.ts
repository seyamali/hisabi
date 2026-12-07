import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Loan, LoanStatus, LoanType, PaymentMethod, Repayment } from './models';

export interface ListLoansParams {
  type?: LoanType;
  status?: LoanStatus;
  personId?: string;
  overdue?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateLoanPayload {
  personId?: string;
  newPerson?: {
    name: string;
    phone?: string;
  };
  type: LoanType;
  amount: number;
  loanDate: string;
  dueDate?: string;
  description?: string;
}

export interface CreateRepaymentPayload {
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  note?: string;
}

@Injectable({ providedIn: 'root' })
export class LoansService {
  private readonly http = inject(HttpClient);
  private readonly loansUrl = `${environment.apiUrl}/loans`;
  private readonly repaymentsUrl = `${environment.apiUrl}/repayments`;

  list(params: ListLoansParams = {}): Observable<{ items: Loan[]; total: number; page: number }> {
    const query: Record<string, string> = {};
    if (params.type) query['type'] = params.type;
    if (params.status) query['status'] = params.status;
    if (params.personId) query['personId'] = params.personId;
    if (params.overdue) query['overdue'] = 'true';
    if (params.search?.trim()) query['search'] = params.search.trim();
    if (params.page) query['page'] = String(params.page);
    if (params.limit) query['limit'] = String(params.limit);

    return this.http.get<{ items: Loan[]; total: number; page: number }>(this.loansUrl, {
      params: query,
    });
  }

  create(payload: CreateLoanPayload): Observable<Loan> {
    return this.http
      .post<{ loan: Loan }>(this.loansUrl, payload)
      .pipe(map((res) => res.loan));
  }

  getDetail(id: string): Observable<{ loan: Loan; repayments: Repayment[] }> {
    return this.http.get<{ loan: Loan; repayments: Repayment[] }>(`${this.loansUrl}/${id}`);
  }

  update(
    id: string,
    payload: Omit<Partial<CreateLoanPayload>, 'dueDate' | 'description'> & {
      dueDate?: string | null;
      description?: string | null;
    },
  ): Observable<{ loan: Loan; repayments: Repayment[] }> {
    return this.http.put<{ loan: Loan; repayments: Repayment[] }>(`${this.loansUrl}/${id}`, payload);
  }

  cancel(id: string, reason?: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.loansUrl}/${id}/cancel`,
      reason ? { reason } : {},
    );
  }

  deleteLoan(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.loansUrl}/${id}`);
  }

  addRepayment(
    loanId: string,
    payload: CreateRepaymentPayload,
  ): Observable<{ repayment: Repayment; loanStatus: LoanStatus }> {
    return this.http.post<{ repayment: Repayment; loanStatus: LoanStatus }>(
      `${this.loansUrl}/${loanId}/repayments`,
      payload,
    );
  }

  voidRepayment(repaymentId: string, reason?: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.repaymentsUrl}/${repaymentId}/void`,
      reason ? { reason } : {},
    );
  }

  deleteRepayment(repaymentId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.repaymentsUrl}/${repaymentId}`);
  }
}
