import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export interface LoginPayload {
  emailId?: string;
  mobileNumber?: string;
  password: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  code: string;
  data: T;
}

export interface ForgotPasswordResponse {
  emailDeliveryConfigured: boolean;
  emailSent: boolean;
  notice: string;
}

export interface ResetTokenValidationResponse {
  valid: boolean;
  expiresAt: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

@Injectable({ providedIn: 'root' })
export class ProfileApiService {
  private readonly baseUrl = environment.apiUrl;
  private readonly router = inject(Router);
  private readonly logoutCleanups = new Set<() => Promise<void> | void>();

  readonly authVersion = signal(0);

  constructor(private http: HttpClient) {}

  login(payload: LoginPayload): Observable<{ data: { token: string; role: string } }> {
    return this.http.post<{ data: { token: string; role: string } }>(
      `${this.baseUrl}/auth/login`,
      payload
    );
  }

  requestPasswordReset(emailId: string): Observable<ApiEnvelope<ForgotPasswordResponse>> {
    return this.http.post<ApiEnvelope<ForgotPasswordResponse>>(
      `${this.baseUrl}/auth/forgot-password`,
      { emailId }
    );
  }

  validateResetToken(token: string): Observable<ApiEnvelope<ResetTokenValidationResponse>> {
    return this.http.get<ApiEnvelope<ResetTokenValidationResponse>>(
      `${this.baseUrl}/auth/reset-password/validate`,
      { params: { token } }
    );
  }

  resetPassword(payload: ResetPasswordPayload): Observable<ApiEnvelope<boolean>> {
    return this.http.post<ApiEnvelope<boolean>>(
      `${this.baseUrl}/auth/reset-password`,
      payload
    );
  }

  getToken(): string | null {
    return typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  }

  getRole(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    const raw = localStorage.getItem('role');
    return raw ? raw.trim().toLowerCase() : null;
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) {
      return false;
    }
    const expMs = this.decodeJwtExpiryMs(token);
    if (expMs !== null && expMs <= Date.now()) {
      this.clearSession();
      return false;
    }
    return true;
  }

  hasAnyRole(allowedRoles: readonly string[]): boolean {
    if (!this.isAuthenticated()) {
      return false;
    }
    const currentRole = this.getRole();
    if (!currentRole) {
      return false;
    }
    return allowedRoles.some(r => r.trim().toLowerCase() === currentRole);
  }

  getDashboardRouteForRole(role: string | null): string {
    switch (role?.trim().toLowerCase()) {
      case 'tapex admin':
        return '/tapaxe-admin-dashboard';
      case 'school admin':
        return '/school-admin-dashboard';
      case 'student':
        return '/student-dashboard';
      case 'teacher':
        return '/teacher-dashboard';
      case 'driver':
        return '/driver/bus-tracking';
      default:
        return '/login';
    }
  }

  registerLogoutCleanup(cleanup: () => Promise<void> | void): () => void {
    this.logoutCleanups.add(cleanup);
    return () => this.logoutCleanups.delete(cleanup);
  }

  notifySessionUpdated(): void {
    this.authVersion.update(v => v + 1);
  }

  clearSession(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    this.notifySessionUpdated();
  }

  async logout(): Promise<void> {
    if (this.logoutCleanups.size > 0) {
      await Promise.allSettled(
        Array.from(this.logoutCleanups, fn => Promise.resolve().then(() => fn()))
      );
    }
    this.clearSession();
    await this.router.navigate(['/login'], { replaceUrl: true });
  }

  private decodeJwtExpiryMs(token: string): number | null {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as { exp?: number };
      return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
      return null;
    }
  }
}