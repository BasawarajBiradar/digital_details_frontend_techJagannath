import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { BusLocation } from '../models/bus-tracking.models';
import { BusTrackingApiService } from '../services/bus-tracking-api.service';
import { BusLiveStreamService, StreamConnectionState } from '../services/bus-live-stream.service';
import { ParentBusTracking } from './parent-bus-tracking';

describe('ParentBusTracking', () => {
  let component: ParentBusTracking;
  let fixture: ComponentFixture<ParentBusTracking>;
  let busApiMock: Record<string, ReturnType<typeof vi.fn>>;
  let streamMock: {
    latestLocation: ReturnType<typeof signal<BusLocation | null>>;
    connectionState: ReturnType<typeof signal<StreamConnectionState>>;
    connectionError: ReturnType<typeof signal<string | null>>;
    startWatching: ReturnType<typeof vi.fn>;
    stopWatching: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    busApiMock = {
      listParentSchoolBuses: vi.fn().mockReturnValue(
        of([
          {
            busId: 5,
            busNumber: 'MH-12-AB-1001',
            driverName: 'Ramesh Kumar',
            isSharing: true,
            lastUpdatedAt: '2026-12-15T10:05:00',
          },
          {
            busId: 6,
            busNumber: 'MH-12-AB-1002',
            driverName: 'Suresh Patil',
            isSharing: false,
            lastUpdatedAt: null,
          },
        ])
      ),
      getParentBusLocation: vi.fn().mockReturnValue(
        of({
          busId: 5,
          busNumber: 'MH-12-AB-1001',
          driverName: 'Ramesh Kumar',
          isSharing: true,
          latitude: null,
          longitude: null,
          speedMps: null,
          heading: null,
          accuracyMeters: null,
          recordedAt: null,
          updatedAt: null,
          eventType: 'SNAPSHOT',
        })
      ),
    };

    streamMock = {
      latestLocation: signal(null),
      connectionState: signal('idle'),
      connectionError: signal(null),
      startWatching: vi.fn().mockImplementation((_id, seed) => {
        streamMock.latestLocation.set(seed);
        streamMock.connectionState.set('live-sse');
      }),
      stopWatching: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ParentBusTracking],
      providers: [
        provideRouter([]),
        { provide: BusTrackingApiService, useValue: busApiMock },
        { provide: BusLiveStreamService, useValue: streamMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentBusTracking);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('displays all buses in the school and starts tracking when selected', () => {
    expect(component.buses().length).toBe(2);

    component.trackBus(component.buses()[0]);
    expect(busApiMock['getParentBusLocation']).toHaveBeenCalledWith(5);
    expect(streamMock.startWatching).toHaveBeenCalled();
    expect(component.statusLabel()).toBe('Location unavailable');

    const nowIso = new Date().toISOString();
    streamMock.latestLocation.set({
      busId: 5,
      busNumber: 'MH-12-AB-1001',
      driverName: 'Ramesh Kumar',
      isSharing: true,
      latitude: 18.5204,
      longitude: 73.8567,
      speedMps: 6,
      heading: 90,
      accuracyMeters: 5,
      recordedAt: nowIso,
      updatedAt: nowIso,
      eventType: 'LOCATION_UPDATE',
    });
    expect(component.statusLabel()).toBe('Sharing live');

    const staleIso = new Date(Date.now() - 180_000).toISOString();
    streamMock.latestLocation.set({
      busId: 5,
      busNumber: 'MH-12-AB-1001',
      driverName: 'Ramesh Kumar',
      isSharing: true,
      latitude: 18.5204,
      longitude: 73.8567,
      speedMps: 6,
      heading: 90,
      accuracyMeters: 5,
      recordedAt: staleIso,
      updatedAt: staleIso,
      eventType: 'LOCATION_UPDATE',
    });
    expect(component.isStaleLocation()).toBe(true);
    expect(component.statusLabel()).toBe('Stale location');
  });

  it('clears previous map marker and updates selection when switching to another bus', () => {
    const markerRemoveSpy = vi.fn();
    (component as unknown as { busMarker: { remove: () => void } | null }).busMarker = {
      remove: markerRemoveSpy,
    };

    component.trackBus(component.buses()[1]);
    expect(markerRemoveSpy).toHaveBeenCalledTimes(1);
    expect(component.selectedBusId()).toBe(6);
  });

  it('builds a centred SVG bus marker icon that reflects live vs stopped sharing status', () => {
    const iconBuilder = component as unknown as {
      createBusMarkerIcon: (
        isLive: boolean,
        busNumber?: string
      ) => { options: { className: string; html: string; iconSize: [number, number]; iconAnchor: [number, number] } };
    };

    const liveIcon = iconBuilder.createBusMarkerIcon(true, 'MH-12-AB-1001');
    expect(liveIcon.options.className).toBe('tapaxe-bus-marker');
    expect(liveIcon.options.iconSize).toEqual([44, 44]);
    expect(liveIcon.options.iconAnchor).toEqual([22, 22]);
    expect(liveIcon.options.html).toContain('tapaxe-bus-marker__pin--live');
    expect(liveIcon.options.html).toContain('tapaxe-bus-marker__pulse');
    expect(liveIcon.options.html).toContain('MH-12-AB-1001');
    expect(liveIcon.options.html).toContain('<svg');

    const stoppedIcon = iconBuilder.createBusMarkerIcon(false, 'MH-12-AB-1002');
    expect(stoppedIcon.options.html).not.toContain('tapaxe-bus-marker__pulse');
    expect(stoppedIcon.options.html).toContain('MH-12-AB-1002');
    expect(stoppedIcon.options.html).toContain('<svg');
  });
});
