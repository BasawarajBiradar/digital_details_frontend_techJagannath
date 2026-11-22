import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { catchError, EMPTY, finalize } from 'rxjs';
import {
  GradingStudent,
  StudentGradeLetter,
  StudentGradingPeriod,
  TeacherGradingService,
} from '../services/teacher-grading.service';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';

@Component({
  selector: 'app-student-grading',
  imports: [DatePipe, MatIconModule, ReactiveFormsModule, DashboardFooter],
  templateUrl: './student-grading.html',
  styleUrl: './student-grading.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentGrading {
  private readonly formBuilder = inject(FormBuilder);
  private readonly gradingService = inject(TeacherGradingService);

  readonly classes = Array.from({ length: 12 }, (_, index) => String(index + 1));
  readonly divisions = ['A', 'B', 'C', 'D', 'E'];
  readonly students = signal<GradingStudent[]>([]);
  readonly selectedStudent = signal<GradingStudent | null>(null);
  readonly searchQuery = signal('');
  readonly isLoadingStudents = signal(false);
  readonly studentLoadError = signal('');
  readonly isSaving = signal(false);
  readonly saveAttempted = signal(false);
  readonly saveSuccess = signal('');
  readonly saveError = signal('');
  readonly anchorDate = signal(this.startOfDay(new Date()));
  readonly grades: StudentGradeLetter[] = ['A', 'B', 'C', 'D', 'F'];
  readonly subjectName = 'Mathematics';

  readonly filtersForm = this.formBuilder.nonNullable.group({
    classLevel: ['', Validators.required],
    division: ['', Validators.required],
    gradingPeriod: ['weekly' as StudentGradingPeriod, Validators.required],
  });

  readonly gradeForm = this.formBuilder.nonNullable.group({
    grade: this.formBuilder.nonNullable.control<StudentGradeLetter | ''>('', Validators.required),
    percentage: [100, [Validators.required, Validators.min(1), Validators.max(100)]],
    remarks: ['', Validators.maxLength(1000)],
  });

  readonly filteredStudents = computed(() => {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    if (!query) return this.students();
    return this.students().filter(student =>
      student.fullName.toLocaleLowerCase().includes(query)
      || String(student.rollNumber ?? student.userId).toLocaleLowerCase().includes(query),
    );
  });

  readonly periodRange = computed(() => this.getPeriodRange());

  constructor() {
    this.filtersForm.controls.gradingPeriod.valueChanges.subscribe(() => {
      this.anchorDate.set(this.startOfDay(new Date()));
      this.clearStudentSelection();
    });
  }

  onClassChanged(event: Event): void {
    const classLevel = (event.target as HTMLSelectElement).value;
    this.filtersForm.controls.classLevel.setValue(classLevel);
    this.filtersForm.controls.division.setValue('');
    this.students.set([]);
    this.studentLoadError.set('');
    this.searchQuery.set('');
    this.clearStudentSelection();
  }

  onDivisionChanged(event: Event): void {
    this.filtersForm.controls.division.setValue((event.target as HTMLSelectElement).value);
    this.searchQuery.set('');
    this.loadStudents();
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  selectStudent(student: GradingStudent): void {
    this.selectedStudent.set(student);
    this.saveAttempted.set(false);
    this.saveSuccess.set('');
    this.saveError.set('');
    this.gradeForm.reset({
      grade: '',
      percentage: 100,
      remarks: '',
    });
  }

  selectGrade(grade: StudentGradeLetter): void {
    this.gradeForm.controls.grade.setValue(grade);
    this.gradeForm.controls.grade.markAsTouched();
    this.saveSuccess.set('');
  }

  updatePercentage(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.gradeForm.controls.percentage.setValue(value);
    this.gradeForm.controls.percentage.markAsTouched();
    this.saveSuccess.set('');
  }

  changePeriod(offset: number): void {
    const current = this.anchorDate();
    const period = this.filtersForm.controls.gradingPeriod.value;
    if (period === 'weekly') {
      this.anchorDate.set(new Date(current.getFullYear(), current.getMonth(), current.getDate() + (offset * 7)));
    } else if (period === 'monthly') {
      this.anchorDate.set(new Date(current.getFullYear(), current.getMonth() + offset, 1));
    } else {
      this.anchorDate.set(new Date(current.getFullYear() + offset, current.getMonth(), 1));
    }
    this.clearStudentSelection();
  }

  saveGrade(): void {
    this.saveAttempted.set(true);
    this.saveSuccess.set('');
    this.saveError.set('');

    if (!this.selectedStudent() || this.gradeForm.invalid) {
      this.gradeForm.markAllAsTouched();
      return;
    }

    const { start, end } = this.periodRange();
    const values = this.gradeForm.getRawValue();
    const grade = this.grades.find(option => option === values.grade);
    if (!grade) {
      this.gradeForm.controls.grade.markAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.gradingService.saveGrade({
      userId: this.selectedStudent()!.userId,
      gradingPeriod: this.filtersForm.controls.gradingPeriod.value,
      startDate: this.toDateInput(start),
      endDate: this.toDateInput(end),
      grade,
      percentage: Number(values.percentage),
      remarks: values.remarks.trim(),
    }).pipe(
      catchError((error: unknown) => {
        const message = error instanceof HttpErrorResponse
          && typeof error.error?.message === 'string'
          ? error.error.message
          : 'Unable to save this grade. Please check the server connection and try again.';
        this.saveError.set(message);
        return EMPTY;
      }),
      finalize(() => this.isSaving.set(false)),
    ).subscribe(response => {
      if (!response.success) {
        this.saveError.set(response.message || 'Unable to save this grade. Please try again.');
        return;
      }

      this.saveSuccess.set(response.message || 'Grade assigned successfully.');
      this.saveAttempted.set(false);
    });
  }

  resetGrade(): void {
    this.gradeForm.reset({ grade: '', percentage: 100, remarks: '' });
    this.saveAttempted.set(false);
    this.saveSuccess.set('');
    this.saveError.set('');
  }

  getInitials(name: string): string {
    return name.split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
  }

  isSameDay(left: Date, right: Date): boolean {
    return left.getFullYear() === right.getFullYear()
      && left.getMonth() === right.getMonth()
      && left.getDate() === right.getDate();
  }

  private loadStudents(): void {
    const { classLevel, division } = this.filtersForm.getRawValue();
    this.students.set([]);
    this.selectedStudent.set(null);
    this.studentLoadError.set('');
    if (!classLevel || !division) return;

    this.isLoadingStudents.set(true);
    this.gradingService.getStudents(classLevel, division).pipe(
      catchError((error: unknown) => {
        const message = error instanceof HttpErrorResponse
          && typeof error.error?.message === 'string'
          ? error.error.message
          : 'Unable to load students for this class and division.';
        this.studentLoadError.set(message);
        return EMPTY;
      }),
      finalize(() => this.isLoadingStudents.set(false)),
    ).subscribe(students => this.students.set(students));
  }

  private clearStudentSelection(): void {
    this.selectedStudent.set(null);
    this.gradeForm.reset({ grade: '', percentage: 100, remarks: '' });
    this.saveAttempted.set(false);
    this.saveSuccess.set('');
    this.saveError.set('');
  }

  private getPeriodRange(): { start: Date; end: Date } {
    const anchor = this.anchorDate();
    const period = this.filtersForm.controls.gradingPeriod.value;
    if (period === 'weekly') {
      const mondayOffset = (anchor.getDay() + 6) % 7;
      const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - mondayOffset);
      return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6) };
    }
    if (period === 'monthly') {
      return {
        start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
        end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
      };
    }
    return {
      start: new Date(anchor.getFullYear(), 0, 1),
      end: new Date(anchor.getFullYear(), 11, 31),
    };
  }

  private toDateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}
