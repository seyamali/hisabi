import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { LedgerPerson, PeopleListResponse } from './models';

export interface CreatePersonPayload {
  name: string;
  phone?: string;
  type: 'CUSTOMER' | 'SUPPLIER';
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/people`;

  list(
    search = '',
    archived = false,
    type?: 'CUSTOMER' | 'SUPPLIER',
    status: 'all' | 'overdue' | 'upcoming' | 'settled' = 'all',
  ): Observable<PeopleListResponse> {
    const params: Record<string, string> = { archived: String(archived) };
    if (search.trim()) params['search'] = search.trim();
    if (type) params['type'] = type;
    params['status'] = status;
    return this.http.get<PeopleListResponse>(this.baseUrl, { params });
  }

  create(payload: CreatePersonPayload): Observable<LedgerPerson> {
    return this.http
      .post<{ person: LedgerPerson }>(this.baseUrl, payload)
      .pipe(map((res) => res.person));
  }

  getById(id: string): Observable<{ person: LedgerPerson; entries: import('./models').LedgerEntry[] }> {
    return this.http.get<{ person: LedgerPerson; entries: import('./models').LedgerEntry[] }>(`${this.baseUrl}/${id}`);
  }

  update(id: string, payload: Partial<CreatePersonPayload & { dueDate: string | null }>): Observable<LedgerPerson> {
    return this.http
      .patch<{ person: LedgerPerson }>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.person));
  }

  archive(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/${id}/archive`, {});
  }

  restore(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/${id}/restore`, {});
  }
}
