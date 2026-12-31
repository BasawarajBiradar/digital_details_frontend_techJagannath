import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import * as L from 'leaflet';
import { DashboardFooter } from '@shared/components/dashboard-footer/dashboard-footer';
import { FeatureIllustrationComponent } from '@shared/components/feature-illustration/feature-illustration';
import { BUS_MAP_CONFIG } from '../bus-tracking.config';
import { BusLocation, ParentBusSummary } from '../models/bus-tracking.models';
import { BusTrackingApiService } from '../services/bus-tracking-api.service';
import { BusLiveStreamService } from '../services/bus-live-stream.service';

@Component({
  selector: 'app-parent-bus-tracking',
  standalone: true,
  imports: [CommonModule, MatIconModule, DatePipe, DashboardFooter, FeatureIllustrationComponent],
  templateUrl: './parent-bus-tracking.html',
  styleUrl: './parent-bus-tracking.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParentBusTracking implements OnInit, AfterViewInit, OnDestroy {
  private readonly busApi = inject(BusTrackingApiService);
  readonly stream = inject(BusLiveStreamService);

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  readonly buses = signal<ParentBusSummary[]>([]);
  readonly selectedBusId = signal<number | null>(null);
  readonly loadingBuses = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly loadingLocation = signal(false);

  private map: L.Map | null = null;
  private busMarker: L.Marker | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly onWindowResize = () => {
    this.map?.invalidateSize();
  };

  readonly selectedBus = computed(() => {
    const id = this.selectedBusId();
    return this.buses().find(b => b.busId === id) ?? null;
  });

  readonly liveLocation = computed(() => this.stream.latestLocation());

  readonly hasValidCoordinates = computed(() => {
    const loc = this.liveLocation();
    return (
      loc !== null &&
      typeof loc.latitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      typeof loc.longitude === 'number' &&
      Number.isFinite(loc.longitude)
    );
  });

  readonly isStaleLocation = computed(() => {
    const loc = this.liveLocation();
    if (!loc || !loc.isSharing || !loc.updatedAt) {
      return false;
    }
    const parsed = new Date(loc.updatedAt).getTime();
    return Number.isFinite(parsed) && Date.now() - parsed > 120_000;
  });

  readonly statusLabel = computed(() => {
    const loc = this.liveLocation();
    const conn = this.stream.connectionState();
    if (!this.selectedBus()) {
      return 'Select a bus to track';
    }
    if (conn === 'disconnected') {
      return 'Connection lost';
    }
    if (loc) {
      if (!loc.isSharing) {
        return 'Sharing stopped';
      }
      if (!this.hasValidCoordinates()) {
        return 'Location unavailable';
      }
      if (this.isStaleLocation()) {
        return 'Stale location';
      }
      return 'Sharing live';
    }
    return this.selectedBus()!.isSharing ? 'Connecting...' : 'Sharing stopped';
  });

  constructor() {
    effect(() => {
      const loc = this.liveLocation();
      if (loc) {
        this.syncBusListFromLiveEvent(loc);
        this.updateMapMarker(loc);
      }
    });
  }

  ngOnInit(): void {
    this.loadSchoolBuses();
  }

  ngAfterViewInit(): void {
    this.initMapIfNeeded();
  }

  ngOnDestroy(): void {
    this.stream.stopWatching();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onWindowResize);
    }
    if (this.map) {
      this.map.remove();
      this.map = null;
      this.busMarker = null;
    }
  }

  loadSchoolBuses(): void {
    this.loadingBuses.set(true);
    this.loadError.set(null);

    this.busApi.listParentSchoolBuses().subscribe({
      next: (list) => {
        this.buses.set(list);
        this.loadingBuses.set(false);
        if (this.selectedBusId() && !list.some(b => b.busId === this.selectedBusId())) {
          this.selectedBusId.set(null);
          this.clearMarker();
          this.stream.stopWatching();
        }
      },
      error: (err) => {
        this.loadingBuses.set(false);
        this.loadError.set(err?.error?.message || 'Unable to load school buses.');
      },
    });
  }

  trackBus(bus: ParentBusSummary): void {
    this.selectedBusId.set(bus.busId);
    this.loadingLocation.set(true);
    this.clearMarker();

    setTimeout(() => this.initMapIfNeeded(), 0);

    this.busApi.getParentBusLocation(bus.busId).subscribe({
      next: (snapshot) => {
        if (this.selectedBusId() !== bus.busId) {
          return;
        }
        this.loadingLocation.set(false);
        this.stream.startWatching(bus.busId, snapshot);
      },
      error: (err) => {
        if (this.selectedBusId() !== bus.busId) {
          return;
        }
        this.loadingLocation.set(false);
        if (err?.status === 401 || err?.status === 403) {
          this.loadError.set('You are not authorized to track this bus.');
          return;
        }
        this.stream.startWatching(bus.busId, null);
      },
    });
  }

  private clearMarker(): void {
    if (this.busMarker) {
      this.busMarker.remove();
      this.busMarker = null;
    }
  }

  private initMapIfNeeded(): void {
    if (this.map || !this.mapContainer?.nativeElement || typeof window === 'undefined') {
      return;
    }

    this.map = L.map(this.mapContainer.nativeElement, {
      center: BUS_MAP_CONFIG.defaultCenter,
      zoom: BUS_MAP_CONFIG.defaultZoom,
    });

    L.tileLayer(BUS_MAP_CONFIG.tileUrl, {
      attribution: BUS_MAP_CONFIG.tileAttribution,
      maxZoom: BUS_MAP_CONFIG.maxZoom,
    }).addTo(this.map);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize();
      });
      this.resizeObserver.observe(this.mapContainer.nativeElement);
    }
    window.addEventListener('resize', this.onWindowResize);
    setTimeout(() => this.map?.invalidateSize(), 120);

    const loc = this.liveLocation();
    if (loc) {
      this.updateMapMarker(loc);
    }
  }

  private updateMapMarker(loc: BusLocation): void {
    if (!this.map) {
      return;
    }
    if (
      typeof loc.latitude !== 'number' ||
      !Number.isFinite(loc.latitude) ||
      typeof loc.longitude !== 'number' ||
      !Number.isFinite(loc.longitude)
    ) {
      this.clearMarker();
      return;
    }

    const latLng: L.LatLngExpression = [loc.latitude, loc.longitude];
    const popupHtml = `
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; min-width: 160px; line-height: 1.45;">
        <strong>${this.escapeHtml(loc.busNumber)}</strong><br/>
        <span>Driver: ${this.escapeHtml(loc.driverName || 'Assigned driver')}</span><br/>
        <span>Status: ${loc.isSharing ? 'Sharing live' : 'Sharing stopped'}</span>
      </div>
    `;

    if (!this.busMarker) {
      this.busMarker = L.marker(latLng, { icon: this.createBusMarkerIcon(loc.isSharing, loc.busNumber) })
        .addTo(this.map)
        .bindPopup(popupHtml);
      this.map.setView(latLng, 15);
    } else {
      this.busMarker
        .setLatLng(latLng)
        .setIcon(this.createBusMarkerIcon(loc.isSharing, loc.busNumber))
        .setPopupContent(popupHtml);
      this.map.panTo(latLng, { animate: true });
    }
  }

  private createBusMarkerIcon(isLive: boolean, busNumber?: string | null): L.DivIcon {
    const pulseRing = isLive
      ? '<span class="tapaxe-bus-marker__pulse" aria-hidden="true"></span>'
      : '';
    const statusDotColor = isLive ? '#10B981' : '#64748B';
    const badgeLabel = busNumber?.trim()
      ? `<span class="tapaxe-bus-marker__label">${this.escapeHtml(busNumber.trim())}</span>`
      : '';

    return L.divIcon({
      className: 'tapaxe-bus-marker',
      html: `
        <div class="tapaxe-bus-marker__pin ${isLive ? 'tapaxe-bus-marker__pin--live' : ''}">
          ${pulseRing}
          <div class="tapaxe-bus-marker__badge">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="4" y="4" width="16" height="14" rx="3.5" fill="#FBBF24" stroke="#FFFFFF" stroke-width="1.2"/>
              <rect x="6" y="6.5" width="12" height="5.5" rx="1.4" fill="#0B2A5B"/>
              <path d="M7.5 8L10.5 8" stroke="#60A5FA" stroke-width="1" stroke-linecap="round"/>
              <circle cx="7.5" cy="15" r="1.3" fill="#FFFFFF"/>
              <circle cx="16.5" cy="15" r="1.3" fill="#FFFFFF"/>
              <rect x="6.5" y="18" width="3" height="2.4" rx="0.8" fill="#0B2A5B"/>
              <rect x="14.5" y="18" width="3" height="2.4" rx="0.8" fill="#0B2A5B"/>
            </svg>
          </div>
          <span class="tapaxe-bus-marker__dot" style="background:${statusDotColor};"></span>
          ${badgeLabel}
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      popupAnchor: [0, -22],
    });
  }

  private syncBusListFromLiveEvent(loc: BusLocation): void {
    this.buses.update(list =>
      list.map(b =>
        b.busId === loc.busId
          ? {
              ...b,
              driverName: loc.driverName ?? b.driverName,
              isSharing: loc.isSharing,
              lastUpdatedAt: loc.updatedAt ?? b.lastUpdatedAt,
            }
          : b
      )
    );
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
