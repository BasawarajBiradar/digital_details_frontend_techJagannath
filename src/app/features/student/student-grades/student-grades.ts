import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, EMPTY, finalize, Subject, switchMap, tap } from 'rxjs';
import {
  ApiStudent,
  RetrieveStudentGradesRequest,
  StudentGradePeriod,
  StudentGradePeriodCode,
  StudentGradeRecord,
} from '../services/api-student';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';

const PERIOD_CODES: Record<StudentGradePeriod, StudentGradePeriodCode> = {
  weekly: 'W',
  monthly: 'M',
  yearly: 'Y',
};

@Component({
  selector: 'app-student-grades',
  imports: [DatePipe, MatIconModule, RouterLink, DashboardFooter],
  templateUrl: './student-grades.html',
  styleUrl: './student-grades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentGrades {
  private readonly apiStudent = inject(ApiStudent);
  private readonly gradeRequests = new Subject<RetrieveStudentGradesRequest>();

  readonly periods: { value: StudentGradePeriod; label: string }[] = [
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' },
  ];
  readonly selectedPeriod = signal<StudentGradePeriod>('weekly');
  readonly anchorDate = signal(this.startOfDay(new Date()));
  readonly grades = signal<StudentGradeRecord[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly unauthorized = signal(false);

  readonly periodRange = computed(() => this.getPeriodRange());
  readonly periodLabel = computed(() => {
    const { start, end } = this.periodRange();
    return `${this.formatDate(start)} – ${this.formatDate(end)}`;
  });

  constructor() {
    this.gradeRequests.pipe(
      switchMap(request => {
        this.loading.set(true);
        this.errorMessage.set('');
        this.unauthorized.set(false);
        this.grades.set([]);
        return this.apiStudent.retrieveGrades(request).pipe(
          tap(records => this.grades.set(records)),
          catchError((error: unknown) => {
            this.unauthorized.set(error instanceof HttpErrorResponse && error.status === 401);
            this.errorMessage.set(this.unauthorized()
              ? 'Your session may have expired. Please sign in again.'
              : 'Unable to load your grades. Please try again.');
            return EMPTY;
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe();

    this.loadGrades();
  }

  selectPeriod(period: StudentGradePeriod): void {
    if (this.selectedPeriod() === period) return;
    this.selectedPeriod.set(period);
    this.anchorDate.set(this.startOfDay(new Date()));
    this.loadGrades();
  }

  changePeriod(offset: number): void {
    const current = this.anchorDate();
    switch (this.selectedPeriod()) {
      case 'weekly':
        this.anchorDate.set(new Date(current.getFullYear(), current.getMonth(), current.getDate() + offset * 7));
        break;
      case 'monthly':
        this.anchorDate.set(new Date(current.getFullYear(), current.getMonth() + offset, 1));
        break;
      case 'yearly':
        this.anchorDate.set(new Date(current.getFullYear() + offset, 0, 1));
        break;
    }
    this.loadGrades();
  }

  retry(): void {
    if (!this.loading()) this.loadGrades();
  }

  getPercentageProgress(percentage: number): number {
    return Math.min(100, Math.max(0, percentage));
  }

  formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  private loadGrades(): void {
    const { start, end } = this.periodRange();
    this.gradeRequests.next({
      startDate: this.toDateInput(start),
      endDate: this.toDateInput(end),
      isWeeklyMonthlyYearly: PERIOD_CODES[this.selectedPeriod()],
    });
  }

  private getPeriodRange(): { start: Date; end: Date } {
    const anchor = this.anchorDate();
    switch (this.selectedPeriod()) {
      case 'weekly': {
        const mondayOffset = (anchor.getDay() + 6) % 7;
        const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - mondayOffset);
        return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6) };
      }
      case 'monthly':
        return {
          start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
          end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
        };
      case 'yearly':
        return {
          start: new Date(anchor.getFullYear(), 0, 1),
          end: new Date(anchor.getFullYear(), 11, 31),
        };
    }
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
