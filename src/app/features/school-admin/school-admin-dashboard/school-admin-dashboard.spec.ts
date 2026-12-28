import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SchoolAdminDashboard } from './school-admin-dashboard';

describe('SchoolAdminDashboard', () => {
  let component: SchoolAdminDashboard;
  let fixture: ComponentFixture<SchoolAdminDashboard>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SchoolAdminDashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SchoolAdminDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();

    for (const req of httpTesting.match(() => true)) {
      if (req.request.url.includes('logo')) {
        req.flush({ success: true, data: { schoolName: 'Test School', fileUrl: '' } });
      } else if (req.request.url.includes('pie')) {
        req.flush({ success: true, data: null });
      } else {
        req.flush({ success: true, data: [] });
      }
    }
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
