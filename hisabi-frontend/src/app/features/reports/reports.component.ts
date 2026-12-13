import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import type { LedgerPerson } from '../../core/api/models';
import { PeopleService } from '../../core/api/people.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { BottomNavComponent } from '../../shared/components/bottom-nav/bottom-nav.component';
import { formatTaka } from '../../core/utils/money';

interface MonthlyReport {
  year: number;
  month: number;
  gave: number;
  received: number;
  last6Months: Array<{ year: number; month: number; gave: number; received: number }>;
  activity: Array<{ id: string; personName: string; gave: number; received: number; note: string; date: string }>;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [FormsModule, DatePipe, BottomNavComponent, TPipe],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
})
export class ReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly peopleService = inject(PeopleService);
  readonly report = signal<MonthlyReport | null>(null);
  readonly people = signal<LedgerPerson[]>([]);
  readonly month = signal(this.currentMonth());
  readonly personId = signal('');
  readonly statement = signal<{ items: Array<{ id: string; date: string; note: string; runningBalance: number }> } | null>(null);

  ngOnInit() {
    this.loadReport();
    this.peopleService.list('', false).subscribe((data) => this.people.set(data.items));
  }
  currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  setMonth(value: string) {
    this.month.set(value);
    this.loadReport();
  }
  loadReport() {
    this.http.get<MonthlyReport>(`${environment.apiUrl}/reports/monthly`, {
      params: { month: this.month() },
    }).subscribe((data) => this.report.set(data));
  }
  loadStatement(id: string) {
    this.personId.set(id);
    if (!id) { this.statement.set(null); return; }
    this.http.get<{ items: Array<{ id: string; date: string; note: string; runningBalance: number }> }>(
      `${environment.apiUrl}/reports/person/${id}/statement`,
    ).subscribe((data) => this.statement.set(data));
  }
  format(paisa: number) { return formatTaka(paisa); }
}
