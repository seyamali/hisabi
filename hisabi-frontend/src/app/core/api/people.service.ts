import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Person } from './models';

export interface CreatePersonPayload {
  name: string;
  phone: string;
  email?: string;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/people`;

  list(search = '', archived = false): Observable<Person[]> {
    const params: Record<string, string> = { archived: String(archived) };
    if (search.trim()) params['search'] = search.trim();
    return this.http
      .get<{ items: Person[] }>(this.baseUrl, { params })
      .pipe(map((res) => res.items));
  }

  create(payload: CreatePersonPayload): Observable<Person> {
    return this.http
      .post<{ person: Person }>(this.baseUrl, payload)
      .pipe(map((res) => res.person));
  }

  getById(id: string): Observable<{ person: Person; loansCount: number }> {
    return this.http.get<{ person: Person; loansCount: number }>(`${this.baseUrl}/${id}`);
  }

  update(id: string, payload: Partial<CreatePersonPayload>): Observable<Person> {
    return this.http
      .put<{ person: Person }>(`${this.baseUrl}/${id}`, payload)
      .pipe(map((res) => res.person));
  }

  archive(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  restore(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/${id}/restore`, {});
  }
}
