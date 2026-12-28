import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ToastService } from '@core/services/toast-service';
import { BusTrackingApiService } from '../../bus-tracking/services/bus-tracking-api.service';
import { DriverManagement } from './driver-management';

describe('DriverManagement', () => {
  let component: DriverManagement;
  let fixture: ComponentFixture<DriverManagement>;
  let apiMock: Record<string, ReturnType<typeof vi.fn>>;
  let toastMock: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    apiMock = {
      listDrivers: vi.fn().mockReturnValue(
        of([
          {
            id: 1,
            fullName: 'Ramesh Kumar',
            mobileNumber: '9876543210',
            emailId: null,
            isActive: true,
            assignedBusId: null,
            assignedBusNumber: null,
            isSharing: false,
            createdAt: null,
          },
        ])
      ),
      listSchoolBuses: vi.fn().mockReturnValue(
        of([
          {
            busId: 10,
            busNumber: 'MH-12-AB-1001',
            isActive: true,
            driverUserId: null,
            driverName: null,
            driverMobileNumber: null,
            isSharing: false,
            lastUpdatedAt: null,
          },
        ])
      ),
      createDriver: vi.fn().mockReturnValue(of({ id: 2, fullName: 'Suresh' })),
      updateDriverStatus: vi.fn().mockReturnValue(of({ id: 1, isActive: false })),
      createBus: vi.fn().mockReturnValue(of({ busId: 11, busNumber: 'MH-12-AB-1002' })),
      assignDriverToBus: vi.fn().mockReturnValue(of({ busId: 10, driverUserId: 1 })),
      unassignDriverFromBus: vi.fn().mockReturnValue(of({ busId: 10, driverUserId: null })),
    };

    toastMock = { success: vi.fn(), error: vi.fn(), info: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [DriverManagement],
      providers: [
        provideRouter([]),
        { provide: BusTrackingApiService, useValue: apiMock },
        { provide: ToastService, useValue: toastMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DriverManagement);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('loads school drivers and buses and computes available unassigned drivers', () => {
    expect(component.drivers().length).toBe(1);
    expect(component.buses().length).toBe(1);
    expect(component.availableDrivers().length).toBe(1);
  });

  it('creates a driver account and assigns driver to bus', () => {
    component.driverForm.setValue({
      fullName: 'Suresh Patil',
      mobileNumber: '9822223333',
      emailId: '',
      password: 'Password123',
    });
    component.submitDriver();
    expect(apiMock['createDriver']).toHaveBeenCalledWith({
      fullName: 'Suresh Patil',
      mobileNumber: '9822223333',
      emailId: null,
      password: 'Password123',
    });

    component.onSelectDriverForBus(10, '1');
    component.assignDriver(component.buses()[0]);
    expect(apiMock['assignDriverToBus']).toHaveBeenCalledWith(10, { driverUserId: 1 });
  });
});
