import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  if (!pw || !confirm) {
    return null;
  }
  return pw === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatIconModule],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly profileApi = inject(ProfileApiService);
  private readonly toast = inject(ToastService);

  readonly validating = signal(false);
  readonly tokenVerified = signal(false);
  readonly tokenInvalidError = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly resetSucceeded = signal(false);
  readonly submitError = signal<string | null>(null);

  hideNewPassword = true;
  hideConfirmPassword = true;

  readonly form = this.fb.group(
    {
      token: ['', [Validators.required, Validators.maxLength(256)]],
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator }
  );

  ngOnInit(): void {
    const queryToken = this.route.snapshot.queryParamMap.get('token')?.trim();
    if (queryToken) {
      this.form.patchValue({ token: queryToken });
      this.verifyToken(queryToken);
    }
  }

  verifyCurrentToken(): void {
    const raw = (this.form.controls.token.value ?? '').trim();
    if (!raw) {
      this.form.controls.token.markAsTouched();
      return;
    }
    this.verifyToken(raw);
  }

  private verifyToken(token: string): void {
    this.validating.set(true);
    this.tokenInvalidError.set(null);
    this.tokenVerified.set(false);

    this.profileApi
      .validateResetToken(token)
      .pipe(finalize(() => this.validating.set(false)))
      .subscribe({
        next: () => {
          this.tokenVerified.set(true);
        },
        error: (err) => {
          this.tokenVerified.set(false);
          this.tokenInvalidError.set(
            err?.error?.message || 'This password reset token is invalid or has expired.'
          );
        },
      });
  }

  onSubmit(): void {
    if (this.submitting()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();
    this.submitting.set(true);
    this.submitError.set(null);

    this.profileApi
      .resetPassword({
        token: (raw.token ?? '').trim(),
        newPassword: raw.newPassword ?? '',
        confirmPassword: raw.confirmPassword ?? '',
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.resetSucceeded.set(true);
          this.toast.success('Password updated successfully. You can now sign in.');
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.errors?.[0]?.message ||
            'Unable to reset password. Request a new reset link and try again.';
          this.submitError.set(msg);
          this.toast.error(msg);
        },
      });
  }
}
