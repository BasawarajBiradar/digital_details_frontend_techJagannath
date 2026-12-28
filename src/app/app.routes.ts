import { Routes } from '@angular/router';
import { LoginComponent } from '@features/login/login';
import { AttendenceDetailsPage } from '@features/school-admin/attendence-details-page/attendence-details-page';
import { NoticeManagement } from '@features/school-admin/notice-management/notice-management';
import { SchoolAdminDashboard } from '@features/school-admin/school-admin-dashboard/school-admin-dashboard';
import { StudentDashboard } from '@features/student/student-dashboard/student-dashboard';
import { StudentAttendanceDetailsComponent } from '@features/student/student-attendance-details/student-attendance-details';
import { StudentTapPhotos } from '@features/student/student-tap-photos/student-tap-photos';
import { StudentHomework } from '@features/student/student-homework/student-homework';
import { StudentNotice } from '@features/student/student-notice/student-notice';
import { StudentGrades } from '@features/student/student-grades/student-grades';
import { TeacherDashboard } from '@features/teacher/teacher-dashboard/teacher-dashboard';
import { TeacherAttendanceDetails } from '@features/teacher/teacher-attendance-details/teacher-attendance-details';
import { TeacherTapPhotos } from '@features/teacher/teacher-tap-photos/teacher-tap-photos';
import { TeacherHomework } from '@features/teacher/teacher-homework/teacher-homework';
import { StudentGrading } from '@features/teacher/student-grading/student-grading';
import { TeacherNotice } from '@features/teacher/teacher-notice/teacher-notice';
import { TeacherNfcLandingPage } from '@features/teacher/teacher-nfc-landingpage/teacher-nfc-landingpage';
import { TeacherNfcRegisterPage } from '@features/teacher/teacher-nfc-register-page/teacher-nfc-register-page';
import { StudentNfcLandingpage } from '@features/student/student-nfc-landingpage/student-nfc-landingpage';
import { StudentNfcRegisterPage } from '@features/student/student-nfc-register-page/student-nfc-register-page';

import { NfcScanner } from '@features/tapaxe-admin/nfc-scanner/nfc-scanner';
import { TapaxeAdminDashboard } from '@features/tapaxe-admin/tapaxe-admin-dashboard/tapaxe-admin-dashboard';
import { roleGuard } from '@core/guards/role.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('@features/auth/forgot-password/forgot-password').then(m => m.ForgotPasswordComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('@features/auth/reset-password/reset-password').then(m => m.ResetPasswordComponent),
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Student routes (static paths MUST remain before student/:uid)
  {
    path: 'student-dashboard',
    component: StudentDashboard,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/attendance-details',
    component: StudentAttendanceDetailsComponent,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/tap-photos',
    component: StudentTapPhotos,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/homework',
    component: StudentHomework,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/grades',
    component: StudentGrades,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/notice',
    component: StudentNotice,
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/bus-tracking',
    loadComponent: () =>
      import('@features/bus-tracking/parent-bus-tracking/parent-bus-tracking').then(m => m.ParentBusTracking),
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },
  {
    path: 'student/elearning',
    loadComponent: () =>
      import('@features/elearning/student-elearning/student-elearning').then(m => m.StudentElearningComponent),
    canActivate: [roleGuard],
    data: { roles: ['student'] },
  },

  // Teacher routes (static paths MUST remain before teacher/:uid)
  {
    path: 'teacher-dashboard',
    component: TeacherDashboard,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },
  {
    path: 'teacher/attendance-details',
    component: TeacherAttendanceDetails,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },
  {
    path: 'teacher/tap-photos',
    component: TeacherTapPhotos,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },
  {
    path: 'teacher/homework',
    component: TeacherHomework,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },
  {
    path: 'teacher/student-grading',
    component: StudentGrading,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },
  {
    path: 'teacher/notice',
    component: TeacherNotice,
    canActivate: [roleGuard],
    data: { roles: ['teacher'] },
  },

  // Public NFC card landing and registration endpoints
  { path: 'teacher/:uid', component: TeacherNfcLandingPage },
  { path: 'teacher-register/:uid', component: TeacherNfcRegisterPage },
  { path: 'student/uid/:uid', component: StudentNfcLandingpage },
  { path: 'student/:uid', component: StudentNfcLandingpage },
  { path: 'register/:uid', component: StudentNfcRegisterPage },

  // Tapex Admin (Super Admin) routes
  {
    path: 'tapaxe-admin-dashboard',
    component: TapaxeAdminDashboard,
    canActivate: [roleGuard],
    data: { roles: ['tapex admin'] },
  },
  {
    path: 'nfc-scanner',
    component: NfcScanner,
    canActivate: [roleGuard],
    data: { roles: ['tapex admin'] },
  },
  {
    path: 'tapaxe-admin/elearning',
    loadComponent: () =>
      import('@features/elearning/admin-elearning/admin-elearning').then(m => m.AdminElearningComponent),
    canActivate: [roleGuard],
    data: { roles: ['tapex admin'] },
  },

  // School Admin routes
  {
    path: 'school-admin-dashboard',
    component: SchoolAdminDashboard,
    canActivate: [roleGuard],
    data: { roles: ['school admin'] },
  },
  { path: 'school-admin/dashboard', redirectTo: 'school-admin-dashboard', pathMatch: 'full' },
  {
    path: 'school-admin/notice',
    component: NoticeManagement,
    canActivate: [roleGuard],
    data: { roles: ['school admin'] },
  },
  {
    path: 'school-admin/attendance-details',
    component: AttendenceDetailsPage,
    canActivate: [roleGuard],
    data: { roles: ['school admin'] },
  },
  {
    path: 'school-admin/drivers',
    loadComponent: () =>
      import('@features/school-admin/driver-management/driver-management').then(m => m.DriverManagement),
    canActivate: [roleGuard],
    data: { roles: ['school admin'] },
  },
  {
    path: 'school-admin/elearning',
    loadComponent: () =>
      import('@features/elearning/school-admin-elearning/school-admin-elearning').then(m => m.SchoolAdminElearningComponent),
    canActivate: [roleGuard],
    data: { roles: ['school admin'] },
  },

  // Driver route
  {
    path: 'driver/bus-tracking',
    loadComponent: () =>
      import('@features/bus-tracking/driver-bus-tracking/driver-bus-tracking').then(m => m.DriverBusTracking),
    canActivate: [roleGuard],
    data: { roles: ['driver'] },
  },
];
