import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TeacherGradingService } from '../services/teacher-grading.service';
import { StudentGrading } from './student-grading';

describe('StudentGrading', () => {
  let fixture: ComponentFixture<StudentGrading>;
  let gradingService: {
    getStudents: ReturnType<typeof vi.fn>;
    saveGrade: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    gradingService = {
      getStudents: vi.fn(() => of([])),
      saveGrade: vi.fn(() => of({ success: true, message: 'Saved' })),
    };
    await TestBed.configureTestingModule({
      imports: [StudentGrading],
      providers: [
        provideRouter([]),
        {
          provide: TeacherGradingService,
          useValue: gradingService,
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(StudentGrading);
  });

  it('shows weekly start and end dates', () => {
    const component = fixture.componentInstance;
    component.filtersForm.controls.gradingPeriod.setValue('weekly');
    component.anchorDate.set(new Date(2026, 10, 22));

    expect(component.periodRange()).toEqual({
      start: new Date(2026, 10, 16),
      end: new Date(2026, 10, 22),
    });
  });

  it('shows the full start and end dates for a selected month', () => {
    const component = fixture.componentInstance;
    component.filtersForm.controls.gradingPeriod.setValue('monthly');
    component.anchorDate.set(new Date(2026, 10, 22));

    expect(component.periodRange()).toEqual({
      start: new Date(2026, 10, 1),
      end: new Date(2026, 10, 30),
    });
  });

  it('shows the full start and end dates for a selected year', () => {
    const component = fixture.componentInstance;
    component.filtersForm.controls.gradingPeriod.setValue('yearly');
    component.anchorDate.set(new Date(2026, 10, 22));

    expect(component.periodRange()).toEqual({
      start: new Date(2026, 0, 1),
      end: new Date(2026, 11, 31),
    });
  });

  it('provides static class and division options and loads students after division selection', () => {
    const component = fixture.componentInstance;
    expect(component.classes).toEqual(Array.from({ length: 12 }, (_, index) => String(index + 1)));
    expect(component.divisions).toEqual(['A', 'B', 'C', 'D', 'E']);

    component.onClassChanged({ target: { value: '10' } } as unknown as Event);
    expect(component.filtersForm.controls.classLevel.value).toBe('10');
    component.onDivisionChanged({ target: { value: 'A' } } as unknown as Event);
    expect(component.filtersForm.controls.division.value).toBe('A');
    expect(gradingService.getStudents).toHaveBeenCalledWith('10', 'A');
  });

  it('requires a grade and constrains percentages to 1–100', () => {
    const form = fixture.componentInstance.gradeForm;

    expect(form.controls.grade.invalid).toBe(true);
    form.controls.grade.setValue('A');
    form.controls.percentage.setValue(101);
    expect(form.invalid).toBe(true);

    form.controls.percentage.setValue(85);
    expect(form.valid).toBe(true);
  });
});
