import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { LoginComponent } from './login';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let profileApiMock: { login: ReturnType<typeof vi.fn> };
  let toastMock: { error: ReturnType<typeof vi.fn>; success: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    profileApiMock = { login: vi.fn() };
    toastMock = { error: vi.fn(), success: vi.fn(), info: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: ProfileApiService, useValue: profileApiMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function fillValidCredentials() {
    component.loginForm.setValue({
      emailId: 'user@school.edu',
      password: 'Password123',
    });
  }

  it('should create with isLoading false', () => {
    expect(component).toBeTruthy();
    expect(component.isLoading()).toBe(false);
  });

  it('should prevent duplicate submissions while request is in flight and update button DOM', async () => {
    const response$ = new Subject<{ data: { token: string; role: string } }>();
    profileApiMock.login.mockReturnValue(response$.asObservable());

    fillValidCredentials();
    component.onSubmit();
    await fixture.whenStable();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.submit-btn');
    expect(component.isLoading()).toBe(true);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Authenticating...');

    // Attempt duplicate submission
    component.onSubmit();
    expect(profileApiMock.login).toHaveBeenCalledTimes(1);

    response$.next({ data: { token: 'jwt-token-123', role: 'Student' } });
    response$.complete();
    await fixture.whenStable();

    expect(component.isLoading()).toBe(false);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toContain('Sign In to Account');
  });

  it('should store JWT, navigate by role, and reset isLoading on success', () => {
    const roleRoutes: Array<[string, string]> = [
      ['Tapex Admin', 'tapaxe-admin-dashboard'],
      ['School Admin', 'school-admin-dashboard'],
      ['Student', 'student-dashboard'],
      ['Teacher', 'teacher-dashboard'],
      ['Driver', 'driver/bus-tracking'],
    ];

    for (const [role, route] of roleRoutes) {
      profileApiMock.login.mockReturnValue(of({ data: { token: `tok-${role}`, role } }));
      fillValidCredentials();

      component.onSubmit();

      expect(localStorage.getItem('token')).toBe(`tok-${role}`);
      expect(router.navigate).toHaveBeenCalledWith([route]);
      expect(component.isLoading()).toBe(false);
    }
  });

  it('should surface backend invalid credential message and reset button state', async () => {
    const err = new HttpErrorResponse({
      status: 404,
      error: { success: false, message: 'Invalid email id', code: '401' },
    });
    profileApiMock.login.mockReturnValue(throwError(() => err));

    fillValidCredentials();
    component.onSubmit();
    await fixture.whenStable();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.submit-btn');
    expect(toastMock.error).toHaveBeenCalledWith('Invalid email id');
    expect(component.isLoading()).toBe(false);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toContain('Sign In to Account');
  });

  it('should fallback to invalid credentials message for 401 without body message', () => {
    const err = new HttpErrorResponse({ status: 401, error: null });
    profileApiMock.login.mockReturnValue(throwError(() => err));

    fillValidCredentials();
    component.onSubmit();

    expect(toastMock.error).toHaveBeenCalledWith('Invalid email or password. Please try again.');
    expect(component.isLoading()).toBe(false);
  });

  it('should report network failure cleanly when HTTP status is 0', () => {
    const err = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });
    profileApiMock.login.mockReturnValue(throwError(() => err));

    fillValidCredentials();
    component.onSubmit();

    expect(toastMock.error).toHaveBeenCalledWith(
      'Unable to reach the server. Please check your connection and try again.'
    );
    expect(component.isLoading()).toBe(false);
  });

  it('should report server error cleanly when HTTP status is 5xx', () => {
    const err = new HttpErrorResponse({
      status: 503,
      error: { message: 'Service Unavailable' },
    });
    profileApiMock.login.mockReturnValue(throwError(() => err));

    fillValidCredentials();
    component.onSubmit();

    expect(toastMock.error).toHaveBeenCalledWith('Server error occurred. Please try again later.');
    expect(component.isLoading()).toBe(false);
  });

  it('should time out hanging login requests after 15s and reset isLoading', () => {
    vi.useFakeTimers();
    const hanging$ = new Subject<{ data: { token: string; role: string } }>();
    profileApiMock.login.mockReturnValue(hanging$.asObservable());

    fillValidCredentials();
    component.onSubmit();

    expect(component.isLoading()).toBe(true);

    vi.advanceTimersByTime(15000);

    expect(toastMock.error).toHaveBeenCalledWith(
      'Login request timed out. Please check your connection and try again.'
    );
    expect(component.isLoading()).toBe(false);
  });

  it('should send mobileNumber payload for 10-digit driver login and navigate to driver portal', () => {
    profileApiMock.login.mockReturnValue(of({ data: { token: 'drv-jwt', role: 'Driver' } }));

    component.loginForm.setValue({
      emailId: '+91 98765-43210',
      password: 'Password123',
    });
    component.onSubmit();

    expect(profileApiMock.login).toHaveBeenCalledWith({
      mobileNumber: '9876543210',
      password: 'Password123',
    });
    expect(localStorage.getItem('token')).toBe('drv-jwt');
    expect(localStorage.getItem('role')).toBe('driver');
    expect(router.navigate).toHaveBeenCalledWith(['driver/bus-tracking']);
  });

  it('renders centered single-column login card with animated panda mascot and no promotional side panel', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.login-card')).not.toBeNull();
    expect(el.querySelector('.mascot-wrapper svg.mascot-svg')).not.toBeNull();
    expect(el.querySelector('aside.illustration-panel')).toBeNull();
    const forgotLink = el.querySelector<HTMLAnchorElement>('a.forgot-link');
    expect(forgotLink).not.toBeNull();
    expect(forgotLink?.getAttribute('href')).toContain('/forgot-password');

    const idLabel = el.querySelector<HTMLLabelElement>('label[for="login-email"]');
    const idInput = el.querySelector<HTMLInputElement>('#login-email');
    expect(idLabel?.textContent?.trim()).toBe('User ID or Email Address');
    expect(idInput?.placeholder).toBe('Enter your User ID or Email Address');
  });

  it('animates panda states cleanly across identifier focus, password focus, visibility toggle, and blur', () => {
    const el = fixture.nativeElement as HTMLElement;
    const card = el.querySelector('.login-card')!;
    const svg = el.querySelector('.mascot-svg')!;
    const idInput = el.querySelector<HTMLInputElement>('#login-email')!;
    const pwInput = el.querySelector<HTMLInputElement>('#login-password')!;
    const toggleBtn = el.querySelector<HTMLButtonElement>('.toggle-password-btn')!;

    expect(component.pandaState()).toBe('idle');
    expect(svg.getAttribute('data-panda')).toBe('idle');

    idInput.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.pandaState()).toBe('looking');
    expect(card.classList.contains('is-panda-looking')).toBe(true);

    pwInput.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(component.pandaState()).toBe('hiding');
    expect(card.classList.contains('is-panda-hiding')).toBe(true);

    toggleBtn.click();
    fixture.detectChanges();
    expect(component.hidePassword).toBe(false);
    expect(component.pandaState()).toBe('peeking');
    expect(card.classList.contains('is-panda-peeking')).toBe(true);

    toggleBtn.click();
    fixture.detectChanges();
    expect(component.hidePassword).toBe(true);
    expect(component.pandaState()).toBe('hiding');

    vi.useFakeTimers();
    pwInput.blur();
    pwInput.dispatchEvent(new FocusEvent('blur'));
    vi.advanceTimersByTime(80);
    fixture.detectChanges();
    expect(component.pandaState()).toBe('idle');
  });
});
