import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';
import { ForgotPasswordComponent } from './forgot-password';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let component: ForgotPasswordComponent;
  let profileApiMock: { requestPasswordReset: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    profileApiMock = {
      requestPasswordReset: vi.fn().mockReturnValue(
        of({
          success: true,
          message: 'ok',
          code: 'SUCCESS',
          data: {
            emailDeliveryConfigured: false,
            emailSent: false,
            notice: 'Email delivery (SMTP) is not configured in this local environment, so no email was sent.',
          },
        })
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: ProfileApiService, useValue: profileApiMock },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('requires valid email and displays non-deceptive notice when SMTP is unconfigured', () => {
    component.onSubmit();
    expect(profileApiMock.requestPasswordReset).not.toHaveBeenCalled();

    component.form.setValue({ emailId: 'testadmin@tapaxe.local' });
    component.onSubmit();
    fixture.detectChanges();

    expect(profileApiMock.requestPasswordReset).toHaveBeenCalledWith('testadmin@tapaxe.local');
    expect(component.submissionResult()?.emailDeliveryConfigured).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Email Delivery Not Configured');
  });
});
