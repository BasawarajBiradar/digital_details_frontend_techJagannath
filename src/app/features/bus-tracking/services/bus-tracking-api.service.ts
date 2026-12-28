import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '@env/environment';
import {
  ApiResponse,
  AssignDriverRequest,
  BusLocation,
  BusSummary,
  CreateBusRequest,
  CreateDriverRequest,
  DriverAuthorizedBus,
  DriverBusActionRequest,
  DriverLocationUpdateRequest,
  DriverSummary,
  ParentBusSummary,
  UpdateDriverRequest,
  UpdateStatusRequest,
} from '../models/bus-tracking.models';

@Injectable({ providedIn: 'root' })
export class BusTrackingApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // ─── School Admin: Driver Management ───────────────────────────────────────

  listDrivers(): Observable<DriverSummary[]> {
    return this.http
      .get<ApiResponse<DriverSummary[]>>(`${this.base}/api/school-admin/drivers`)
      .pipe(map(res => res.data ?? []));
  }

  createDriver(payload: CreateDriverRequest): Observable<DriverSummary> {
    return this.http
      .post<ApiResponse<DriverSummary>>(`${this.base}/api/school-admin/drivers`, payload)
      .pipe(map(res => res.data));
  }

  updateDriver(driverId: number, payload: UpdateDriverRequest): Observable<DriverSummary> {
    return this.http
      .put<ApiResponse<DriverSummary>>(`${this.base}/api/school-admin/drivers/${driverId}`, payload)
      .pipe(map(res => res.data));
  }

  updateDriverStatus(driverId: number, payload: UpdateStatusRequest): Observable<DriverSummary> {
    return this.http
      .patch<ApiResponse<DriverSummary>>(`${this.base}/api/school-admin/drivers/${driverId}/status`, payload)
      .pipe(map(res => res.data));
  }

  // ─── School Admin: Bus & Assignment Management ─────────────────────────────

  listSchoolBuses(): Observable<BusSummary[]> {
    return this.http
      .get<ApiResponse<BusSummary[]>>(`${this.base}/api/school-admin/buses`)
      .pipe(map(res => res.data ?? []));
  }

  createBus(payload: CreateBusRequest): Observable<BusSummary> {
    return this.http
      .post<ApiResponse<BusSummary>>(`${this.base}/api/school-admin/buses`, payload)
      .pipe(map(res => res.data));
  }

  updateBusStatus(busId: number, payload: UpdateStatusRequest): Observable<BusSummary> {
    return this.http
      .patch<ApiResponse<BusSummary>>(`${this.base}/api/school-admin/buses/${busId}/status`, payload)
      .pipe(map(res => res.data));
  }

  assignDriverToBus(busId: number, payload: AssignDriverRequest): Observable<BusSummary> {
    return this.http
      .post<ApiResponse<BusSummary>>(`${this.base}/api/school-admin/buses/${busId}/assign-driver`, payload)
      .pipe(map(res => res.data));
  }

  unassignDriverFromBus(busId: number): Observable<BusSummary> {
    return this.http
      .post<ApiResponse<BusSummary>>(`${this.base}/api/school-admin/buses/${busId}/unassign-driver`, {})
      .pipe(map(res => res.data));
  }

  // ─── Driver Endpoints ──────────────────────────────────────────────────────

  getAuthorizedBuses(): Observable<DriverAuthorizedBus[]> {
    return this.http
      .get<ApiResponse<DriverAuthorizedBus[]>>(`${this.base}/api/driver/authorized-buses`)
      .pipe(map(res => res.data ?? []));
  }

  startSharing(payload: DriverBusActionRequest): Observable<DriverAuthorizedBus> {
    return this.http
      .post<ApiResponse<DriverAuthorizedBus>>(`${this.base}/api/driver/bus/start-sharing`, payload)
      .pipe(map(res => res.data));
  }

  updateDriverLocation(payload: DriverLocationUpdateRequest): Observable<BusLocation> {
    return this.http
      .post<ApiResponse<BusLocation>>(`${this.base}/api/driver/bus/location`, payload)
      .pipe(map(res => res.data));
  }

  stopSharing(payload: DriverBusActionRequest): Observable<DriverAuthorizedBus> {
    return this.http
      .post<ApiResponse<DriverAuthorizedBus>>(`${this.base}/api/driver/bus/stop-sharing`, payload)
      .pipe(map(res => res.data));
  }

  // ─── Parent / Student Endpoints ────────────────────────────────────────────

  listParentSchoolBuses(): Observable<ParentBusSummary[]> {
    return this.http
      .get<ApiResponse<ParentBusSummary[]>>(`${this.base}/api/student/buses`)
      .pipe(map(res => res.data ?? []));
  }

  getParentBusLocation(busId: number): Observable<BusLocation> {
    return this.http
      .get<ApiResponse<BusLocation>>(`${this.base}/api/student/buses/${busId}/location`)
      .pipe(map(res => res.data));
  }
}
