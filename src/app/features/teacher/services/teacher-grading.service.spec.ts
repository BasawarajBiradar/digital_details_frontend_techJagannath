import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { ApiSchoolAdmin } from '../../school-admin/services/api-school-admin';
import { TeacherGradingService } from './teacher-grading.service';

describe('TeacherGradingService', () => {
  let service: TeacherGradingService;
  let httpTesting: HttpTestingController;
  let getTopStudents: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getTopStudents = vi.fn(() => of({
      success: true,
      message: 'Students loaded',
      code: 'OK',
      data: [{
        id: 21,
        studentName: 'Student One',
        classLevel: '10',
        division: 'A',
        registrationDate: '',
        roleId: 3,
        isPresent: true,
      }],
      errors: null,
      timestamp: '',
    }));
    TestBed.configureTestingModule({
      providers: [
        TeacherGradingService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ApiSchoolAdmin, useValue: { getTopStudents } },
      ],
    });
    service = TestBed.inject(TeacherGradingService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('requests the selected roster and maps records to grading students', () => {
    service.getStudents('10', 'A').subscribe(students => {
      expect(students).toEqual([{
        userId: 21,
        fullName: 'Student One',
        rollNumber: 21,
        classLevel: '10',
        division: 'A',
        photoUrl: null,
      }]);
    });

    expect(getTopStudents).toHaveBeenCalledWith({ roleId: 3, classLevel: '10', division: 'A' });
  });

  it('maps each grading period to its API code and posts the grade payload', () => {
    const periods = [
      ['weekly', 'W', '2026-11-16', '2026-11-22'],
      ['monthly', 'M', '2026-11-01', '2026-11-30'],
      ['yearly', 'Y', '2026-01-01', '2026-12-31'],
    ] as const;

    for (const [gradingPeriod, periodCode, startDate, endDate] of periods) {
      service.saveGrade({
        userId: 21,
        gradingPeriod,
        startDate,
        endDate,
        grade: 'B',
        percentage: 85,
        remarks: 'Good progress',
      }).subscribe(response => expect(response.success).toBe(true));

      const request = httpTesting.expectOne(`${environment.apiUrl}/api/teacher/assign_grade`);
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({
        startDate,
        endDate,
        grade: 'B',
        remark: 'Good progress',
        percentage: 85,
        userId: 21,
        subjectId: 1,
        isWeeklyMonthlyYearly: periodCode,
      });
      request.flush({
        success: true,
        message: 'Grade assigned',
        code: 'OK',
        data: null,
        errors: null,
        timestamp: '',
      });
    }
  });
});
