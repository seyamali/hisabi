import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { LedgerDashboardSummary, LedgerPerson } from './models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard`;

  getSummary(): Observable<LedgerDashboardSummary> {
    return this.http.get<LedgerDashboardSummary>(`${this.baseUrl}/summary`);
  }

  getUpcoming(days = 14): Observable<LedgerPerson[]> {
    return this.http
      .get<{ items: LedgerPerson[] }>(`${this.baseUrl}/upcoming`, {
        params: { days: String(days) },
      })
      .pipe(map((res) => res.items));
  }

  getOverdue(): Observable<LedgerPerson[]> {
    return this.http
      .get<{ items: LedgerPerson[] }>(`${this.baseUrl}/overdue`)
      .pipe(map((res) => res.items));
  }
}
