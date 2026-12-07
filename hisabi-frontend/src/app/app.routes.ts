import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'verify-email',
    loadComponent: () =>
      import('./features/auth/verify-email/verify-email.component').then(
        (m) => m.VerifyEmailComponent,
      ),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: 'reset-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent,
      ),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'loans',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/loans/loan-list/loan-list.component').then((m) => m.LoanListComponent),
  },
  {
    path: 'loans/new',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/loans/loan-form/loan-form.component').then((m) => m.LoanFormComponent),
  },
  {
    path: 'loans/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/loans/loan-detail/loan-detail.component').then(
        (m) => m.LoanDetailComponent,
      ),
  },
  {
    path: 'loans/:id/edit',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/loans/loan-form/loan-form.component').then((m) => m.LoanFormComponent),
  },
  {
    path: 'people',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/people/people-list/people-list.component').then(
        (m) => m.PeopleListComponent,
      ),
  },
  {
    path: 'people/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/people/person-detail/person-detail.component').then(
        (m) => m.PersonDetailComponent,
      ),
  },
  {
    path: 'reports',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/reports/reports.component').then((m) => m.ReportsComponent),
  },
  {
    path: 'settings',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: 'settings/change-password',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/change-password/change-password.component').then(
        (m) => m.ChangePasswordComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
