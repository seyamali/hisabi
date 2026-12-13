import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PeopleService } from '../../../core/api/people.service';
import type { LedgerPerson } from '../../../core/api/models';
import { buildSmsUrl, buildWhatsAppUrl } from '../../../core/utils/contact-links';
import { formatTaka } from '../../../core/utils/money';
import { renderTemplate } from '../../../core/utils/message-templates';

@Component({
  selector: 'app-bulk-reminders',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './bulk-reminders.component.html',
  styleUrl: './bulk-reminders.component.css',
})
export class BulkRemindersComponent implements OnInit {
  private readonly peopleService = inject(PeopleService);
  readonly people = signal<LedgerPerson[]>([]);
  readonly selected = signal<Set<string>>(new Set());
  readonly overdueOnly = signal(false);

  ngOnInit() { this.load(); }
  load() {
    this.peopleService.list('', false, undefined, this.overdueOnly() ? 'overdue' : 'all').subscribe((data) => {
      this.people.set(data.items.filter((person) => person.balance > 0 && person.phone));
    });
  }
  toggle(id: string) {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selected.set(next);
  }
  send(channel: 'sms' | 'whatsapp') {
    const selectedPeople = this.people().filter((person) => this.selected().has(person.id));
    for (const person of selectedPeople) {
      const message = renderTemplate('REMINDER', 'en', {
        name: person.name,
        balance: person.balance,
        date: person.dueDate,
      });
      const url = channel === 'sms'
        ? buildSmsUrl(person.phone, message)
        : buildWhatsAppUrl(person.phone, message);
      window.open(url, '_blank');
    }
  }
  format(paisa: number) { return formatTaka(paisa); }
}
