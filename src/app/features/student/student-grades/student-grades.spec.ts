import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import {
  ApiStudent,
  RetrieveStudentGradesRequest,
  StudentGradeRecord,
} from '../services/api-student';
import { StudentGrades } from './student-grades';

describe('StudentGrades', () => {
  let fixture: ComponentFixture<StudentGrades>;
  let apiStudent: {
    retrieveGrades: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    apiStudent = {
      retrieveGrades: vi.fn((_request: RetrieveStudentGradesRequest) => of([] as StudentGradeRecord[])),
    };
    await TestBed.configureTestingModule({
      imports: [StudentGrades],
      providers: [
        provideRouter([]),
        { provide: ApiStudent, useValue: apiStudent },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(StudentGrades);
  });

  it('requests the selected weekly date range using the W code', () => {
    const component = fixture.componentInstance;
    component.anchorDate.set(new Date(2026, 10, 22));
    component.retry();

    expect(apiStudent.retrieveGrades).toHaveBeenLastCalledWith({
      startDate: '2026-11-16',
      endDate: '2026-11-22',
      isWeeklyMonthlyYearly: 'W',
    });
    expect(component.periodLabel()).toBe('16 Nov 2026 – 22 Nov 2026');
  });

  it('requests the full monthly date range using the M code', () => {
    const component = fixture.componentInstance;
    component.selectPeriod('monthly');
    component.anchorDate.set(new Date(2026, 10, 22));
    component.retry();

    expect(apiStudent.retrieveGrades).toHaveBeenLastCalledWith({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      isWeeklyMonthlyYearly: 'M',
    });
    expect(component.periodLabel()).toBe('01 Nov 2026 – 30 Nov 2026');
  });

  it('requests the full yearly date range using the Y code', () => {
    const component = fixture.componentInstance;
    component.selectPeriod('yearly');
    component.anchorDate.set(new Date(2026, 10, 22));
    component.retry();

    expect(apiStudent.retrieveGrades).toHaveBeenLastCalledWith({
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      isWeeklyMonthlyYearly: 'Y',
    });
    expect(component.periodLabel()).toBe('01 Jan 2026 – 31 Dec 2026');
  });

  it('navigates to the adjacent week and retrieves grades for the new range', () => {
    const component = fixture.componentInstance;
    component.anchorDate.set(new Date(2026, 10, 22));
    component.changePeriod(-1);

    expect(apiStudent.retrieveGrades).toHaveBeenLastCalledWith({
      startDate: '2026-11-09',
      endDate: '2026-11-15',
      isWeeklyMonthlyYearly: 'W',
    });
  });

  it('retains and renders multiple grade records, including missing values', () => {
    const records: StudentGradeRecord[] = [
      { grade: 'B', percentage: 85, remark: 'Good work.', subject: 'Mathematics' },
      { subject: 'Science' },
    ];
    apiStudent.retrieveGrades.mockReturnValue(of(records));
    fixture.componentInstance.retry();
    fixture.detectChanges();

    expect(fixture.componentInstance.grades()).toEqual(records);
    expect(fixture.nativeElement.querySelectorAll('.student-grades__grade-card')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('No teacher remarks for this grade.');
    expect(fixture.nativeElement.textContent).toContain('Not provided');
  });
});
