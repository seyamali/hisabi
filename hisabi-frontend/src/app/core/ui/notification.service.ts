import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface ActiveConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;

  readonly toasts = signal<ToastItem[]>([]);
  readonly loadingMessage = signal<string | null>(null);
  readonly activeConfirm = signal<ActiveConfirm | null>(null);

  success(message: string, durationMs = 3200): void {
    this.pushToast('success', message, durationMs);
  }

  info(message: string, durationMs = 3200): void {
    this.pushToast('info', message, durationMs);
  }

  warning(message: string, durationMs = 4000): void {
    this.pushToast('warning', message, durationMs);
  }

  error(message: string, durationMs = 4500): void {
    this.pushToast('error', message, durationMs);
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  showLoading(message = 'Loading...'): void {
    this.loadingMessage.set(message);
  }

  hideLoading(): void {
    this.loadingMessage.set(null);
  }

  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.activeConfirm.set({ ...options, resolve });
    });
  }

  resolveConfirm(result: boolean): void {
    const current = this.activeConfirm();
    if (!current) return;
    this.activeConfirm.set(null);
    current.resolve(result);
  }

  private pushToast(kind: ToastKind, message: string, durationMs: number): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, kind, message }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismissToast(id), durationMs);
    }
  }
}
