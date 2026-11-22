import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiSchoolAdmin } from '../../school-admin/services/api-school-admin';
import { ApiTeacher, TeacherGradingPeriodCode } from './api-teacher';

export type StudentGradingPeriod = 'weekly' | 'monthly' | 'yearly';
export type StudentGradeLetter = 'A' | 'B' | 'C' | 'D' | 'F';

export interface GradingStudent {
  userId: number;
  fullName: string;
  rollNumber?: string | number;
  classLevel: string;
  division: string;
  photoUrl: string | null;
}

export interface StudentGradePayload {
  userId: number;
  gradingPeriod: StudentGradingPeriod;
  startDate: string;
  endDate: string;
  grade: StudentGradeLetter;
  percentage: number;
  remarks: string;
}

const PERIOD_CODES: Record<StudentGradingPeriod, TeacherGradingPeriodCode> = {
  weekly: 'W',
  monthly: 'M',
  yearly: 'Y',
};

@Injectable({ providedIn: 'root' })
export class TeacherGradingService {
  private readonly apiTeacher = inject(ApiTeacher);
  private readonly apiSchoolAdmin = inject(ApiSchoolAdmin);
  private readonly subjectId = 1;

  getStudents(classLevel: string, division: string): Observable<GradingStudent[]> {
    return this.apiSchoolAdmin
      .getTopStudents({ roleId: 3, classLevel, division })
      .pipe(map(response => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to load students.');
        }

        return response.data.map(student => ({
          userId: student.id,
          fullName: student.studentName,
          rollNumber: student.id,
          classLevel: student.classLevel,
          division: student.division,
          photoUrl: null,
        }));
      }));
  }

  saveGrade(payload: StudentGradePayload) {
    return this.apiTeacher.assignGrade({
      startDate: payload.startDate,
      endDate: payload.endDate,
      grade: payload.grade,
      remark: payload.remarks,
      percentage: payload.percentage,
      userId: payload.userId,
      subjectId: this.subjectId,
      isWeeklyMonthlyYearly: PERIOD_CODES[payload.gradingPeriod],
    });
  }
}
