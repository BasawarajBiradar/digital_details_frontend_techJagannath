import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { BusTrackingApiService } from './bus-tracking-api.service';

describe('BusTrackingApiService', () => {
  let service: BusTrackingApiService;
  let httpMock: HttpTestingController;
  const base = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BusTrackingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('maps school admin driver and bus endpoints accurately', () => {
    service.createDriver({
      fullName: 'Ramesh Kumar',
      mobileNumber: '9876543210',
      password: 'Password123',
      emailId: null,
    }).subscribe(res => expect(res.id).toBe(10));

    const createReq = httpMock.expectOne(`${base}/api/school-admin/drivers`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ success: true, data: { id: 10, fullName: 'Ramesh Kumar' } });

    service.updateDriverStatus(10, { isActive: false }).subscribe(res => expect(res.isActive).toBe(false));
    const statusReq = httpMock.expectOne(`${base}/api/school-admin/drivers/10/status`);
    expect(statusReq.request.method).toBe('PATCH');
    statusReq.flush({ success: true, data: { id: 10, isActive: false } });

    service.assignDriverToBus(5, { driverUserId: 10 }).subscribe(res => expect(res.busId).toBe(5));
    const assignReq = httpMock.expectOne(`${base}/api/school-admin/buses/5/assign-driver`);
    expect(assignReq.request.method).toBe('POST');
    expect(assignReq.request.body).toEqual({ driverUserId: 10 });
    assignReq.flush({ success: true, data: { busId: 5, driverUserId: 10 } });
  });

  it('maps driver and parent endpoints accurately', () => {
    service.getAuthorizedBuses().subscribe(res => expect(res.length).toBe(1));
    const authBusReq = httpMock.expectOne(`${base}/api/driver/authorized-buses`);
    expect(authBusReq.request.method).toBe('GET');
    authBusReq.flush({ success: true, data: [{ busId: 5, busNumber: 'MH-12-AB-1001' }] });

    service.startSharing({ busId: 5 }).subscribe(res => expect(res.isSharing).toBe(true));
    const startReq = httpMock.expectOne(`${base}/api/driver/bus/start-sharing`);
    expect(startReq.request.method).toBe('POST');
    startReq.flush({ success: true, data: { busId: 5, isSharing: true } });

    service.listParentSchoolBuses().subscribe(res => expect(res[0].busNumber).toBe('MH-12-AB-1001'));
    const parentListReq = httpMock.expectOne(`${base}/api/student/buses`);
    expect(parentListReq.request.method).toBe('GET');
    parentListReq.flush({ success: true, data: [{ busId: 5, busNumber: 'MH-12-AB-1001', isSharing: true }] });
  });
});
