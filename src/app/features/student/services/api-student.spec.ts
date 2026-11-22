import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { ApiStudent } from './api-student';

describe('ApiStudent', () => {
  let service: ApiStudent;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ApiStudent);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('retrieves and maps all grade records using the grading period request', () => {
    const request = {
      startDate: '2026-11-16',
      endDate: '2026-11-22',
      isWeeklyMonthlyYearly: 'W' as const,
    };
    const records = [
      { grade: 'B', percentage: 85, remark: 'Good progress.', subject: 'Mathematics' },
      { grade: 'A', percentage: null, remark: null, subject: 'Science' },
    ];

    service.retrieveGrades(request).subscribe(result => {
      expect(result).toEqual(records);
    });

    const apiRequest = httpTesting.expectOne(`${environment.apiUrl}/api/student/retrieve_grade`);
    expect(apiRequest.request.method).toBe('POST');
    expect(apiRequest.request.body).toEqual(request);
    apiRequest.flush({
      success: true,
      message: 'Success',
      code: 'SUCCESS',
      data: records,
      errors: null,
      timestamp: '2026-11-22T00:00:00',
    });
  });
});
