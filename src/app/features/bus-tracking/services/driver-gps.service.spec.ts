import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { BusTrackingApiService } from './bus-tracking-api.service';
import { DriverGpsService } from './driver-gps.service';

describe('DriverGpsService', () => {
  let service: DriverGpsService;
  let busApiMock: { updateDriverLocation: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    busApiMock = {
      updateDriverLocation: vi.fn().mockReturnValue(of({ busId: 5 })),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: BusTrackingApiService, useValue: busApiMock },
      ],
    });
    service = TestBed.inject(DriverGpsService);
  });

  afterEach(async () => {
    await service.stopTracking();
    vi.restoreAllMocks();
  });

  it('starts web foreground watcher, sends coordinates, prevents duplicate watchers, and stops cleanly', async () => {
    let successCb: PositionCallback | null = null;
    const watchSpy = vi.fn().mockImplementation((success: PositionCallback) => {
      successCb = success;
      return 42;
    });
    const clearSpy = vi.fn();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition: watchSpy, clearWatch: clearSpy },
    });

    const started = await service.startTracking(5);
    expect(started).toBe(true);
    expect(service.isTracking()).toBe(true);
    expect(service.trackingMode()).toBe('web-foreground');

    // Duplicate start for same bus should not create a second watcher
    await service.startTracking(5);
    expect(watchSpy).toHaveBeenCalledTimes(1);

    successCb!({
      timestamp: Date.now(),
      coords: {
        latitude: 18.5204,
        longitude: 73.8567,
        accuracy: 8,
        speed: 4.2,
        heading: 90,
        altitude: null,
        altitudeAccuracy: null,
      },
    } as GeolocationPosition);

    await new Promise(resolve => setTimeout(resolve, 10));
    expect(busApiMock.updateDriverLocation).toHaveBeenCalledTimes(1);
    expect(service.lastCoordinates()?.latitude).toBe(18.5204);

    await service.stopTracking();
    expect(clearSpy).toHaveBeenCalledWith(42);
    expect(service.isTracking()).toBe(false);
  });

  it('stops tracking immediately when backend returns 403 authorization error', async () => {
    let successCb: PositionCallback | null = null;
    const clearSpy = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (cb: PositionCallback) => {
          successCb = cb;
          return 99;
        },
        clearWatch: clearSpy,
      },
    });

    busApiMock.updateDriverLocation.mockReturnValue(
      throwError(() => ({ status: 403, error: { message: 'Driver deactivated' } }))
    );

    const revokedSpy = vi.fn();
    await service.startTracking(5, revokedSpy);

    successCb!({
      timestamp: Date.now(),
      coords: {
        latitude: 18.52,
        longitude: 73.85,
        accuracy: 10,
        speed: null,
        heading: null,
        altitude: null,
        altitudeAccuracy: null,
      },
    } as GeolocationPosition);

    await new Promise(resolve => setTimeout(resolve, 15));
    expect(service.isTracking()).toBe(false);
    expect(clearSpy).toHaveBeenCalledWith(99);
    expect(revokedSpy).toHaveBeenCalledWith('Driver deactivated', false);
  });

  it('notifies server stop required when browser denies location permission', async () => {
    let errorCb: PositionErrorCallback | null = null;
    const clearSpy = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (_cb: PositionCallback, errCb: PositionErrorCallback) => {
          errorCb = errCb;
          return 101;
        },
        clearWatch: clearSpy,
      },
    });

    const stoppedSpy = vi.fn();
    await service.startTracking(5, stoppedSpy);

    errorCb!({
      code: 1,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
      message: 'User denied Geolocation',
    } as GeolocationPositionError);

    await new Promise(resolve => setTimeout(resolve, 15));
    expect(service.isTracking()).toBe(false);
    expect(clearSpy).toHaveBeenCalledWith(101);
    expect(stoppedSpy).toHaveBeenCalledWith(
      'Location permission denied. Allow location access in your browser settings.',
      true
    );
  });

  it('drops stale and low-accuracy fixes without calling backend', async () => {
    let successCb: PositionCallback | null = null;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (cb: PositionCallback) => {
          successCb = cb;
          return 102;
        },
        clearWatch: vi.fn(),
      },
    });

    await service.startTracking(5);

    // Stale fix (> 60s old)
    successCb!({
      timestamp: Date.now() - 90_000,
      coords: {
        latitude: 18.52,
        longitude: 73.85,
        accuracy: 10,
        speed: null,
        heading: null,
        altitude: null,
        altitudeAccuracy: null,
      },
    } as GeolocationPosition);

    // Coarse low-accuracy fix (> 200m)
    successCb!({
      timestamp: Date.now(),
      coords: {
        latitude: 18.52,
        longitude: 73.85,
        accuracy: 350,
        speed: null,
        heading: null,
        altitude: null,
        altitudeAccuracy: null,
      },
    } as GeolocationPosition);

    await new Promise(resolve => setTimeout(resolve, 15));
    expect(busApiMock.updateDriverLocation).not.toHaveBeenCalled();

    await service.stopTracking();
  });

  it('keeps watcher active across transient GPS errors and network failures until valid fix arrives', async () => {
    let successCb: PositionCallback | null = null;
    let errorCb: PositionErrorCallback | null = null;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (cb: PositionCallback, errCb: PositionErrorCallback) => {
          successCb = cb;
          errorCb = errCb;
          return 103;
        },
        clearWatch: vi.fn(),
      },
    });

    await service.startTracking(5);

    errorCb!({
      code: 2,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
      message: 'Position unavailable',
    } as GeolocationPositionError);
    expect(service.isTracking()).toBe(true);
    expect(service.gpsError()).toContain('GPS signal unavailable');

    errorCb!({
      code: 3,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
      message: 'Timeout',
    } as GeolocationPositionError);
    expect(service.isTracking()).toBe(true);
    expect(service.gpsError()).toContain('timed out');

    busApiMock.updateDriverLocation.mockReturnValueOnce(
      throwError(() => ({ status: 0 }))
    );

    successCb!({
      timestamp: Date.now(),
      coords: {
        latitude: 18.521,
        longitude: 73.857,
        accuracy: 10,
        speed: null,
        heading: null,
        altitude: null,
        altitudeAccuracy: null,
      },
    } as GeolocationPosition);

    await new Promise(resolve => setTimeout(resolve, 15));
    expect(service.gpsError()).toBeNull();
    expect(service.isTracking()).toBe(true);
    expect(service.networkWarning()).toContain('Temporary network issue');

    await service.stopTracking();
  });
});
