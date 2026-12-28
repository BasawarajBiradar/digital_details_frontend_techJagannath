import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { environment } from '@env/environment';
import { ProfileApiService } from '@core/services/profile-api';
import { BUS_MAP_CONFIG } from '../bus-tracking.config';
import { BusLocation } from '../models/bus-tracking.models';
import { BusTrackingApiService } from './bus-tracking-api.service';

export type StreamConnectionState = 'idle' | 'connecting' | 'live-sse' | 'polling-fallback' | 'disconnected';

@Injectable({ providedIn: 'root' })
export class BusLiveStreamService implements OnDestroy {
  private readonly busApi = inject(BusTrackingApiService);
  private readonly profileApi = inject(ProfileApiService);
  private readonly unregisterLogoutCleanup = this.profileApi.registerLogoutCleanup?.(() =>
    this.stopWatching()
  );

  readonly latestLocation = signal<BusLocation | null>(null);
  readonly connectionState = signal<StreamConnectionState>('idle');
  readonly connectionError = signal<string | null>(null);

  private activeBusId: number | null = null;
  private abortController: AbortController | null = null;
  private pollSub: Subscription | null = null;
  private sseRetryTimer: ReturnType<typeof setTimeout> | null = null;

  startWatching(busId: number, initialSeed?: BusLocation | null): void {
    this.stopWatching();
    this.activeBusId = busId;
    if (initialSeed) {
      this.latestLocation.set(initialSeed);
    } else {
      this.latestLocation.set(null);
    }
    this.connectionError.set(null);
    this.connectionState.set('connecting');

    void this.connectSseStream(busId);
  }

  stopWatching(): void {
    this.activeBusId = null;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.pollSub) {
      this.pollSub.unsubscribe();
      this.pollSub = null;
    }
    if (this.sseRetryTimer) {
      clearTimeout(this.sseRetryTimer);
      this.sseRetryTimer = null;
    }
    this.connectionState.set('idle');
  }

  ngOnDestroy(): void {
    this.unregisterLogoutCleanup?.();
    this.stopWatching();
  }

  private async connectSseStream(busId: number): Promise<void> {
    if (this.activeBusId !== busId) {
      return;
    }

    const token = this.profileApi.getToken();
    if (!token || typeof fetch !== 'function') {
      this.activatePollingFallback(busId, 'Live stream unavailable; polling every 5 seconds.');
      return;
    }

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const response = await fetch(`${environment.apiUrl}/api/student/buses/${busId}/stream`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      });

      if (this.activeBusId !== busId || controller.signal.aborted) {
        return;
      }

      if (response.status === 401 || response.status === 403) {
        this.connectionState.set('disconnected');
        this.connectionError.set('You are not authorized to view this bus location.');
        return;
      }

      if (!response.ok || !response.body) {
        this.activatePollingFallback(busId, null);
        return;
      }

      this.stopPollingOnly();
      this.connectionState.set('live-sse');
      this.connectionError.set(null);

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (this.activeBusId === busId && !controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        buffer = this.consumeSseBuffer(buffer);
      }

      if (this.activeBusId === busId && !controller.signal.aborted) {
        this.activatePollingFallback(busId, 'Live stream disconnected; switched to 5-second updates.');
      }
    } catch {
      if (this.activeBusId === busId && !controller.signal.aborted) {
        this.activatePollingFallback(busId, 'Connection interrupted; using 5-second updates.');
      }
    }
  }

  private consumeSseBuffer(buffer: string): string {
    const normalized = buffer.replace(/\r\n/g, '\n');
    const blocks = normalized.split('\n\n');
    const remainder = blocks.pop() ?? '';

    for (const block of blocks) {
      const dataLines = block
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart());

      if (dataLines.length === 0) {
        continue;
      }

      const rawJson = dataLines.join('\n').trim();
      if (!rawJson) {
        continue;
      }

      try {
        const parsed = JSON.parse(rawJson) as BusLocation | { data?: BusLocation };
        const location = (parsed && 'data' in parsed && parsed.data) ? parsed.data : (parsed as BusLocation);
        if (location && typeof location.busId === 'number') {
          this.latestLocation.set(location);
        }
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    }

    return remainder;
  }

  private activatePollingFallback(busId: number, notice: string | null): void {
    if (this.activeBusId !== busId || this.pollSub) {
      return;
    }

    this.connectionState.set('polling-fallback');
    this.connectionError.set(notice);

    const fetchOnce = () => {
      if (this.activeBusId !== busId) {
        return;
      }
      this.busApi.getParentBusLocation(busId).subscribe({
        next: (loc) => {
          if (this.activeBusId !== busId) return;
          this.latestLocation.set(loc);
          this.connectionError.set(null);
        },
        error: (err) => {
          if (this.activeBusId !== busId) return;
          if (err?.status === 401 || err?.status === 403) {
            this.stopWatching();
            this.connectionState.set('disconnected');
            this.connectionError.set('Authorization expired or denied for this bus.');
            return;
          }
          this.connectionError.set('Connection lost. Retrying every 5 seconds...');
        },
      });
    };

    fetchOnce();
    this.pollSub = interval(BUS_MAP_CONFIG.sseFallbackPollMs).subscribe(() => fetchOnce());

    // Periodically attempt to restore live SSE while polling fallback is active.
    if (!this.sseRetryTimer) {
      this.sseRetryTimer = setTimeout(() => {
        this.sseRetryTimer = null;
        if (this.activeBusId === busId && this.connectionState() === 'polling-fallback') {
          void this.connectSseStream(busId);
        }
      }, 30_000);
    }
  }

  private stopPollingOnly(): void {
    if (this.pollSub) {
      this.pollSub.unsubscribe();
      this.pollSub = null;
    }
    if (this.sseRetryTimer) {
      clearTimeout(this.sseRetryTimer);
      this.sseRetryTimer = null;
    }
  }
}
