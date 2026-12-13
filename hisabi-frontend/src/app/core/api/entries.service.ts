import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { LedgerEntry } from './models';

export interface EntryPayload {
  gave?: number;
  received?: number;
  note?: string;
  date?: string;
  dueDate?: string | null;
}

@Injectable({ providedIn: 'root' })
export class EntriesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}`;

  create(personId: string, payload: EntryPayload): Observable<{ entry: LedgerEntry; personBalance: number }> {
    return this.http.post<{ entry: LedgerEntry; personBalance: number }>(
      `${this.baseUrl}/people/${personId}/entries`,
      payload,
    );
  }

  update(entryId: string, payload: EntryPayload): Observable<{ entry: LedgerEntry; personBalance: number }> {
    return this.http.patch<{ entry: LedgerEntry; personBalance: number }>(
      `${this.baseUrl}/entries/${entryId}`,
      payload,
    );
  }

  delete(entryId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/entries/${entryId}`);
  }
}
