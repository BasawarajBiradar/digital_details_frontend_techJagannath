import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProfileApiService } from '@core/services/profile-api';
import { BUS_MAP_CONFIG } from '../bus-tracking.config';
import { DriverLocationUpdateRequest } from '../models/bus-tracking.models';
import { BusTrackingApiService } from './bus-tracking-api.service';

export type GpsTrackingMode = 'idle' | 'web-foreground';
export type GpsPermissionState = 'unknown' | 'granted' | 'denied';

const MAX_ACCURACY_METERS = 200;
const MAX_STALE_FIX_AGE_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class DriverGpsService implements OnDestroy {
  private readonly busApi = inject(BusTrackingApiService);
  private readonly profileApi = inject(ProfileApiService, { optional: true });
  private readonly unregisterLogoutCleanup = this.profileApi?.registerLogoutCleanup?.(() =>
    this.stopTracking()
  );

  readonly isTracking = signal(false);
  readonly trackingMode = signal<GpsTrackingMode>('idle');
  readonly permissionState = signal<GpsPermissionState>('unknown');
  readonly lastSentAt = signal<Date | null>(null);
  readonly lastCoordinates = signal<{
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
  } | null>(null);
  readonly gpsError = signal<string | null>(null);
  readonly networkWarning = signal<string | null>(null);

  private webWatchId: number | null = null;
  private activeBusId: number | null = null;
  private isStarting = false;
  private isSending = false;
  private lastAttemptEpochMs = 0;
  private lastRecordedEpochMs = 0;
  private onTrackingStopped?: (reason: string, requiresServerStop: boolean) => void;

  async startTracking(
    busId: number,
    onTrackingStopped?: (reason: string, requiresServerStop: boolean) => void
  ): Promise<boolean> {
    if (this.isStarting) {
      return false;
    }
    if (this.isTracking() && this.activeBusId === busId) {
      return true;
    }

    await this.stopTracking();
    this.isStarting = true;
    this.activeBusId = busId;
    this.onTrackingStopped = onTrackingStopped;
    this.gpsError.set(null);
    this.networkWarning.set(null);
    this.lastAttemptEpochMs = 0;
    this.lastRecordedEpochMs = 0;

    try {
      return await this.startWebForegroundWatcher(busId);
    } finally {
      this.isStarting = false;
    }
  }

  async stopTracking(): Promise<void> {
    if (this.webWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.webWatchId);
      this.webWatchId = null;
    }

    this.activeBusId = null;
    this.isSending = false;
    this.onTrackingStopped = undefined;
    this.isTracking.set(false);
    this.trackingMode.set('idle');
  }

  ngOnDestroy(): void {
    this.unregisterLogoutCleanup?.();
    void this.stopTracking();
  }

  private async startWebForegroundWatcher(busId: number): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.gpsError.set('Geolocation is not supported in this browser.');
      await this.stopTracking();
      return false;
    }

    if (typeof navigator.permissions?.query === 'function') {
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        if (perm.state === 'denied') {
          this.permissionState.set('denied');
          this.gpsError.set('Location permission is denied. Allow location access in your browser settings.');
          await this.stopTracking();
          return false;
        }
      } catch {
        // Proceed directly to watchPosition when browser Permissions API is unsupported
      }
    }

    this.webWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (this.activeBusId !== busId) {
          return;
        }
        this.permissionState.set('granted');
        this.gpsError.set(null);
        void this.handleCoordinateFix(busId, {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          speedMps: pos.coords.speed,
          heading: pos.coords.heading,
          accuracyMeters: pos.coords.accuracy,
          recordedAtMs: pos.timestamp || Date.now(),
        });
      },
      (err) => {
        const deniedCode = err.PERMISSION_DENIED ?? 1;
        const unavailableCode = err.POSITION_UNAVAILABLE ?? 2;
        if (err.code === deniedCode) {
          const message = 'Location permission denied. Allow location access in your browser settings.';
          this.permissionState.set('denied');
          this.gpsError.set(message);
          const callback = this.onTrackingStopped;
          void this.stopTracking().then(() => callback?.(message, true));
          return;
        }
        if (err.code === unavailableCode) {
          this.gpsError.set('GPS signal unavailable. Move to an open area or enable browser location services.');
          return;
        }
        this.gpsError.set('GPS request timed out. Retrying on next fix...');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );

    this.isTracking.set(true);
    this.trackingMode.set('web-foreground');
    return true;
  }

  private async handleCoordinateFix(
    busId: number,
    fix: {
      latitude: number;
      longitude: number;
      speedMps: number | null;
      heading: number | null;
      accuracyMeters: number | null;
      recordedAtMs: number;
    }
  ): Promise<void> {
    if (
      !Number.isFinite(fix.latitude) ||
      !Number.isFinite(fix.longitude) ||
      fix.latitude < -90 ||
      fix.latitude > 90 ||
      fix.longitude < -180 ||
      fix.longitude > 180
    ) {
      return;
    }

    const now = Date.now();
    // Drop stale, out-of-order, or low-accuracy (>200m) coarse fixes
    if (fix.recordedAtMs <= this.lastRecordedEpochMs || now - fix.recordedAtMs > MAX_STALE_FIX_AGE_MS) {
      return;
    }
    if (fix.accuracyMeters !== null && Number.isFinite(fix.accuracyMeters) && fix.accuracyMeters > MAX_ACCURACY_METERS) {
      return;
    }

    if (
      this.isSending ||
      (this.lastAttemptEpochMs > 0 && now - this.lastAttemptEpochMs < BUS_MAP_CONFIG.gpsMinSendIntervalMs)
    ) {
      return;
    }

    const payload: DriverLocationUpdateRequest = {
      busId,
      latitude: fix.latitude,
      longitude: fix.longitude,
      speedMps: fix.speedMps !== null && Number.isFinite(fix.speedMps) && fix.speedMps >= 0 ? fix.speedMps : null,
      heading:
        fix.heading !== null && Number.isFinite(fix.heading) && fix.heading >= 0 && fix.heading <= 360
          ? fix.heading
          : null,
      accuracyMeters:
        fix.accuracyMeters !== null && Number.isFinite(fix.accuracyMeters) && fix.accuracyMeters >= 0
          ? fix.accuracyMeters
          : null,
      recordedAt: this.toIstLocalDateTimeIso(fix.recordedAtMs),
    };

    this.isSending = true;
    this.lastAttemptEpochMs = now;
    try {
      await firstValueFrom(this.busApi.updateDriverLocation(payload));
      this.lastRecordedEpochMs = fix.recordedAtMs;
      this.lastSentAt.set(new Date());
      this.lastCoordinates.set({
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracyMeters: payload.accuracyMeters ?? null,
      });
      this.networkWarning.set(null);
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) {
        const message = err?.error?.message || 'Location sharing authorization ended. Please sign in or restart sharing.';
        this.gpsError.set(message);
        const callback = this.onTrackingStopped;
        await this.stopTracking();
        callback?.(message, false);
        return;
      }
      this.networkWarning.set('Temporary network issue sending GPS fix. Will retry on next location update.');
    } finally {
      this.isSending = false;
    }
  }

  private toIstLocalDateTimeIso(epochMs: number): string {
    // Match backend Asia/Kolkata LocalDateTime clock regardless of client device timezone offset.
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(epochMs));

    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const hour = map['hour'] === '24' ? '00' : map['hour'];
    return `${map['year']}-${map['month']}-${map['day']}T${hour}:${map['minute']}:${map['second']}`;
  }
}
