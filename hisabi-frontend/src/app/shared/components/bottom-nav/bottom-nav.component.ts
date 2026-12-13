import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../../core/i18n/t.pipe';

export type NavTab = 'home' | 'reports' | 'reminders' | 'settings';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, TPipe],
  templateUrl: './bottom-nav.component.html',
  styleUrl: './bottom-nav.component.css',
})
export class BottomNavComponent {
  readonly active = input<NavTab>('home');
  readonly addPerson = output<void>();
}
