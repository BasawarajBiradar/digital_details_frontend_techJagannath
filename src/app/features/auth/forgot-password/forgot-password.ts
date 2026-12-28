import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { ForgotPasswordResponse, ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatIconModule],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly profileApi = inject(ProfileApiService);
  private readonly toast = inject(ToastService);

  readonly isLoading = signal(false);
  readonly submissionResult = signal<ForgotPasswordResponse | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.group({
    emailId: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
  });

  get emailId() {
    return this.form.controls.emailId;
  }

  onSubmit(): void {
    if (this.isLoading()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const email = (this.emailId.value ?? '').trim();
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.profileApi
      .requestPasswordReset(email)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (res) => {
          this.submissionResult.set(res.data);
          if (res.data?.emailSent) {
            this.toast.success('Reset instructions sent if the account is active.');
          }
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.errors?.[0]?.message ||
            'Unable to process password reset request right now.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        },
      });
  }
}
