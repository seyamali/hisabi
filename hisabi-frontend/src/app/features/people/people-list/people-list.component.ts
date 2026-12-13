import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LedgerPerson } from '../../../core/api/models';
import { PeopleService } from '../../../core/api/people.service';
import { formatTaka } from '../../../core/utils/money';

@Component({
  selector: 'app-people-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './people-list.component.html',
  styleUrl: './people-list.component.css',
})
export class PeopleListComponent implements OnInit {
  private readonly peopleService = inject(PeopleService);
  readonly people = signal<LedgerPerson[]>([]);

  ngOnInit() { this.load(); }
  load() {
    this.peopleService.list('', true).subscribe((data) => this.people.set(data.items));
  }
  restore(id: string) {
    this.peopleService.restore(id).subscribe(() => this.load());
  }
  format(paisa: number) { return formatTaka(paisa); }
}
