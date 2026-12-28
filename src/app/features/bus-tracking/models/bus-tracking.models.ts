export interface ApiResponse<T> {
  success: boolean;
  message: string;
  code: string;
  data: T;
  errors: Array<{ field: string; rejectedValue: unknown; message: string }> | null;
  timestamp: string;
}

export interface DriverSummary {
  id: number;
  fullName: string;
  mobileNumber: string;
  emailId: string | null;
  isActive: boolean;
  assignedBusId: number | null;
  assignedBusNumber: string | null;
  isSharing: boolean;
  createdAt: string | null;
}

export interface CreateDriverRequest {
  fullName: string;
  mobileNumber: string;
  password: string;
  emailId?: string | null;
}

export interface UpdateDriverRequest {
  fullName: string;
  mobileNumber: string;
  emailId?: string | null;
  newPassword?: string | null;
}

export interface UpdateStatusRequest {
  isActive: boolean;
}

export interface BusSummary {
  busId: number;
  busNumber: string;
  isActive: boolean;
  driverUserId: number | null;
  driverName: string | null;
  driverMobileNumber: string | null;
  isSharing: boolean;
  lastUpdatedAt: string | null;
}

export interface CreateBusRequest {
  busNumber: string;
}

export interface AssignDriverRequest {
  driverUserId: number;
}

export interface DriverAuthorizedBus {
  schoolId: number;
  schoolName: string;
  busId: number;
  busNumber: string;
  busActive: boolean;
  isSharing: boolean;
  startedAt: string | null;
  lastUpdatedAt: string | null;
}

export interface DriverBusActionRequest {
  busId: number;
}

export interface DriverLocationUpdateRequest {
  busId: number;
  latitude: number;
  longitude: number;
  speedMps?: number | null;
  heading?: number | null;
  accuracyMeters?: number | null;
  recordedAt?: string | null;
}

export type BusLocationEventType =
  | 'SNAPSHOT'
  | 'SHARING_STARTED'
  | 'LOCATION_UPDATE'
  | 'SHARING_STOPPED'
  | string;

export interface BusLocation {
  busId: number;
  busNumber: string;
  driverName: string | null;
  isSharing: boolean;
  latitude: number | null;
  longitude: number | null;
  speedMps: number | null;
  heading: number | null;
  accuracyMeters: number | null;
  recordedAt: string | null;
  updatedAt: string | null;
  eventType: BusLocationEventType | null;
}

export interface ParentBusSummary {
  busId: number;
  busNumber: string;
  driverName: string | null;
  isSharing: boolean;
  lastUpdatedAt: string | null;
}
