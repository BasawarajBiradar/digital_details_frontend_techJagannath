import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';
import { FeatureIllustrationComponent } from '@shared/components/feature-illustration/feature-illustration';
import { DriverAuthorizedBus } from '../models/bus-tracking.models';
import { BusTrackingApiService } from '../services/bus-tracking-api.service';
import { DriverGpsService } from '../services/driver-gps.service';

@Component({
  selector: 'app-driver-bus-tracking',
  standalone: true,
  imports: [CommonModule, MatIconModule, DatePipe, FeatureIllustrationComponent],
  templateUrl: './driver-bus-tracking.html',
  styleUrl: './driver-bus-tracking.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverBusTracking implements OnInit, OnDestroy {
  private readonly busApi = inject(BusTrackingApiService);
  private readonly profileApi = inject(ProfileApiService);
  private readonly toast = inject(ToastService);
  readonly gps = inject(DriverGpsService);

  readonly authorizedBuses = signal<DriverAuthorizedBus[]>([]);
  readonly selectedBusId = signal<number | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionInFlight = signal(false);

  readonly selectedBus = computed<DriverAuthorizedBus | null>(() => {
    const id = this.selectedBusId();
    const list = this.authorizedBuses();
    return list.find(b => b.busId === id) ?? list[0] ?? null;
  });

  readonly driverIdentifier = computed(() => {
    const token = this.profileApi.getToken();
    if (!token) return 'Driver';
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return 'Driver';
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
      const payload = JSON.parse(atob(padded)) as { sub?: string };
      return payload.sub || 'Driver';
    } catch {
      return 'Driver';
    }
  });

  readonly isSharingActive = computed(() => {
    const bus = this.selectedBus();
    return Boolean(bus?.isSharing || this.gps.isTracking());
  });

  private readonly visibilityHandler = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.loadAuthorizedBuses(true);
    }
  };

  ngOnInit(): void {
    this.loadAuthorizedBuses();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    // Keep clean lifecycle when navigating away or logging out
    void this.gps.stopTracking();
  }

  loadAuthorizedBuses(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.loadError.set(null);
    }

    this.busApi.getAuthorizedBuses().subscribe({
      next: (buses) => {
        this.authorizedBuses.set(buses);
        if (buses.length > 0 && !this.selectedBusId()) {
          this.selectedBusId.set(buses[0].busId);
        }
        this.loading.set(false);

        const activeBus = this.selectedBus();
        if (activeBus?.isSharing && !this.gps.isTracking()) {
          void this.gps.startTracking(activeBus.busId, (reason, requiresServerStop) =>
            this.handleTrackingStopped(activeBus.busId, reason, requiresServerStop)
          );
        } else if ((!activeBus || !activeBus.isSharing) && this.gps.isTracking()) {
          void this.gps.stopTracking();
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err?.status === 401 || err?.status === 403) {
          void this.gps.stopTracking();
          this.loadError.set(
            err?.status === 401
              ? 'Your session has expired. Please sign in again.'
              : this.extractError(err, 'Your account is no longer authorized for live tracking.')
          );
          return;
        }
        if (!silent) {
          this.loadError.set(this.extractError(err, 'Unable to load your authorized bus.'));
        }
      },
    });
  }

  async startSharing(): Promise<void> {
    const bus = this.selectedBus();
    if (!bus || this.actionInFlight()) {
      return;
    }

    this.actionInFlight.set(true);
    this.busApi.startSharing({ busId: bus.busId }).subscribe({
      next: async (updatedBus) => {
        this.patchBusState(updatedBus);
        const started = await this.gps.startTracking(bus.busId, (reason, requiresServerStop) =>
          this.handleTrackingStopped(bus.busId, reason, requiresServerStop)
        );

        if (!started) {
          // Roll back server sharing flag when device GPS cannot be started
          this.busApi
            .stopSharing({ busId: bus.busId })
            .pipe(finalize(() => this.actionInFlight.set(false)))
            .subscribe({
              next: (rolledBack) => this.patchBusState(rolledBack),
              error: () => {},
            });
          return;
        }

        this.actionInFlight.set(false);
        this.toast.success(`Live GPS sharing started for ${bus.busNumber}.`);
      },
      error: (err) => {
        this.actionInFlight.set(false);
        this.toast.error(this.extractError(err, 'Unable to start GPS sharing.'));
      },
    });
  }

  private handleTrackingStopped(busId: number, reason: string, requiresServerStop: boolean): void {
    this.toast.error(reason);
    if (requiresServerStop) {
      this.busApi.stopSharing({ busId }).subscribe({
        next: (updated) => this.patchBusState(updated),
        error: () => this.loadAuthorizedBuses(),
      });
      return;
    }
    this.loadAuthorizedBuses();
  }

  async stopSharing(): Promise<void> {
    const bus = this.selectedBus();
    if (!bus || this.actionInFlight()) {
      return;
    }

    this.actionInFlight.set(true);
    await this.gps.stopTracking();

    this.busApi
      .stopSharing({ busId: bus.busId })
      .pipe(finalize(() => this.actionInFlight.set(false)))
      .subscribe({
        next: (updatedBus) => {
          this.patchBusState(updatedBus);
          this.toast.info(`Stopped sharing location for ${bus.busNumber}.`);
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to stop sharing on server.'));
        },
      });
  }

  async logout(): Promise<void> {
    await this.gps.stopTracking();
    this.profileApi.logout();
  }

  private patchBusState(updated: DriverAuthorizedBus): void {
    this.authorizedBuses.update(list => {
      const exists = list.some(b => b.busId === updated.busId);
      return exists ? list.map(b => (b.busId === updated.busId ? updated : b)) : [updated];
    });
  }

  private extractError(err: any, fallback: string): string {
    if (err?.status === 0) {
      return 'Unable to reach server. Please check your internet connection.';
    }
    const msg = err?.error?.message;
    return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback;
  }
}
