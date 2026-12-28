import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';
import { ResetPasswordComponent } from './reset-password';

describe('ResetPasswordComponent', () => {
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let component: ResetPasswordComponent;
  let profileApiMock: {
    validateResetToken: ReturnType<typeof vi.fn>;
    resetPassword: ReturnType<typeof vi.fn>;
  };

  async function setupWithToken(token: string | null) {
    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) } },
        },
        { provide: ProfileApiService, useValue: profileApiMock },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  beforeEach(() => {
    profileApiMock = {
      validateResetToken: vi.fn().mockReturnValue(of({ success: true, data: { valid: true, expiresAt: '2026-12-16T13:00:00' } })),
      resetPassword: vi.fn().mockReturnValue(of({ success: true, data: true })),
    };
  });

  it('validates token from query params, enforces matching passwords, and submits reset', async () => {
    await setupWithToken('secure-token-xyz');

    expect(profileApiMock.validateResetToken).toHaveBeenCalledWith('secure-token-xyz');
    expect(component.tokenVerified()).toBe(true);

    component.form.patchValue({ newPassword: 'NewPassword@123', confirmPassword: 'Mismatch@123' });
    expect(component.form.hasError('passwordMismatch')).toBe(true);

    component.form.patchValue({ newPassword: 'NewPassword@123', confirmPassword: 'NewPassword@123' });
    component.onSubmit();
    fixture.detectChanges();

    expect(profileApiMock.resetPassword).toHaveBeenCalledWith({
      token: 'secure-token-xyz',
      newPassword: 'NewPassword@123',
      confirmPassword: 'NewPassword@123',
    });
    expect(component.resetSucceeded()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Password Updated');
  });

  it('displays error panel when reset token is invalid or expired', async () => {
    profileApiMock.validateResetToken.mockReturnValue(
      throwError(() => ({ status: 400, error: { message: 'This password reset link is invalid or has expired.' } }))
    );

    await setupWithToken('bad-token');
    fixture.detectChanges();

    expect(component.tokenInvalidError()).toContain('invalid or has expired');
    expect(fixture.nativeElement.textContent).toContain('Invalid or Expired Link');
  });
});
