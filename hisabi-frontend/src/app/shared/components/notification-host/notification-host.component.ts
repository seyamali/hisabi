import { Component, inject } from '@angular/core';
import { NotificationService, type ToastKind } from '../../../core/ui/notification.service';

@Component({
  selector: 'app-notification-host',
  standalone: true,
  templateUrl: './notification-host.component.html',
  styleUrl: './notification-host.component.css',
})
export class NotificationHostComponent {
  readonly notify = inject(NotificationService);

  toastClass(kind: ToastKind): string {
    if (kind === 'success') {
      return 'border-[#1F5A41]/30 bg-[#E1EBDD] text-[#1F5A41]';
    }
    if (kind === 'warning') {
      return 'border-[#B8924A]/45 bg-[#F3E6C8] text-[#5E4310]';
    }
    if (kind === 'error') {
      return 'border-[#8E3524]/30 bg-[#F1DDD6] text-[#8E3524]';
    }
    return 'border-[#D5CCB8] bg-[#FBF8F2] text-[#0F2A24]';
  }
}
