import { Component, computed, DestroyRef, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import { TimeoutError, finalize, timeout } from 'rxjs';
import { LoginPayload, ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';

const LOGIN_TIMEOUT_MS = 15000;
const MOBILE_BREAKPOINT_PX = 768;

function normalizeMobileCandidate(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  let digits = cleaned;
  if (digits.startsWith('+91') && digits.length === 13) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return /^[0-9]{10}$/.test(digits) ? digits : null;
}

function emailOrMobileValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';
  if (!value) {
    return null;
  }
  if (!value.includes('@') && normalizeMobileCandidate(value)) {
    return null;
  }
  return Validators.email(control) ? { email: true } : null;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatInputModule,
    MatFormFieldModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {
  private readonly destroyRef = inject(DestroyRef);
  private focusOutTimer: ReturnType<typeof setTimeout> | null = null;
  private pandaBlurTimer: ReturnType<typeof setTimeout> | null = null;
  private scrollTimer: ReturnType<typeof setTimeout> | null = null;
  private baselineHeight = typeof window !== 'undefined' ? window.innerHeight : 0;

  @ViewChild('authFormEl') authFormEl?: ElementRef<HTMLFormElement>;
  @ViewChild('passwordInputEl') passwordInputEl?: ElementRef<HTMLInputElement>;

  loginForm: FormGroup;
  private readonly hidePasswordSignal = signal(true);
  get hidePassword(): boolean {
    return this.hidePasswordSignal();
  }
  set hidePassword(value: boolean) {
    this.hidePasswordSignal.set(value);
  }

  readonly isLoading = signal(false);
  readonly isKeyboardOpen = signal(false);
  readonly focusedField = signal<'none' | 'identifier' | 'password'>('none');
  readonly pandaState = computed<'idle' | 'looking' | 'hiding' | 'peeking'>(() => {
    const field = this.focusedField();
    if (field === 'identifier') {
      return 'looking';
    }
    if (field === 'password') {
      return this.hidePasswordSignal() ? 'hiding' : 'peeking';
    }
    return 'idle';
  });

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private profileApi: ProfileApiService,
    private toast: ToastService
  ) {
    this.loginForm = this.fb.group({
      emailId: ['', [Validators.required, emailOrMobileValidator]],
      password: ['', [Validators.required, Validators.minLength(8)]]
    });

    this.registerKeyboardListeners();
  }

  get emailId() { return this.loginForm.get('emailId')!; }
  get password() { return this.loginForm.get('password')!; }

  onFieldFocus(field: 'identifier' | 'password') {
    if (this.pandaBlurTimer) {
      clearTimeout(this.pandaBlurTimer);
      this.pandaBlurTimer = null;
    }
    this.focusedField.set(field);
  }

  onFieldBlur() {
    if (this.pandaBlurTimer) {
      clearTimeout(this.pandaBlurTimer);
    }
    this.pandaBlurTimer = setTimeout(() => {
      if (typeof document === 'undefined') {
        this.focusedField.set('none');
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      if (active?.id === 'login-email') {
        this.focusedField.set('identifier');
      } else if (active?.id === 'login-password' || active?.classList.contains('toggle-password-btn')) {
        this.focusedField.set('password');
      } else {
        this.focusedField.set('none');
      }
    }, 60);
  }

  onTogglePasswordMouseDown(event: MouseEvent) {
    // Keep focus on the password field so Panda transitions cleanly without blur/focus flicker
    event.preventDefault();
  }

  togglePasswordVisibility() {
    this.hidePassword = !this.hidePassword;
    if (this.focusedField() !== 'password') {
      this.focusedField.set('password');
    }
    this.passwordInputEl?.nativeElement.focus({ preventScroll: true });
  }

  onFormFocusIn(event: FocusEvent) {
    if (typeof window === 'undefined' || window.innerWidth > MOBILE_BREAKPOINT_PX) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA')) {
      return;
    }

    if (this.focusOutTimer) {
      clearTimeout(this.focusOutTimer);
      this.focusOutTimer = null;
    }

    this.isKeyboardOpen.set(true);

    if (this.scrollTimer) {
      clearTimeout(this.scrollTimer);
    }
    this.scrollTimer = setTimeout(() => {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 120);
  }

  onFormFocusOut() {
    if (typeof window === 'undefined' || window.innerWidth > MOBILE_BREAKPOINT_PX) {
      return;
    }

    if (this.focusOutTimer) {
      clearTimeout(this.focusOutTimer);
    }

    // Keep layout steady while switching directly between email, password, or visibility toggle
    this.focusOutTimer = setTimeout(() => {
      const form = this.authFormEl?.nativeElement;
      const active = document.activeElement;
      if (!form || !active || !form.contains(active)) {
        this.isKeyboardOpen.set(false);
      }
    }, 80);
  }

  private registerKeyboardListeners() {
    if (typeof window === 'undefined' || !window.visualViewport) {
      return;
    }

    const vv = window.visualViewport;
    const onResize = () => {
      if (window.innerWidth > MOBILE_BREAKPOINT_PX) {
        this.isKeyboardOpen.set(false);
        return;
      }
      if (vv.height > this.baselineHeight) {
        this.baselineHeight = vv.height;
      }
      const heightReduced = this.baselineHeight - vv.height > 140;
      if (!heightReduced && !this.hasFocusedInput()) {
        this.isKeyboardOpen.set(false);
      } else if (heightReduced) {
        this.isKeyboardOpen.set(true);
      }
    };

    vv.addEventListener('resize', onResize);
    this.destroyRef.onDestroy(() => {
      vv.removeEventListener('resize', onResize);
      if (this.focusOutTimer) clearTimeout(this.focusOutTimer);
      if (this.pandaBlurTimer) clearTimeout(this.pandaBlurTimer);
      if (this.scrollTimer) clearTimeout(this.scrollTimer);
    });
  }

  private hasFocusedInput(): boolean {
    const form = this.authFormEl?.nativeElement;
    const active = document.activeElement;
    return Boolean(form && active && form.contains(active) && active.tagName === 'INPUT');
  }

  onSubmit() {
    if (this.isLoading()) {
      return;
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.focusedField.set('none');
    this.isKeyboardOpen.set(false);
    this.isLoading.set(true);

    const rawIdentifier = String(this.loginForm.value.emailId ?? '').trim();
    const normalizedMobile = !rawIdentifier.includes('@')
      ? normalizeMobileCandidate(rawIdentifier)
      : null;

    const payload: LoginPayload = normalizedMobile
      ? { mobileNumber: normalizedMobile, password: this.loginForm.value.password }
      : { emailId: rawIdentifier, password: this.loginForm.value.password };

    this.profileApi
      .login(payload)
      .pipe(
        timeout(LOGIN_TIMEOUT_MS),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (res) => {
          localStorage.setItem('token', res.data.token);
          const normalizedRole = res.data.role?.trim().toLowerCase() ?? '';
          localStorage.setItem('role', normalizedRole);
          this.profileApi.notifySessionUpdated?.();
          switch (normalizedRole) {
            case 'tapex admin':
              this.router.navigate(['tapaxe-admin-dashboard']);
              break;
            case 'school admin':
              this.router.navigate(['school-admin-dashboard']);
              break;
            case 'student':
              this.router.navigate(['student-dashboard']);
              break;
            case 'teacher':
              this.router.navigate(['teacher-dashboard']);
              break;
            case 'driver':
              this.router.navigate(['driver/bus-tracking']);
              break;
            default:
              this.toast.error('Your account role is not supported.');
          }
        },
        error: (err) => {
          this.toast.error(this.resolveLoginErrorMessage(err));
        }
      });
  }

  private resolveLoginErrorMessage(err: any): string {
    if (err instanceof TimeoutError || err?.name === 'TimeoutError') {
      return 'Login request timed out. Please check your connection and try again.';
    }

    if (err?.status === 0) {
      return 'Unable to reach the server. Please check your connection and try again.';
    }

    if (typeof err?.status === 'number' && err.status >= 500) {
      return 'Server error occurred. Please try again later.';
    }

    const backendMessage =
      (typeof err?.error?.message === 'string' && err.error.message.trim()) ||
      (typeof err?.error?.data?.message === 'string' && err.error.data.message.trim()) ||
      '';

    if (backendMessage) {
      return backendMessage;
    }

    if (err?.status === 400 || err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return 'Invalid email or password. Please try again.';
    }

    return 'Unable to sign in right now. Please try again.';
  }
}