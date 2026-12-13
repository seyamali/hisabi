import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error';
import { bdPhoneValidator } from '../../../core/utils/phone';

type Lang = 'en' | 'bn';

const COPY = {
  en: {
    heading: 'Create your account',
    subtext: 'Takes less than a minute.',
    nameLabel: 'Full name',
    namePlaceholder: 'Rahim Ahmed',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'Phone',
    phoneOptional: '(optional)',
    phonePlaceholder: '1712345678',
    phoneError: 'Enter a valid Bangladeshi mobile number.',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 8 characters',
    strengthHints: [
      'Use 8 or more characters with a number.',
      'Weak. Add more characters or a number.',
      'Fair. Add a number or uppercase letter.',
      'Good. Strong enough for your ledger.',
      'Strong. Your account is well protected.',
    ],
    createAccount: 'Create account',
    termsPrefix: 'By continuing you agree to the',
    terms: 'Terms',
    and: 'and',
    privacyPolicy: 'Privacy policy',
    verifyNote: "We'll email you a link to verify your account.",
    alreadyHave: 'Already have an account?',
    signIn: 'Sign in',
    checkEmailTitle: 'Check your email to verify',
    checkEmailDesc: 'We sent a verification link to',
    backToSignIn: 'Back to Sign in',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  bn: {
    heading: 'অ্যাকাউন্ট তৈরি করুন',
    subtext: 'এক মিনিটেরও কম সময় লাগবে।',
    nameLabel: 'পূর্ণ নাম',
    namePlaceholder: 'রহিম আহমেদ',
    emailLabel: 'ইমেইল',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'ফোন',
    phoneOptional: '(ঐচ্ছিক)',
    phonePlaceholder: '1712345678',
    phoneError: 'সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'কমপক্ষে ৮ অক্ষর',
    strengthHints: [
      'কমপক্ষে ৮ অক্ষর ও একটি সংখ্যা ব্যবহার করুন।',
      'দুর্বল। আরও অক্ষর বা সংখ্যা যোগ করুন।',
      'মোটামুটি। একটি সংখ্যা বা বড় হাতের অক্ষর দিন।',
      'ভালো। আপনার হিসাবের জন্য নিরাপদ।',
      'শক্তিশালী পাসওয়ার্ড।',
    ],
    createAccount: 'অ্যাকাউন্ট তৈরি করুন',
    termsPrefix: 'চালিয়ে গেলে আপনি সম্মত হচ্ছেন',
    terms: 'শর্তাবলী',
    and: 'ও',
    privacyPolicy: 'গোপনীয়তা নীতিতে',
    verifyNote: 'অ্যাকাউন্ট যাচাই করতে আমরা আপনাকে একটি ইমেইল লিংক পাঠাব।',
    alreadyHave: 'আগে থেকেই অ্যাকাউন্ট আছে?',
    signIn: 'সাইন ইন',
    checkEmailTitle: 'আপনার ইমেইল চেক করুন',
    checkEmailDesc: 'আমরা ভেরিফিকেশন লিংক পাঠিয়েছি',
    backToSignIn: 'সাইন ইন-এ ফিরে যান',
    showPassword: 'পাসওয়ার্ড দেখুন',
    hidePassword: 'পাসওয়ার্ড লুকান',
  },
} as const;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly lang = signal<Lang>('en');
  readonly t = computed(() => COPY[this.lang()]);
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly registered = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [bdPhoneValidator]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly passwordStrength = signal(0);

  constructor() {
    this.form.controls.password.valueChanges.subscribe((val) => {
      this.passwordStrength.set(this.computeStrength(val));
    });
  }

  private computeStrength(pw: string): number {
    if (!pw) return 0;
    let score = 1;
    if (pw.length >= 8) score++;
    if (/\d/.test(pw)) score++;
    if (pw.length >= 12 || /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
    return pw.length < 8 ? Math.min(score, 2) : score;
  }

  setLang(next: Lang): void {
    this.lang.set(next);
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name.trim(),
      email: raw.email.trim(),
      password: raw.password,
      ...(raw.phone.trim() ? { phone: raw.phone.trim() } : {}),
    };

    this.auth.register(payload).subscribe({
      next: () => {
        this.loading.set(false);
        this.registered.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Registration failed'));
      },
    });
  }
}
