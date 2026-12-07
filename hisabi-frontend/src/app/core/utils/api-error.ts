import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorResponse } from '../api/models';

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as Partial<ApiErrorResponse> | null;
    if (body?.error?.message) {
      return body.error.message;
    }
    if (err.status === 0) {
      return 'Unable to reach server. Please check your connection.';
    }
  }
  return fallback;
}
