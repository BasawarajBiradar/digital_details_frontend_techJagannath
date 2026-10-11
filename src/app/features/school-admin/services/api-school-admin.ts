import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { PieChartApiResponse } from '../../../shared/components/pie-chart/pie-chart'

export interface AttendanceRecord {
  id: number;
  studentName: string;
  classLevel: string;
  division: string;
  date: string;
  isPresent: boolean;
  roleId: number;
}

export interface AttendanceFilterPayload {
  roleId:     number | null;
  classLevel: string | null;
  division:   string | null;
  fromDate:   string | null;   // ISO date string e.g. "2025-01-15"
  toDate:     string | null;
  isPresent:  boolean | null;
}

export interface AttendanceResponse {
  success: boolean;
  message: string;
  code: string;
  data: AttendanceRecord[];
  errors: null | string;
  timestamp: string;
}

export interface StudentSummary {
  id: number;
  studentName: string;
  classLevel: string;
  division: string;
  registrationDate: string;
  roleId: number;
  isPresent: boolean; // ← add this
}

export interface DashboardFilterPayload {
  roleId: number | null;
  classLevel:  string | null;
  division:    string | null;
}

export interface StudentsResponse {
  success: boolean;
  message: string;
  code: string;
  data: StudentSummary[];
  errors: null | string;
  timestamp: string;
}

export interface StudentDetail {
  photoUrl: string | null;
  fullName: string;
  classLevel: string;
  div: string;
  bloodGroup: string;
  contactNumber: string;
  emailId: string;
  birthDate: string;
  address: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  emergencyContactRelation: string;
  alternateContactNumber: string;
}

export interface StudentDetailResponse {
  success: boolean;
  message?: string;
  code?: string;
  data: StudentDetail;
  errors?: unknown | null;
  timestamp?: string;
}

export interface SchoolNoticePayload {
  noticeTitle: string;
  noticeDescription: string;
  classLevel?: string | null;
  isStaff?: boolean | null;
}

export interface SchoolNoticeResponse {
  isCreated: boolean;
}

export interface SchoolNoticeAttachment {
  srNo: number;
  fileUrl: string;
  fileName: string;
}

export interface SchoolNoticeTableRecord {
  noticeTitle: string;
  announcementDate: string;
  noticeDetail: string;
  files: SchoolNoticeAttachment[];
}

export interface SchoolNoticeTableResponse {
  success: boolean;
  message: string;
  code: string;
  data: SchoolNoticeTableRecord[];
  errors: unknown | null;
  timestamp: string;
}

  export interface SchoolLogoResponse {
    success: boolean;
    message: string;
    code: string;
    data: {
      fileName: string;
      fileUrl: string;
      schoolName: string;
    };
    errors: null | string;
    timestamp: string;
  }

  export interface PieChartApiResponseActual {
    success: boolean;
    message: string;
    code: string;
    data: PieChartApiResponse;
    errors: null | string;
    timestamp: string;
  }

  export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HOLIDAY' | string;

  export interface StudentAttendanceDayResult {
    date: string;
    status: AttendanceStatus;
    inTime: string | null;
    outTime: string | null;
  }

  export interface StudentAttendanceHistoryRecord {
    fullName: string;
    classLevel: string;
    division: string;
    childResult: StudentAttendanceDayResult[] | null;
  }

  interface ApiResponse<T> {
  success:   boolean;
  message:   string;
  code:      string;
  data:      T;
  errors:    unknown | null;
  timestamp: string;
  }

@Injectable({
  providedIn: 'root',
})
export class ApiSchoolAdmin {
  private readonly base = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getTopStudents(filter: DashboardFilterPayload): Observable<StudentsResponse> {
    return this.http.post<StudentsResponse>(`${this.base}/api/school-admin/dashboard/students`, filter);
  }

  getSchoolLogoName(): Observable<SchoolLogoResponse> {
    return this.http.get<SchoolLogoResponse>(`${this.base}/api/school-admin/retrieve/school-logo-name`);
  }

  uploadSchoolLogo(blob: Blob, fileName: string): Observable<SchoolLogoResponse> {
    const form = new FormData();
    form.append('file', blob, fileName);
    return this.http.post<SchoolLogoResponse>(
      `${this.base}/api/school-admin/upload/school-logo`,
      form
    );
  }

  getStudentAttendancePieChartData(filters: DashboardFilterPayload): Observable<PieChartApiResponseActual> {
    return this.http.post<PieChartApiResponseActual>(
      `${this.base}/api/school-admin/retrieve/pie-chart/student-attendance`,
      filters
    );
  }

  getAttendanceHistory(
    filter: AttendanceFilterPayload,
  ): Observable<ApiResponse<StudentAttendanceHistoryRecord[]>> {
      return this.http
        .post<ApiResponse<StudentAttendanceHistoryRecord[]>>(`${this.base}/api/school-admin/retrieve/attendance-details`, {
          ...filter,
        });
  }

  createNotice(payload: SchoolNoticePayload, files: File[] = []): Observable<ApiResponse<SchoolNoticeResponse>> {
    const formData = new FormData();

    formData.append('noticeTitle', payload.noticeTitle);
    formData.append('noticeDescription', payload.noticeDescription);

    if (payload.classLevel !== null && payload.classLevel !== undefined && payload.classLevel !== '') {
      formData.append('classLevel', payload.classLevel);
    }

    if (payload.isStaff !== null && payload.isStaff !== undefined) {
      formData.append('isStaff', String(payload.isStaff));
    }

    files.forEach((file, index) => {
      formData.append('files', file, file.name || `notice-attachment-${index + 1}`);
    });

    return this.http.post<ApiResponse<SchoolNoticeResponse>>(
      `${this.base}/api/school-admin/notice/create_notice`,
      formData,
    );
  }

  getNoticeTable(): Observable<SchoolNoticeTableResponse> {
    return this.http.get<SchoolNoticeTableResponse>(`${this.base}/api/school-admin/notice/table`);
  }

  getStudentDetail(studentId: number): Observable<StudentDetailResponse> {
    return this.http.get<StudentDetailResponse>(
      `${this.base}/api/school-admin/dashboard/student/${studentId}`,
    );
  }
}