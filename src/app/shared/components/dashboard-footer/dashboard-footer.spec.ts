import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { DashboardFooter } from './dashboard-footer';

describe('DashboardFooter', () => {
  let component: DashboardFooter;
  let fixture: ComponentFixture<DashboardFooter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardFooter],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardFooter);
    component = fixture.componentInstance;
  });

  it('should hide homework for school-admin users', () => {
    fixture.componentRef.setInput('role', 'school-admin');
    fixture.detectChanges();

    expect(component.options().some(option => option.label === 'Homework')).toBe(false);
  });

  it('should show Student Grading for teacher users', () => {
    fixture.componentRef.setInput('role', 'teacher');
    fixture.detectChanges();

    expect(component.options().some(option => option.label === 'Student Grading')).toBe(true);
    expect(component.options().find(option => option.label === 'Student Grading')?.route)
      .toBe('/teacher/student-grading');
  });

  it('should show My Grades and E-Learning in the student bottom navigation in order', () => {
    fixture.componentRef.setInput('role', 'student');
    fixture.detectChanges();

    const items = component.options();
    expect(items.map(o => o.label)).toEqual([
      'Home',
      'Attendance',
      'Photos',
      'Homework',
      'My Grades',
      'Bus',
      'Notice',
      'E-Learning',
    ]);
    expect(items.find(option => option.label === 'My Grades')?.route)
      .toBe('/student/grades');
    expect(items.find(option => option.label === 'E-Learning')?.route)
      .toBe('/student/elearning');
    expect(items.find(option => option.label === 'E-Learning')?.icon)
      .toBe('menu_book');
  });
});
