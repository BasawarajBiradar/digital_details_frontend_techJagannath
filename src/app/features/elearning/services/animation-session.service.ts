import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { ProfileApiService } from '@core/services/profile-api';
import { firstValueFrom } from 'rxjs';
import {
  AnimationSessionResponse,
  MeaningfulActivityType,
} from '../models/elearning.models';
import { ElearningApiService } from './elearning-api.service';

export type AnimationUiStatus = 'IDLE' | 'ACTIVE' | 'WARNING' | 'EXPIRED';

const MEANINGFUL_TYPES = new Set<MeaningfulActivityType>([
  'USER_CLICK',
  'SEEK_SCRUB',
  'PAUSE_RESUME',
  'CHAPTER_SWITCH',
  'CONTINUE_SESSION',
  'PLAYBACK_INTERACTION',
]);

/**
 * Holds the isolated 25-minute animation-viewing token strictly in memory.
 * Never persists the token to localStorage, sessionStorage, cookies, or URLs.
 * Never alters normal portal JWT expiration or independent Driver GPS tracking.
 */
@Injectable({
  providedIn: 'root',
})
export class AnimationSessionService implements OnDestroy {
  private readonly api = inject(ElearningApiService);
  private readonly profileApi = inject(ProfileApiService);

  // Strictly in-memory token storage (NEVER web storage or console logs).
  private readonly tokenSignal = signal<string | null>(null);
  private readonly sessionSignal = signal<AnimationSessionResponse | null>(null);
  private readonly remainingSecondsSignal = signal<number>(0);
  private readonly errorMessageSignal = signal<string | null>(null);
  private readonly busySignal = signal<boolean>(false);

  private localExpiryEpochMs = 0;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private unregisterLogoutCleanup: (() => void) | null = null;

  readonly session = this.sessionSignal.asReadonly();
  readonly remainingSeconds = this.remainingSecondsSignal.asReadonly();
  readonly errorMessage = this.errorMessageSignal.asReadonly();
  readonly busy = this.busySignal.asReadonly();
  readonly hasToken = computed(() => this.tokenSignal() !== null);

  readonly uiStatus = computed<AnimationUiStatus>(() => {
    const s = this.sessionSignal();
    const token = this.tokenSignal();
    if (!s || !token) {
      return 'IDLE';
    }
    if (s.status === 'EXPIRED' || this.remainingSecondsSignal() <= 0) {
      return 'EXPIRED';
    }
    const lead = s.warningLeadSeconds > 0 ? s.warningLeadSeconds : 120;
    if (this.remainingSecondsSignal() <= lead) {
      return 'WARNING';
    }
    return 'ACTIVE';
  });

  readonly isWarningVisible = computed(() => this.uiStatus() === 'WARNING');
  readonly isExpired = computed(() => this.uiStatus() === 'EXPIRED');

