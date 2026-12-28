import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ProfileApiService } from '@core/services/profile-api';
import { ToastService } from '@core/services/toast-service';
import { BusTrackingApiService } from '../services/bus-tracking-api.service';
import { DriverGpsService } from '../services/driver-gps.service';
import { DriverBusTracking } from './driver-bus-tracking';

describe('DriverBusTracking', () => {
  let component: DriverBusTracking;
  let fixture: ComponentFixture<DriverBusTracking>;
  let busApiMock: Record<string, ReturnType<typeof vi.fn>>;
  let gpsMock: {
    isTracking: ReturnType<typeof signal<boolean>>;
    trackingMode: ReturnType<typeof signal<'idle' | 'web-foreground'>>;
    permissionState: ReturnType<typeof signal<'unknown' | 'granted' | 'denied'>>;
    lastSentAt: ReturnType<typeof signal<Date | null>>;
    lastCoordinates: ReturnType<typeof signal<{ latitude: number; longitude: number; accuracyMeters: number | null } | null>>;
    gpsError: ReturnType<typeof signal<string | null>>;
    networkWarning: ReturnType<typeof signal<string | null>>;
    startTracking: ReturnType<typeof vi.fn>;
    stopTracking: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    busApiMock = {
      getAuthorizedBuses: vi.fn().mockReturnValue(
        of([
          {
            schoolId: 1,
            schoolName: 'Saraswati School',
            busId: 5,
            busNumber: 'MH-12-AB-1001',
            busActive: true,
            isSharing: false,
            startedAt: null,
            lastUpdatedAt: null,
          },
        ])
      ),
      startSharing: vi.fn().mockReturnValue(
        of({
          schoolId: 1,
          schoolName: 'Saraswati School',
          busId: 5,
          busNumber: 'MH-12-AB-1001',
          busActive: true,
          isSharing: true,
          startedAt: '2026-12-15T10:00:00',
          lastUpdatedAt: null,
        })
      ),
      stopSharing: vi.fn().mockReturnValue(
        of({
          schoolId: 1,
          schoolName: 'Saraswati School',
          busId: 5,
          busNumber: 'MH-12-AB-1001',
          busActive: true,
          isSharing: false,
          startedAt: null,
          lastUpdatedAt: null,
        })
      ),
    };

    gpsMock = {
      isTracking: signal(false),
      trackingMode: signal('idle'),
      permissionState: signal('unknown'),
      lastSentAt: signal(null),
      lastCoordinates: signal(null),
      gpsError: signal(null),
      networkWarning: signal(null),
      startTracking: vi.fn().mockResolvedValue(true),
      stopTracking: vi.fn().mockResolvedValue(undefined),
    };

    const profileApiMock = { getToken: () => null, logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [DriverBusTracking],
      providers: [
        provideRouter([]),
        { provide: BusTrackingApiService, useValue: busApiMock },
        { provide: DriverGpsService, useValue: gpsMock },
        { provide: ProfileApiService, useValue: profileApiMock },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DriverBusTracking);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('loads authorized bus and starts/stops sharing cleanly', async () => {
    expect(component.selectedBus()?.busNumber).toBe('MH-12-AB-1001');

    await component.startSharing();
    expect(busApiMock['startSharing']).toHaveBeenCalledWith({ busId: 5 });
    expect(gpsMock.startTracking).toHaveBeenCalled();

    await component.stopSharing();
    expect(gpsMock.stopTracking).toHaveBeenCalled();
    expect(busApiMock['stopSharing']).toHaveBeenCalledWith({ busId: 5 });
  });

  it('rolls back backend startSharing if device GPS permission fails', async () => {
    gpsMock.startTracking.mockResolvedValue(false);

    await component.startSharing();
    expect(busApiMock['stopSharing']).toHaveBeenCalledWith({ busId: 5 });
  });

  it('stops GPS watcher on logout and component destruction', async () => {
    await component.logout();
    expect(gpsMock.stopTracking).toHaveBeenCalledTimes(1);

    component.ngOnDestroy();
    expect(gpsMock.stopTracking).toHaveBeenCalledTimes(2);
  });
});