  constructor() {
    this.unregisterLogoutCleanup = this.profileApi.registerLogoutCleanup(() => this.closeActiveSession());
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  async startSession(resourceId: number): Promise<AnimationSessionResponse> {
    this.busySignal.set(true);
    this.errorMessageSignal.set(null);
    try {
      const res = await firstValueFrom(this.api.startAnimationSession(resourceId));
      const data = res.data;
      if (!data?.animationSessionToken) {
        throw new Error('Animation session token missing in server response');
      }
      this.applySessionState(data, data.animationSessionToken);
      return data;
    } catch (err) {
      const parsed = this.api.parseError(err, 'Unable to start animation viewing session.');
      this.errorMessageSignal.set(parsed.message);
      throw err;
    } finally {
      this.busySignal.set(false);
    }
  }

  /**
   * Records ONLY meaningful user interaction. Passive playback events
   * (timeupdate, progress, HLS segment fetches, GPS ticks) must never call this.
   */
  async recordMeaningfulInteraction(activityType: MeaningfulActivityType): Promise<AnimationSessionResponse | null> {
    if (!MEANINGFUL_TYPES.has(activityType)) {
      return null;
    }
    const token = this.tokenSignal();
    if (!token || this.uiStatus() === 'EXPIRED') {
      return null;
    }

    this.errorMessageSignal.set(null);
    try {
      const res = await firstValueFrom(this.api.recordAnimationActivity(token, activityType));
      this.applySessionState(res.data, res.data.animationSessionToken ?? token);
      return res.data;
    } catch (err) {
      if (this.handlePotentialAnimationExpiryError(err)) {
        return null;
      }
      const parsed = this.api.parseError(err, 'Could not extend viewing session.');
      this.errorMessageSignal.set(parsed.message);
      return null;
    }
  }

  async continueSession(): Promise<AnimationSessionResponse | null> {
    return this.recordMeaningfulInteraction('CONTINUE_SESSION');
  }

  async syncCurrentSession(): Promise<AnimationSessionResponse | null> {
    const token = this.tokenSignal();
    if (!token) {
      return null;
    }
    try {
      const res = await firstValueFrom(this.api.getCurrentAnimationSession(token));
      this.applySessionState(res.data, token);
      return res.data;
    } catch (err) {
      this.handlePotentialAnimationExpiryError(err);
      return null;
    }
  }

  async reauthenticate(password: string): Promise<AnimationSessionResponse> {
    const token = this.tokenSignal();
    if (!token) {
      throw new Error('No animation viewing session is currently active');
    }
    this.busySignal.set(true);
    this.errorMessageSignal.set(null);
    try {
      const res = await firstValueFrom(this.api.reauthenticateAnimationSession(token, password));
      const updated = res.data;
      const nextToken = updated.animationSessionToken ?? token;
      this.applySessionState(updated, nextToken);
      return updated;
    } catch (err) {
      const parsed = this.api.parseError(err, 'Verification failed. Please check your password.');
      this.errorMessageSignal.set(parsed.message);
      throw err;
    } finally {
      this.busySignal.set(false);
    }
  }

  async closeActiveSession(): Promise<void> {
    const token = this.tokenSignal();
    this.clearMemoryState();
    if (!token || !this.profileApi.isAuthenticated()) {
      return;
    }
    try {
      await firstValueFrom(this.api.closeAnimationSession(token));
    } catch {
      // Best-effort close on unmount/logout; local memory state is already cleared.
    }
  }

  /**
   * Detects expired/invalid animation-session errors WITHOUT terminating
   * the student's normal TAPAXE portal JWT or interfering with GPS.
   */
  handlePotentialAnimationExpiryError(err: unknown): boolean {
    const parsed = this.api.parseError(err);
    const isAnimExpired =
      parsed.errorCode === 'ANIMATION_SESSION_EXPIRED' ||
      (parsed.status === 401 && parsed.message.toLowerCase().includes('animation'));
    if (!isAnimExpired) {
      return false;
    }
    this.markLocallyExpired(parsed.message);
    return true;
  }

  markLocallyExpired(reason = 'Your 25-minute animation viewing session timed out due to inactivity.'): void {
    this.stopTicker();
    this.remainingSecondsSignal.set(0);
    const current = this.sessionSignal();
    if (current) {
      this.sessionSignal.set({
        ...current,
        status: 'EXPIRED',
        remainingSeconds: 0,
      });
    }
    this.errorMessageSignal.set(reason);
  }

  clearMemoryState(): void {
    this.stopTicker();
    this.tokenSignal.set(null);
    this.sessionSignal.set(null);
    this.remainingSecondsSignal.set(0);
    this.errorMessageSignal.set(null);
    this.localExpiryEpochMs = 0;
  }

  private applySessionState(response: AnimationSessionResponse, token: string): void {
    this.tokenSignal.set(token);
    this.sessionSignal.set(response);
    const remaining = Math.max(0, Math.floor(response.remainingSeconds ?? 0));
    this.remainingSecondsSignal.set(remaining);
    this.localExpiryEpochMs = Date.now() + remaining * 1000;

    if (response.status === 'EXPIRED' || remaining <= 0) {
      this.markLocallyExpired();
    } else {
      this.startTicker();
    }
  }

  private startTicker(): void {
    this.stopTicker();
    this.countdownTimer = setInterval(() => {
      const nextRemaining = Math.max(0, Math.ceil((this.localExpiryEpochMs - Date.now()) / 1000));
      this.remainingSecondsSignal.set(nextRemaining);
      if (nextRemaining <= 0) {
        this.markLocallyExpired();
      }
    }, 1000);
  }

  private stopTicker(): void {
    if (this.countdownTimer !== null) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.stopTicker();
    this.unregisterLogoutCleanup?.();
    this.unregisterLogoutCleanup = null;
  }
}
